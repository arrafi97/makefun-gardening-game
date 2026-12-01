// KEBUN SENJA — game loop, screens and actions.
// One job: wire input to the world and the renderer. It owns the screen
// state, the tool selection, particles, floaters and toasts.
import { CANVAS_H, CANVAS_W, CROPS, TOOLS, cropById } from './config.js';
import {
  buyPupuk,
  buySeed,
  countReady,
  endDay,
  fertilizePlot,
  freshWorld,
  harvestPlot,
  plantSeed,
  removePlot,
  scoreOf,
  waterPlot,
} from './world.js';
import { createInput, inside } from './input.js';
import { isMuted, sfx, toggleMute } from './audio.js';
import {
  LAYOUT,
  buyButtonAt,
  drawEnd,
  drawPlay,
  drawSummary,
  drawTitle,
  plotAt,
  seedCardAt,
  toolRowAt,
} from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const BEST_KEY = 'kebun-senja-best';

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Hosted play may block storage; the game runs fine without it.
  }
}

window.addEventListener('error', (e) => {
  window.__pageError = String(e.message || e.error || 'error');
});

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const game = {
  world: freshWorld(seed),
  screen: 'title',
  tool: 'benih',
  selectedSeed: 'kangkung',
  input: null,
  particles: [],
  floaters: [],
  toast: null,
  wateringAnim: 0,
  paused: false,
  muted: isMuted(),
  best: loadBest(),
  score: 0,
  hoverSleep: false,
  hoverStart: false,
  hoverContinue: false,
  hoverRestart: false,
  shot: shotName,
};

game.input = createInput(canvas, { plotAt }, {
  onClick: (p) => handleClick(p.x, p.y),
  onKey: (k) => handleKey(k),
});

window.__game = game;
window.__shotReady = false;

function showToast(label, ms = 2400) {
  game.toast = { label, life: Math.round(ms / 16) };
}

function addFloater(label, x, y, color, size = 18) {
  game.floaters.push({ label, x, y, life: 70, max: 70, color, size });
}

function spawnDrops(x, y) {
  for (let i = 0; i < 12; i++) {
    game.particles.push({
      kind: 'drop',
      x: x - 24 + i * 4.5,
      y: y - 30 - (i % 3) * 8,
      vx: (Math.random() - 0.5) * 0.4,
      vy: 2 + Math.random() * 1.5,
      life: 40,
      max: 40,
    });
  }
  game.wateringAnim = 26;
}

function spawnSparks(x, y) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    game.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * 1.6,
      vy: Math.sin(a) * 1.6 - 0.6,
      life: 34,
      max: 34,
    });
  }
}

function spawnLeaves(x, y) {
  for (let i = 0; i < 6; i++) {
    game.particles.push({
      kind: 'leaf',
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 1.2,
      vy: -0.6 - Math.random(),
      rot: Math.random() * 3,
      life: 44,
      max: 44,
    });
  }
}

function selectTool(id) {
  game.tool = id;
  sfx.click();
}

function selectSeed(index) {
  const crop = CROPS[index];
  if (!crop) return;
  game.selectedSeed = crop.id;
  game.tool = 'benih';
  sfx.click();
}

function sleep() {
  if (game.screen !== 'play') return;
  sfx.sleep();
  const report = endDay(game.world);
  if (!report) return;
  if (game.world.over) {
    game.score = scoreOf(game.world);
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
    game.screen = 'end';
    if (game.world.won) sfx.win();
  } else {
    game.screen = 'summary';
  }
}

function restart() {
  game.world = freshWorld(Math.floor(Math.random() * 100000) + 1);
  game.screen = 'play';
  game.tool = 'benih';
  game.selectedSeed = 'kangkung';
  game.particles = [];
  game.floaters = [];
  game.toast = null;
  game.wateringAnim = 0;
  game.score = 0;
  showToast('Kebun baru — musim Semi, hari 1. Selamat menanam!');
}

function useToolOnPlot(bed, plot) {
  const world = game.world;
  const target = world.beds[bed][plot];
  if (target.pest) {
    target.pest = false;
    sfx.pest();
    const r = plotRectOf(bed, plot);
    addFloater('Ulat dibasmi!', r.x + r.w / 2, r.y + 20, '#7ed957', 16);
    return;
  }
  if (game.tool === 'benih') {
    const res = plantSeed(world, bed, plot, game.selectedSeed);
    if (res.ok) {
      sfx.plant();
      const r = plotRectOf(bed, plot);
      spawnLeaves(r.x + r.w / 2, r.y + r.h / 2);
    } else {
      sfx.error();
      showToast(res.why || 'Tidak bisa menanam.');
    }
    return;
  }
  if (game.tool === 'siram') {
    const res = waterPlot(world, bed, plot);
    if (res.ok) {
      sfx.water();
      const r = plotRectOf(bed, plot);
      spawnDrops(r.x + r.w / 2, r.y + 10);
    }
    return;
  }
  if (game.tool === 'panen') {
    const res = harvestPlot(world, bed, plot);
    if (res.ok && res.crop) {
      sfx.harvest();
      sfx.coin();
      const r = plotRectOf(bed, plot);
      spawnSparks(r.x + r.w / 2, r.y + r.h / 2);
      addFloater(`+${res.price} 🪙 ${cropById(res.crop).name}`, r.x + r.w / 2, r.y + 16, '#ffd23e', 20);
    } else if (res.ok) {
      sfx.pest();
    } else {
      sfx.error();
      showToast(res.why || 'Belum bisa dipanen.');
    }
    return;
  }
  if (game.tool === 'pupuk') {
    const res = fertilizePlot(world, bed, plot);
    if (res.ok) {
      sfx.plant();
      const r = plotRectOf(bed, plot);
      spawnSparks(r.x + r.w / 2, r.y + r.h / 2);
      addFloater('Dipupuk ✦', r.x + r.w / 2, r.y + 16, '#ffd23e', 16);
    } else {
      sfx.error();
      showToast(res.why || 'Tidak bisa dipupuk.');
    }
    return;
  }
  if (game.tool === 'cabut') {
    const res = removePlot(world, bed, plot);
    if (res.ok) {
      sfx.click();
    } else {
      sfx.error();
      showToast(res.why || 'Tidak ada yang dicabut.');
    }
  }
}

