// KEBUN SENJA — deterministic screenshot setups.
// One job: put the garden into a chosen moment for each screenshot, with a
// fixed seed, so the same shot always renders the same picture.
import { cropById } from './config.js';
import { STAGE_READY, freshWorld } from './world.js';

// [crop, stage, moisture, fertilised, pest, wilted]
const COVER_BEDS = [
  [
    ['kangkung', 2, 80, false, false, false],
    ['tomat', 3, 70, true, false, false],
    ['wortel', 1, 45, false, false, false],
    ['cabai', 4, 90, false, false, false],
    ['jagung', 3, 60, false, false, false],
    ['labu', 2, 50, false, false, false],
    ['kangkung', 4, 85, false, false, false],
    ['tomat', 0, 70, false, false, false],
  ],
  [
    ['wortel', 3, 75, false, false, false],
    ['cabai', 2, 40, false, false, false],
    ['jagung', 4, 95, false, true, false],
    ['tomat', 4, 80, false, false, false],
    ['kangkung', 1, 55, false, false, false],
    ['labu', 3, 65, true, false, false],
    ['wortel', 4, 90, false, false, false],
    ['cabai', 0, 60, false, false, false],
  ],
  [
    ['jagung', 2, 35, false, false, false],
    ['labu', 1, 70, false, false, false],
    ['tomat', 3, 80, false, false, false],
    ['kangkung', 4, 88, false, false, false],
    ['wortel', 2, 12, false, false, true],
    ['cabai', 3, 72, false, false, false],
    ['jagung', 4, 92, false, false, false],
    ['tomat', 2, 58, false, false, false],
  ],
];

const HARVEST_BEDS = [
  [
    ['tomat', 4, 92, false, false, false],
    ['cabai', 4, 90, false, false, false],
    ['jagung', 4, 88, false, false, false],
    ['labu', 4, 94, false, false, false],
    ['wortel', 4, 86, false, false, false],
    ['kangkung', 4, 90, false, false, false],
    ['tomat', 4, 91, false, false, false],
    ['cabai', 3, 82, false, false, false],
  ],
  [
    ['wortel', 4, 89, false, false, false],
    ['labu', 4, 93, false, false, false],
    ['tomat', 4, 87, false, false, false],
    ['kangkung', 3, 78, false, false, false],
    ['jagung', 4, 90, false, false, false],
    ['cabai', 4, 88, false, false, false],
    ['wortel', 3, 80, false, false, false],
    ['tomat', 4, 92, false, false, false],
  ],
  [
    ['labu', 3, 84, false, false, false],
    ['jagung', 4, 91, false, false, false],
    ['cabai', 4, 89, false, false, false],
    ['tomat', 4, 90, false, false, false],
    ['kangkung', 4, 87, false, false, false],
    ['wortel', 4, 85, false, false, false],
    ['labu', 4, 92, false, false, false],
    ['jagung', 3, 79, false, false, false],
  ],
];

function fillBeds(world, table) {
  for (let b = 0; b < table.length; b++) {
    for (let p = 0; p < table[b].length; p++) {
      const [crop, stage, moisture, fertilized, pest, wilted] = table[b][p];
      const plot = world.beds[b][p];
      plot.crop = crop;
      plot.stage = stage;
      plot.moisture = moisture;
      plot.fertilized = fertilized;
      plot.pest = pest;
      plot.wilted = wilted;
      plot.progress = stage;
      plot.dryNights = wilted ? 2 : 0;
    }
  }
}

function setWallet(world, coins, earned, seeds, harvested, pupuk) {
  world.coins = coins;
  world.earned = earned;
  world.seeds = { ...seeds };
  world.harvested = { ...harvested };
  world.pupuk = pupuk;
}

export function applyShot(game, name, seed) {
  const world = freshWorld(seed);
  game.world = world;
  game.particles = [];
  game.floaters = [];
  game.toast = null;
  game.paused = false;
  game.wateringAnim = 0;

  if (name === 'start') {
    game.screen = 'title';
    game.tool = 'benih';
    game.selectedSeed = 'kangkung';
    game.best = 812;
    return;
  }

  if (name === 'play') {
    game.screen = 'play';
    world.day = 12;
    world.weather = 'cerah';
    setWallet(
      world,
      342,
      210,
      { kangkung: 4, tomat: 3, wortel: 2, cabai: 2, jagung: 1, labu: 1 },
      { kangkung: 6, tomat: 4, wortel: 3, cabai: 2, jagung: 1, labu: 0 },
      3,
    );
    fillBeds(world, COVER_BEDS);
    game.tool = 'siram';
    game.selectedSeed = 'tomat';
    // The can is mid-pour over a thirsty bed: droplets frozen mid-air.
    game.wateringAnim = 999;
    for (let i = 0; i < 9; i++) {
      game.particles.push({
        kind: 'drop',
        x: 560 + i * 9,
        y: 150 + i * 9,
        vx: 0,
        vy: 0,
        life: 999,
        max: 999,
      });
    }
    game.floaters.push({ label: '+14 🪙', x: 640, y: 150, life: 60, max: 60, size: 20, color: '#ffd23e' });
    return;
  }

  if (name === 'harvest') {
    game.screen = 'play';
    world.day = 16;
    world.weather = 'mendung';
    setWallet(
      world,
      418,
      340,
      { kangkung: 2, tomat: 2, wortel: 1, cabai: 1, jagung: 1, labu: 0 },
      { kangkung: 9, tomat: 7, wortel: 5, cabai: 4, jagung: 2, labu: 1 },
      2,
    );
    fillBeds(world, HARVEST_BEDS);
    game.tool = 'panen';
    game.selectedSeed = 'cabai';
    game.floaters.push({ label: '+34 🪙', x: 560, y: 150, life: 60, max: 60, size: 22, color: '#ffd23e' });
    // Between two plots' crops, clear of every SIAP PANEN pill: v1 put it
    // on top of a label and read "SIAP PANENPANEN!".
    game.floaters.push({ label: 'PANEN!', x: 749, y: 148, life: 60, max: 60, size: 20, color: '#fff' });
    game.floaters.push({ label: '+48 🪙', x: 980, y: 320, life: 60, max: 60, size: 22, color: '#ffd23e' });
    return;
  }

  if (name === 'season') {
    game.screen = 'end';
    world.day = 29;
    world.weather = 'cerah';
    world.over = true;
    world.won = true;
    setWallet(
      world,
      648,
      520,
      { kangkung: 1, tomat: 1, wortel: 0, cabai: 0, jagung: 0, labu: 0 },
      { kangkung: 12, tomat: 9, wortel: 7, cabai: 6, jagung: 4, labu: 3 },
      1,
    );
    game.score = 883;
    game.best = 883;
    return;
  }

  // Unknown shot name: plain first day.
  game.screen = 'play';
}

export function shotNames() {
  return ['start', 'play', 'harvest', 'season'];
}

export function shotTitle(name) {
  return { start: 'title', play: 'play', harvest: 'harvest', season: 'season' }[name] || 'play';
}

export function stageReadyOf() {
  return STAGE_READY;
}

export function cropNameOf(id) {
  const crop = cropById(id);
  return crop ? crop.name : id;
}
