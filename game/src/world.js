// KEBUN SENJA — garden state and the day cycle.
// One job: the simulation. Plots, moisture, growth, weather, pests and the
// coin economy live here; nothing here draws or listens to input.
import {
  BED_COUNT,
  CROPS,
  GROW_MOISTURE_MIN,
  MOISTURE_DECAY,
  MOISTURE_DECAY_HUJAN,
  MOISTURE_DECAY_KEMARAU,
  PEST_CHANCE,
  PLOTS_PER_BED,
  PUPUK_COST,
  RAIN_MOISTURE,
  START_COINS,
  TOTAL_DAYS,
  WATER_SET,
  cropById,
  isBonusCrop,
  seasonOfDay,
  sellPrice,
} from './config.js';
import { mulberry32, rangeInt } from './random.js';

// Growth stages: 0 seed, 1 sprout, 2 young, 3 growing, 4 ready to harvest.
export const STAGE_READY = 4;
export const STAGE_NAMES = ['Benih', 'Tunas', 'Muda', 'Tumbuh', 'Siap panen'];
export const GOAL_COINS = 600;

export function emptyPlot() {
  return {
    crop: null,
    stage: 0,
    progress: 0,
    moisture: 55,
    fertilized: false,
    pest: false,
    dryNights: 0,
    wilted: false,
  };
}

export function freshWorld(seed) {
  const beds = [];
  for (let b = 0; b < BED_COUNT; b++) {
    const plots = [];
    for (let p = 0; p < PLOTS_PER_BED; p++) plots.push(emptyPlot());
    beds.push(plots);
  }
  return {
    seed,
    day: 1,
    coins: START_COINS,
    seeds: { kangkung: 3, tomat: 2, wortel: 1, cabai: 0, jagung: 0, labu: 0 },
    harvested: { kangkung: 0, tomat: 0, wortel: 0, cabai: 0, jagung: 0, labu: 0 },
    earned: 0,
    pupuk: 2,
    beds,
    weather: weatherForDay(seed, 1),
    log: [],
    over: false,
    won: false,
    lastNight: null,
  };
}

// Weather is a pure function of seed and day, so a screenshot seed always
// shows the same sky and the same rain.
export function weatherForDay(seed, day) {
  const rng = mulberry32(seed * 7919 + day * 131);
  const season = seasonOfDay(day);
  const rainChance = season.id === 'Hujan' ? 0.55 : season.id === 'Kemarau' ? 0.08 : 0.25;
  const roll = rng();
  if (roll < rainChance) return 'hujan';
  if (roll < rainChance + 0.25) return 'mendung';
  return 'cerah';
}

export function plotAt(world, bed, index) {
  return world.beds[bed][index];
}

export function countPlanted(world) {
  let n = 0;
  for (const bed of world.beds) for (const plot of bed) if (plot.crop) n++;
  return n;
}

export function countReady(world) {
  let n = 0;
  for (const bed of world.beds) for (const plot of bed) if (plot.crop && plot.stage >= STAGE_READY) n++;
  return n;
}

export function totalHarvested(world) {
  return Object.values(world.harvested).reduce((a, b) => a + b, 0);
}

export function plantSeed(world, bed, index, cropId) {
  const plot = plotAt(world, bed, index);
  if (!plot || plot.crop || world.over) return { ok: false, why: 'Bedeng sudah terisi.' };
  if ((world.seeds[cropId] || 0) <= 0) return { ok: false, why: 'Benih habis — beli dulu.' };
  world.seeds[cropId] -= 1;
  plot.crop = cropId;
  plot.stage = 0;
  plot.progress = 0;
  plot.wilted = false;
  plot.dryNights = 0;
  plot.pest = false;
  return { ok: true };
}

export function waterPlot(world, bed, index) {
  const plot = plotAt(world, bed, index);
  if (!plot || world.over) return { ok: false };
  plot.moisture = WATER_SET;
  plot.dryNights = 0;
  // A wilted plant drinks and stands back up; it keeps its stage.
  if (plot.wilted) plot.wilted = false;
  return { ok: true };
}

export function fertilizePlot(world, bed, index) {
  const plot = plotAt(world, bed, index);
  if (!plot || !plot.crop || world.over) return { ok: false, why: 'Pupuk butuh tanaman.' };
  if (plot.fertilized) return { ok: false, why: 'Sudah dipupuk.' };
  if (world.pupuk <= 0) return { ok: false, why: 'Pupuk habis — beli di toko.' };
  world.pupuk -= 1;
  plot.fertilized = true;
  return { ok: true };
}

export function buyPupuk(world) {
  if (world.over) return false;
  if (world.coins < PUPUK_COST) return false;
  world.coins -= PUPUK_COST;
  world.pupuk += 1;
  return true;
}

export function buySeed(world, cropId) {
  const crop = cropById(cropId);
  if (!crop || world.over) return false;
  if (world.coins < crop.seedCost) return false;
  world.coins -= crop.seedCost;
  world.seeds[cropId] = (world.seeds[cropId] || 0) + 1;
  return true;
}