function plotRectOf(bed, plot) {
  return {
    x: LAYOUT.garden.x + 8 + plot * (LAYOUT.plotW + LAYOUT.plotGap),
    y: LAYOUT.bedY[bed] + 6,
    w: LAYOUT.plotW,
    h: LAYOUT.plotH,
  };
}

function handleClick(x, y) {
  if (game.screen === 'title') {
    const btn = { x: 490, y: 356, w: 300, h: 52 };
    if (inside(x, y, btn)) {
      sfx.click();
      game.screen = 'play';
      showToast('Musim Semi, hari 1 — tanam benih pertamamu!');
    }
    return;
  }
  if (game.screen === 'summary') {
    const btn = { x: 490, y: 466, w: 300, h: 44 };
    if (inside(x, y, btn)) {
      sfx.click();
      game.screen = game.world.over ? 'end' : 'play';
    }
    return;
  }
  if (game.screen === 'end') {
    const btn = { x: 490, y: 502, w: 300, h: 48 };
    if (inside(x, y, btn)) restart();
    return;
  }
  if (game.paused) return;
  // Buttons first.
  if (inside(x, y, LAYOUT.sleepBtn)) {
    sleep();
    return;
  }
  if (inside(x, y, LAYOUT.pauseBtn)) {
    game.paused = true;
    return;
  }
  if (inside(x, y, LAYOUT.muteBtn)) {
    game.muted = toggleMute();
    return;
  }
  const toolIndex = toolRowAt(x, y);
  if (toolIndex >= 0) {
    selectTool(TOOLS[toolIndex].id);
    return;
  }
  const buyIndex = buyButtonAt(x, y);
  if (buyIndex >= 0) {
    const crop = CROPS[buyIndex];
    if (buySeed(game.world, crop.id)) {
      sfx.coin();
      selectSeed(buyIndex);
    } else {
      sfx.error();
      showToast('Koin tidak cukup untuk benih itu.');
    }
    return;
  }
  const cardIndex = seedCardAt(x, y);
  if (cardIndex >= 0) {
    selectSeed(cardIndex);
    return;
  }
  const hit = plotAt(x, y);
  if (hit) {
    useToolOnPlot(hit.bed, hit.plot);
  }
}

function handleKey(key) {
  if (!key) return;
  if (key === 'Enter') {
    if (game.screen === 'title') {
      game.screen = 'play';
      showToast('Musim Semi, hari 1 — tanam benih pertamamu!');
    } else if (game.screen === 'summary') {
      game.screen = game.world.over ? 'end' : 'play';
    } else if (game.screen === 'end') {
      restart();
    }
    return;
  }
  if (key === ' ') {
    if (game.screen === 'play' && !game.paused) sleep();
    return;
  }
  if (key === 'm' || key === 'M') {
    game.muted = toggleMute();
    return;
  }
  if (key === 'p' || key === 'P') {
    if (game.screen === 'play') game.paused = !game.paused;
    return;
  }
  if (key === 'b' || key === 'B') {
    if (game.screen === 'play') {
      if (buyPupuk(game.world)) {
        sfx.coin();
        showToast('Pupuk dibeli — klik tanaman untuk memupuk (F).');
      } else {
        sfx.error();
        showToast('Koin tidak cukup untuk pupuk.');
      }
    }
    return;
  }
  if (key === 'r' || key === 'R') {
    if (game.screen === 'end') restart();
    else if (game.screen === 'play') selectTool('cabut');
    return;
  }
  if (game.screen !== 'play' || game.paused) return;
  if (key >= '1' && key <= '6') {
    selectSeed(Number(key) - 1);
    return;
  }
  const map = { w: 'siram', e: 'panen', f: 'pupuk' };
  if (map[key]) selectTool(map[key]);
}

function updateHover() {
  const { mouseX: x, mouseY: y } = game.input;
  game.hoverSleep = inside(x, y, LAYOUT.sleepBtn);
  game.hoverStart = inside(x, y, { x: 490, y: 356, w: 300, h: 52 });
  game.hoverContinue = inside(x, y, { x: 490, y: 466, w: 300, h: 44 });
  game.hoverRestart = inside(x, y, { x: 490, y: 502, w: 300, h: 48 });
}

function update() {
  updateHover();
  for (const p of game.particles) {
    p.x += p.vx || 0;
    p.y += p.vy || 0;
    p.life -= 1;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  for (const f of game.floaters) {
    f.y -= 0.7;
    f.life -= 1;
  }
  game.floaters = game.floaters.filter((f) => f.life > 0);
  if (game.toast && game.toast.life > 0) game.toast.life -= 1;
  if (game.wateringAnim > 0 && !game.shot) game.wateringAnim -= 1;
}

function draw(time) {
  if (game.screen === 'title') drawTitle(ctx, game.world, game, time);
  else if (game.screen === 'summary') drawSummary(ctx, game.world, game);
  else if (game.screen === 'end') drawEnd(ctx, game.world, game);
  else drawPlay(ctx, game.world, game, time);
}

function frame(time) {
  update();
  draw(time);
  requestAnimationFrame(frame);
}

if (shotName) {
  applyShot(game, shotName, seed);
  draw(1200);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