export function harvestPlot(world, bed, index) {
  const plot = plotAt(world, bed, index);
  if (!plot || !plot.crop || world.over) return { ok: false };
  if (plot.pest) {
    plot.pest = false;
    return { ok: true, pest: true };
  }
  if (plot.stage < STAGE_READY) return { ok: false, why: 'Belum matang.' };
  const crop = cropById(plot.crop);
  const price = sellPrice(crop, world.day);
  world.coins += price;
  world.earned += price;
  world.harvested[plot.crop] += 1;
  const id = plot.crop;
  plot.crop = null;
  plot.stage = 0;
  plot.progress = 0;
  plot.fertilized = false;
  plot.wilted = false;
  plot.dryNights = 0;
  return { ok: true, crop: id, price };
}

export function removePlot(world, bed, index) {
  const plot = plotAt(world, bed, index);
  if (!plot || world.over) return { ok: false };
  if (plot.pest) {
    plot.pest = false;
    return { ok: true, pest: true };
  }
  if (!plot.crop) return { ok: false, why: 'Bedeng kosong.' };
  plot.crop = null;
  plot.stage = 0;
  plot.progress = 0;
  plot.fertilized = false;
  plot.wilted = false;
  plot.dryNights = 0;
  return { ok: true };
}

// One night passes: rain waters, thirsty crops stall, wet crops grow, the
// season's favourites grow faster, dry crops wilt, pests eat a stage.
export function endDay(world) {
  if (world.over) return null;
  const season = seasonOfDay(world.day);
  const weather = weatherForDay(world.seed, world.day + 1);
  const report = { grew: 0, ready: 0, wilted: 0, eaten: 0, rained: weather === 'hujan' };
  const decay =
    season.id === 'Kemarau' ? MOISTURE_DECAY_KEMARAU : season.id === 'Hujan' ? MOISTURE_DECAY_HUJAN : MOISTURE_DECAY;
  for (const bed of world.beds) {
    for (const plot of bed) {
      if (weather === 'hujan') plot.moisture = Math.min(100, plot.moisture + RAIN_MOISTURE);
      if (!plot.crop) {
        plot.moisture = Math.max(0, plot.moisture - decay / 2);
        continue;
      }
      if (plot.pest) {
        if (plot.stage > 0) plot.stage -= 1;
        plot.progress = Math.max(0, plot.progress - 1);
        report.eaten += 1;
      }
      const wetEnough = plot.moisture >= GROW_MOISTURE_MIN;
      if (wetEnough && !plot.wilted) {
        const crop = cropById(plot.crop);
        // Progress counts effective nights: one base, half a night more
        // for fertiliser and half a night more for the season's
        // favourite — so the bonus shortens slow crops but never lets
        // a two-day crop ripen in a single night. Stage follows progress.
        let steps = 1;
        if (plot.fertilized) steps += 0.5;
        if (isBonusCrop(plot.crop, world.day)) steps += 0.5;
        plot.progress += steps;
        const wasReady = plot.stage >= STAGE_READY;
        const next = Math.min(STAGE_READY, Math.floor((plot.progress * STAGE_READY) / crop.days));
        if (next > plot.stage) {
          plot.stage = next;
          report.grew += 1;
        }
        if (plot.stage >= STAGE_READY && !wasReady) report.ready += 1;
        plot.dryNights = 0;
      } else {
        plot.dryNights += 1;
        if (plot.dryNights >= 2 && !plot.wilted) {
          plot.wilted = true;
          report.wilted += 1;
        }
      }
      plot.moisture = Math.max(0, plot.moisture - decay);
      plot.fertilized = false;
    }
  }
  world.day += 1;
  world.weather = weather;
  if (world.day > TOTAL_DAYS) {
    world.over = true;
    world.won = world.coins >= GOAL_COINS;
  } else {
    maybeSpawnPest(world);
  }
  world.lastNight = report;
  return report;
}

function maybeSpawnPest(world) {
  const rng = mulberry32(world.seed * 104729 + world.day * 17);
  if (rng() > PEST_CHANCE) return;
  const grown = [];
  for (let b = 0; b < world.beds.length; b++) {
    for (let p = 0; p < world.beds[b].length; p++) {
      const plot = world.beds[b][p];
      if (plot.crop && plot.stage > 0 && !plot.wilted && !plot.pest) grown.push([b, p]);
    }
  }
  if (grown.length === 0) return;
  const [b, p] = grown[rangeInt(rng, 0, grown.length - 1)];
  world.beds[b][p].pest = true;
}

export function scoreOf(world) {
  return world.coins + totalHarvested(world) * 5 + (world.won ? (TOTAL_DAYS - world.day + 1) * 10 : 0);
}

export function goalProgress(world) {
  return Math.min(1, world.coins / GOAL_COINS);
}

// All crop ids, for inventory panels that must list every crop.
export function cropIds() {
  return CROPS.map((c) => c.id);
}
