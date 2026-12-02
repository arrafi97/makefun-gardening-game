// KEBUN SENJA — all drawing on one canvas.
// One job: turn the world into a picture. Sky, beds, crops at every stage,
// the gardener with her watering can, the season calendar, the seed and
// harvest inventories. No DOM, no images, no network.
import {
  CANVAS_H,
  CANVAS_W,
  CROPS,
  SEASONS,
  TOOLS,
  WEATHER,
  cropById,
  seasonDayNumber,
  seasonOfDay,
} from './config.js';
import { STAGE_NAMES, STAGE_READY, countReady, goalProgress, totalHarvested } from './world.js';

// ---- layout (fixed 1280x720 canvas) -------------------------------------
export const LAYOUT = {
  topBar: { x: 0, y: 0, w: 1280, h: 64 },
  calendar: { x: 330, y: 6, w: 620, h: 52 },
  leftPanel: { x: 8, y: 72, w: 184, h: 336 },
  gardener: { x: 100, y: 150 },
  toolRows: { x: 12, y: 254, w: 176, h: 26, gap: 3 },
  garden: { x: 196, y: 80, w: 884, h: 320 },
  bedY: [80, 190, 300],
  bedH: 100,
  plotW: 100,
  plotH: 88,
  plotGap: 10,
  rightPanel: { x: 1088, y: 72, w: 184, h: 336 },
  sleepBtn: { x: 1088, y: 262, w: 184, h: 40 },
  pauseBtn: { x: 1088, y: 310, w: 88, h: 28 },
  muteBtn: { x: 1184, y: 310, w: 88, h: 28 },
  bottomBar: { x: 0, y: 414, w: 1280, h: 298 },
  seedCards: { x: 8, y: 444, w: 128, h: 150, gap: 8 },
  harvestPanel: { x: 824, y: 436, w: 448, h: 158 },
};

export function plotRect(bed, index) {
  const bedY = LAYOUT.bedY[bed];
  return {
    x: LAYOUT.garden.x + 8 + index * (LAYOUT.plotW + LAYOUT.plotGap),
    y: bedY + 6,
    w: LAYOUT.plotW,
    h: LAYOUT.plotH,
  };
}

export function plotAt(x, y) {
  for (let b = 0; b < LAYOUT.bedY.length; b++) {
    const r = { x: LAYOUT.garden.x, y: LAYOUT.bedY[b], w: LAYOUT.garden.w, h: LAYOUT.bedH };
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
      const px = x - (LAYOUT.garden.x + 8);
      const slot = Math.floor(px / (LAYOUT.plotW + LAYOUT.plotGap));
      const within = px - slot * (LAYOUT.plotW + LAYOUT.plotGap);
      if (slot >= 0 && slot < 8 && within < LAYOUT.plotW) return { bed: b, plot: slot };
    }
  }
  return null;
}

export function toolRowAt(x, y) {
  const t = LAYOUT.toolRows;
  if (x < t.x || x >= t.x + t.w) return -1;
  for (let i = 0; i < TOOLS.length; i++) {
    const ry = t.y + i * (t.h + t.gap);
    if (y >= ry && y < ry + t.h) return i;
  }
  return -1;
}

export function seedCardAt(x, y) {
  const s = LAYOUT.seedCards;
  if (y < s.y || y >= s.y + s.h) return -1;
  for (let i = 0; i < CROPS.length; i++) {
    const cx = s.x + i * (s.w + s.gap);
    if (x >= cx && x < cx + s.w) return i;
  }
  return -1;
}

export function buyButtonAt(x, y) {
  const s = LAYOUT.seedCards;
  if (y < s.y + s.h - 30 || y >= s.y + s.h - 6) return -1;
  for (let i = 0; i < CROPS.length; i++) {
    const cx = s.x + i * (s.w + s.gap);
    if (x >= cx + 8 && x < cx + s.w - 8) return i;
  }
  return -1;
}

// ---- small canvas helpers -------------------------------------------------
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = 'normal') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function leaf(ctx, x, y, angle, len, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function soilColor(moisture) {
  // Dry soil is pale and cracked; wet soil is dark and rich.
  const t = moisture / 100;
  const r = Math.round(150 - 70 * t);
  const g = Math.round(104 - 44 * t);
  const b = Math.round(62 - 24 * t);
  return `rgb(${r},${g},${b})`;
}

// ---- crops -----------------------------------------------------------------
function drawCrop(ctx, crop, stage, cx, baseY, size, wilted, time) {
  const s = size / 100;
  if (wilted) {
    ctx.strokeStyle = '#8a6b3f';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx - 12 * s, baseY - 14 * s, cx - 20 * s, baseY - 4 * s);
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + 10 * s, baseY - 16 * s, cx + 18 * s, baseY - 6 * s);
    ctx.stroke();
    ctx.fillStyle = '#a8874f';
    ctx.beginPath();
    ctx.ellipse(cx - 20 * s, baseY - 4 * s, 7 * s, 4 * s, -0.4, 0, Math.PI * 2);
    ctx.ellipse(cx + 18 * s, baseY - 6 * s, 7 * s, 4 * s, 0.4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (stage === 0) {
    ctx.fillStyle = '#5d4126';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 2 * s, 12 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(cx - 4 * s, baseY - 4 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.arc(cx + 4 * s, baseY - 4 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const bounce = stage >= STAGE_READY ? Math.sin(time / 260 + cx) * 2 * s : 0;
  const top = baseY - 8 * s + bounce;
  if (stage === 1) {
    leaf(ctx, cx - 4 * s, top, -0.7, 16 * s, crop.leaf);
    leaf(ctx, cx + 4 * s, top, 0.7, 16 * s, crop.leaf);
    return;
  }
  // Stem
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.lineTo(cx, top - 14 * s);
  ctx.stroke();
  if (crop.id === 'jagung') {
    leaf(ctx, cx - 8 * s, top - 6 * s, -0.9, 26 * s, crop.leaf);
    leaf(ctx, cx + 8 * s, top - 6 * s, 0.9, 26 * s, crop.leaf);
    leaf(ctx, cx - 6 * s, top - 18 * s, -0.6, 22 * s, crop.leaf);
    leaf(ctx, cx + 6 * s, top - 18 * s, 0.6, 22 * s, crop.leaf);
    if (stage >= 3) {
      ctx.fillStyle = crop.fruit;
      rr(ctx, cx - 6 * s, top - 26 * s, 12 * s, 26 * s, 6 * s);
      ctx.fill();
    }
    return;
  }
  if (crop.id === 'labu') {
    leaf(ctx, cx - 14 * s, top - 2 * s, -0.5, 24 * s, crop.leaf);
    leaf(ctx, cx + 14 * s, top - 2 * s, 0.5, 24 * s, crop.leaf);
    leaf(ctx, cx, top - 10 * s, 0, 22 * s, crop.leaf);
    if (stage >= 3) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 12 * s, 20 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d95f0e';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 24 * s);
      ctx.lineTo(cx, baseY - 2 * s);
      ctx.stroke();
    }
    return;
  }
  const leaves = stage === 2 ? 3 : 5;
  for (let i = 0; i < leaves; i++) {
    const a = -1.1 + (i / Math.max(1, leaves - 1)) * 2.2;
    leaf(ctx, cx, top - 4 * s, a, (stage === 2 ? 18 : 26) * s, crop.leaf);
  }
  if (stage >= 3) {
    ctx.fillStyle = crop.fruit;
    const fruits = crop.id === 'wortel' ? 0 : stage === 3 ? 2 : 4;
    for (let i = 0; i < fruits; i++) {
      const fx = cx - 12 * s + i * 8 * s;
      const fy = top - 16 * s + (i % 2) * 8 * s;
      if (crop.id === 'cabai') {
        ctx.beginPath();
        ctx.ellipse(fx, fy + 4 * s, 4 * s, 8 * s, (i % 2 ? 0.4 : -0.4), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(fx, fy, 6.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (crop.id === 'wortel') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.moveTo(cx - 8 * s, baseY - 6 * s);
      ctx.lineTo(cx + 8 * s, baseY - 6 * s);
      ctx.lineTo(cx, baseY + 8 * s);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawPest(ctx, x, y, time) {
  // Bigger than v1 and badged: the pest must read at thumbnail size.
  const wob = Math.sin(time / 200 + x) * 3;
  ctx.fillStyle = '#7ec850';
  ctx.beginPath();
  ctx.ellipse(x + wob, y, 15, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(x + wob + 12, y - 3, 12, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2f6b1e';
  ctx.beginPath();
  ctx.arc(x + wob + 22, y - 5, 3, 0, Math.PI * 2);
  ctx.arc(x + wob + 19, y - 5, 3, 0, Math.PI * 2);
  ctx.fill();
  // Red badge so the "!" never drowns in the leaves.
  ctx.fillStyle = '#d92626';
  ctx.beginPath();
  ctx.arc(x + 26, y - 22, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', x + 26, y - 16);
}

// ---- the gardener ------------------------------------------------------------
// scale lets the title screen show her big (1.6) and the side panel a
// little bigger than v1 (1.3); the body is drawn around (x, y) as before.
function drawGardener(ctx, x, y, time, watering, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  const bob = Math.sin(time / 500) * 1.5;
  // Body: apron over a shirt, straw hat.
  ctx.fillStyle = '#7a5a3a';
  rr(ctx, x - 16, y - 58 + bob, 32, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#4e7a45';
  rr(ctx, x - 16, y - 58 + bob, 32, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x, y - 66 + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(x, y - 74 + bob, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y - 78 + bob, 13, 7, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#c94f4f';
  ctx.fillRect(x - 13, y - 79 + bob, 26, 3);
  // Arm + watering can, held out toward the beds.
  const tilt = watering ? -0.5 : -0.15;
  ctx.save();
  ctx.translate(x + 14, y - 44 + bob);
  ctx.rotate(tilt);
  ctx.strokeStyle = '#f2c89b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(16, 4);
  ctx.stroke();
  // Can body
  ctx.fillStyle = '#5b8dd9';
  rr(ctx, 12, -8, 26, 20, 6);
  ctx.fill();
  ctx.fillStyle = '#3f6fb0';
  ctx.fillRect(12, -8, 26, 5);
  // Spout
  ctx.strokeStyle = '#5b8dd9';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(38, 2);
  ctx.lineTo(52, -6);
  ctx.stroke();
  ctx.fillStyle = '#7fb0e8';
  ctx.beginPath();
  ctx.arc(53, -7, 4, 0, Math.PI * 2);
  ctx.fill();
  // Handle
  ctx.strokeStyle = '#3f6fb0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(14, 2, 10, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
  // Legs
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(x - 12, y - 18, 9, 18);
  ctx.fillRect(x + 3, y - 18, 9, 18);
  ctx.restore();
}

// ---- panels ------------------------------------------------------------------
function drawTopBar(ctx, world, time) {
  const bar = LAYOUT.topBar;
  ctx.fillStyle = 'rgba(32, 56, 32, 0.92)';
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  text(ctx, 'KEBUN SENJA', 16, 30, 27, '#ffe9b0', 'left', 'bold');
  text(ctx, 'Taman Empat Musim', 16, 52, 13, '#b8d8a8');
  // Season calendar: four blocks, seven day-dots each.
  const cal = LAYOUT.calendar;
  const blockW = (cal.w - 3 * 6) / 4;
  SEASONS.forEach((season, si) => {
    const bx = cal.x + si * (blockW + 6);
    const isCurrent = seasonOfDay(world.day).id === season.id;
    ctx.fillStyle = isCurrent ? 'rgba(255, 233, 176, 0.28)' : 'rgba(255,255,255,0.08)';
    rr(ctx, bx, cal.y, blockW, cal.h, 8);
    ctx.fill();
    if (isCurrent) {
      ctx.strokeStyle = '#ffe9b0';
      ctx.lineWidth = 2;
      rr(ctx, bx, cal.y, blockW, cal.h, 8);
      ctx.stroke();
    }
    text(ctx, season.name.toUpperCase(), bx + blockW / 2, cal.y + 16, 12, isCurrent ? '#ffe9b0' : '#cfe3c2', 'center', 'bold');
    for (let d = 0; d < 7; d++) {
      const dayNum = si * 7 + d + 1;
      const dx = bx + 14 + d * ((blockW - 28) / 6);
      const dy = cal.y + 36;
      ctx.beginPath();
      ctx.arc(dx, dy, dayNum === world.day ? 7 : 5, 0, Math.PI * 2);
      if (dayNum < world.day) {
        ctx.fillStyle = '#7ed957';
        ctx.fill();
      } else if (dayNum === world.day) {
        ctx.fillStyle = '#ffd23e';
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fill();
      }
    }
  });
  // Weather + coins on the right.
  const w = WEATHER[world.weather];
  text(ctx, `${w.icon} ${w.name}`, 968, 28, 17, '#eaf4e2');
  text(ctx, `Hari ${world.day}/28`, 968, 50, 14, '#b8d8a8');
  text(ctx, `🪙 ${world.coins}`, 1120, 34, 26, '#ffd23e', 'left', 'bold');
  text(ctx, `Target ${600}`, 1120, 54, 13, '#b8d8a8');
  void time;
}

function drawGarden(ctx, world, game, time) {
  const g = LAYOUT.garden;
  // Grass
  ctx.fillStyle = '#6fae56';
  ctx.fillRect(g.x - 4, g.y - 8, g.w + 8, g.h + 16);
  ctx.fillStyle = '#5d9c48';
  for (let i = 0; i < 40; i++) {
    const gx = g.x + ((i * 137) % (g.w - 10));
    const gy = g.y + ((i * 89) % (g.h - 10));
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 3, gy - 7);
    ctx.lineTo(gx + 3, gy - 7);
    ctx.closePath();
    ctx.fill();
  }
  for (let b = 0; b < 3; b++) {
    const bedY = LAYOUT.bedY[b];
    ctx.fillStyle = '#8a6a42';
    rr(ctx, g.x, bedY, g.w, LAYOUT.bedH, 12);
    ctx.fill();
    ctx.fillStyle = '#a07d4e';
    rr(ctx, g.x + 3, bedY + 3, g.w - 6, 10, 5);
    ctx.fill();
    text(ctx, `BEDENG ${b + 1}`, g.x + 12, bedY + LAYOUT.bedH - 8, 11, 'rgba(255,255,255,0.55)', 'left', 'bold');
    for (let p = 0; p < 8; p++) {
      const plot = world.beds[b][p];
      const r = plotRect(b, p);
      const hovered = game.input.hoverBed === b && game.input.hoverPlot === p;
      ctx.fillStyle = soilColor(plot.moisture);
      rr(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fill();
      // Furrows
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let f = 1; f < 4; f++) {
        ctx.beginPath();
        ctx.moveTo(r.x + 8, r.y + (r.h / 4) * f);
        ctx.lineTo(r.x + r.w - 8, r.y + (r.h / 4) * f);
        ctx.stroke();
      }
      // Moisture bar
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(r.x + 8, r.y + r.h - 10, r.w - 16, 5);
      ctx.fillStyle = plot.moisture < 25 ? '#ff9d5c' : '#5db4e8';
      ctx.fillRect(r.x + 8, r.y + r.h - 10, (r.w - 16) * (plot.moisture / 100), 5);
      if (plot.moisture < 25 && !plot.crop) {
        ctx.strokeStyle = 'rgba(60,30,10,0.5)';
        ctx.beginPath();
        ctx.moveTo(r.x + 20, r.y + 14);
        ctx.lineTo(r.x + 34, r.y + 30);
        ctx.moveTo(r.x + 60, r.y + 12);
        ctx.lineTo(r.x + 52, r.y + 28);
        ctx.stroke();
      }
      if (plot.fertilized) {
        ctx.fillStyle = '#ffd23e';
        ctx.font = '13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('✦', r.x + r.w - 6, r.y + 16);
      }
      if (plot.crop) {
        const crop = cropById(plot.crop);
        const cx = r.x + r.w / 2;
        const baseY = r.y + r.h - 16;
        if (plot.stage >= STAGE_READY) {
          const pulse = 1 + Math.sin(time / 300 + r.x) * 0.05;
          ctx.save();
          ctx.translate(cx, baseY - 26);
          ctx.scale(pulse, pulse);
          ctx.strokeStyle = 'rgba(255, 210, 62, 0.9)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 36, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        drawCrop(ctx, crop, plot.stage, cx, baseY, 104, plot.wilted, time);
        if (plot.pest) drawPest(ctx, cx + 22, baseY - 40, time);
        // Status as a small pill in the plot's top-left corner, never over
        // the crop: v1's centred label covered the plant and collided
        // with the PANEN! floater.
        const status = plot.wilted ? 'LAYU' : plot.stage >= STAGE_READY ? 'SIAP PANEN' : null;
        if (status) {
          ctx.font = 'bold 10px "Trebuchet MS", sans-serif';
          const pw = ctx.measureText(status).width + 12;
          ctx.fillStyle = plot.wilted ? 'rgba(120, 60, 10, 0.88)' : 'rgba(30, 60, 16, 0.88)';
          rr(ctx, r.x + 4, r.y + 4, pw, 16, 8);
          ctx.fill();
          ctx.fillStyle = plot.wilted ? '#ffd9a0' : '#ffe9b0';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(status, r.x + 10, r.y + 15);
        }
      } else if (hovered && game.tool === 'benih' && game.selectedSeed) {
        const crop = cropById(game.selectedSeed);
        text(ctx, crop.name, r.x + r.w / 2, r.y + r.h / 2, 15, 'rgba(255,255,255,0.85)', 'center', 'bold');
      }
      if (hovered) {
        ctx.strokeStyle = '#ffe9b0';
        ctx.lineWidth = 3;
        rr(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 11);
        ctx.stroke();
      }
    }
  }
  // Watering droplets while the can is pouring.
  for (const d of game.particles) {
    if (d.kind === 'drop') {
      ctx.fillStyle = 'rgba(120, 190, 255, 0.9)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 3, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'spark') {
      ctx.fillStyle = `rgba(255, 210, 62, ${Math.max(0, d.life / d.max)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'leaf') {
      ctx.fillStyle = `rgba(90, 180, 90, ${Math.max(0, d.life / d.max)})`;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 4, 2.5, d.rot, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const f of game.floaters) {
    // A dark pill behind every floater so it reads over busy beds: v1's
    // bare "PANEN!" collided with a "SIAP PANEN" label.
    const fAlpha = Math.max(0, Math.min(1, f.life / (f.max * 0.6)));
    const fSize = f.size || 18;
    ctx.globalAlpha = fAlpha;
    ctx.font = `bold ${fSize}px "Trebuchet MS", sans-serif`;
    const fw = ctx.measureText(f.label).width + 20;
    ctx.fillStyle = 'rgba(20, 32, 20, 0.65)';
    rr(ctx, f.x - fw / 2, f.y - fSize - 6, fw, fSize + 12, 10);
    ctx.fill();
    text(ctx, f.label, f.x, f.y, fSize, f.color || '#fff', 'center', 'bold');
    ctx.globalAlpha = 1;
  }
  // Rain streaks on rainy days.
  if (world.weather === 'hujan') {
    ctx.strokeStyle = 'rgba(180, 210, 255, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const rx = ((i * 97 + time * 0.35) % 1280);
      const ry = ((i * 173 + time * 0.9) % 720);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 16);
      ctx.stroke();
    }
  }
}

function drawLeftPanel(ctx, world, game, time) {
  const p = LAYOUT.leftPanel;
  ctx.fillStyle = 'rgba(32, 56, 32, 0.85)';
  rr(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  text(ctx, 'SENJA', LAYOUT.gardener.x, 92, 17, '#ffe9b0', 'center', 'bold');
  text(ctx, 'tukang kebun', LAYOUT.gardener.x, 108, 12, '#b8d8a8', 'center');
  drawGardener(ctx, LAYOUT.gardener.x, 222, time, game.wateringAnim > 0, 1.3);
  text(ctx, '💧 Gembor di tangan', LAYOUT.gardener.x, 250, 12, '#cfe3c2', 'center');
  const t = LAYOUT.toolRows;
  TOOLS.forEach((tool, i) => {
    const ry = t.y + i * (t.h + t.gap);
    const selected = game.tool === tool.id;
    ctx.fillStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.10)';
    rr(ctx, t.x, ry, t.w, t.h, 7);
    ctx.fill();
    const icon = tool.id === 'siram' ? '🚿' : tool.id === 'benih' ? '🌱' : tool.id === 'panen' ? '🧺' : tool.id === 'pupuk' ? '✦' : '🗑';
    text(ctx, `${icon} ${tool.name}`, t.x + 10, ry + 19, 15, selected ? '#3a2c10' : '#eaf4e2', 'left', selected ? 'bold' : 'normal');
    text(ctx, tool.key, t.x + t.w - 10, ry + 19, 12, selected ? '#3a2c10' : '#9db894', 'right');
  });
}

function drawRightPanel(ctx, world, game) {
  const p = LAYOUT.rightPanel;
  ctx.fillStyle = 'rgba(32, 56, 32, 0.85)';
  rr(ctx, p.x, p.y, p.w, p.h, 12);
  ctx.fill();
  const season = seasonOfDay(world.day);
  text(ctx, `HARI ${world.day} / 28`, p.x + 14, 104, 21, '#ffe9b0', 'left', 'bold');
  text(ctx, `Musim ${season.name} · hari ke-${seasonDayNumber(world.day)}`, p.x + 14, 126, 13, '#cfe3c2');
  text(ctx, `Bonus: ${season.bonus.map((id) => cropById(id).name).join(' & ')}`, p.x + 14, 146, 12, '#7ed957');
  text(ctx, `Cuaca: ${WEATHER[world.weather].name}${world.weather === 'hujan' ? ' — gratis siram!' : ''}`, p.x + 14, 166, 12, '#cfe3c2');
  // Goal bar
  text(ctx, 'TARGET', p.x + 14, 196, 12, '#b8d8a8', 'left', 'bold');
  text(ctx, `${world.coins} / 600`, p.x + p.w - 14, 196, 12, '#ffd23e', 'right', 'bold');
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  rr(ctx, p.x + 14, 204, p.w - 28, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  rr(ctx, p.x + 14, 204, (p.w - 28) * goalProgress(world), 14, 7);
  ctx.fill();
  text(ctx, `Dipanen: ${totalHarvested(world)} · Siap: ${countReady(world)}`, p.x + 14, 238, 12, '#cfe3c2');
  text(ctx, `Pupuk: ${world.pupuk} · beli 5🪙 (B)`, p.x + 14, 254, 12, '#cfe3c2');
  // Sleep button
  const s = LAYOUT.sleepBtn;
  ctx.fillStyle = game.hoverSleep ? '#ffb84d' : '#ff9d2e';
  rr(ctx, s.x, s.y, s.w, s.h, 10);
  ctx.fill();
  text(ctx, '😴 TIDUR — akhiri hari', s.x + s.w / 2, s.y + 26, 16, '#3a2c10', 'center', 'bold');
  const pb = LAYOUT.pauseBtn;
  const mb = LAYOUT.muteBtn;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, pb.x, pb.y, pb.w, pb.h, 7);
  ctx.fill();
  rr(ctx, mb.x, mb.y, mb.w, mb.h, 7);
  ctx.fill();
  text(ctx, game.paused ? '▶ Lanjut' : '⏸ Jeda (P)', pb.x + pb.w / 2, pb.y + 19, 13, '#eaf4e2', 'center');
  text(ctx, game.muted ? '🔇 Suara' : '🔊 Suara (M)', mb.x + mb.w / 2, mb.y + 19, 13, '#eaf4e2', 'center');
  text(ctx, 'Klik bedeng memakai alat.', p.x + 14, 372, 12, '#9db894');
  text(ctx, 'Spasi = tidur · R = main lagi', p.x + 14, 390, 12, '#9db894');
}

function drawBottomBar(ctx, world, game) {
  const bar = LAYOUT.bottomBar;
  ctx.fillStyle = 'rgba(24, 44, 24, 0.94)';
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  text(ctx, 'BENIH — klik kartu untuk memilih · klik + BELI untuk membeli benih', 16, 438, 15, '#ffe9b0', 'left', 'bold');
  const s = LAYOUT.seedCards;
  CROPS.forEach((crop, i) => {
    const cx = s.x + i * (s.w + s.gap);
    const selected = game.tool === 'benih' && game.selectedSeed === crop.id;
    const owned = world.seeds[crop.id] || 0;
    ctx.fillStyle = selected ? '#fff3c4' : 'rgba(255,255,255,0.08)';
    rr(ctx, cx, s.y, s.w, s.h, 10);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 3;
      rr(ctx, cx, s.y, s.w, s.h, 10);
      ctx.stroke();
    }
    // Mini crop drawing
    drawCrop(ctx, crop, 3, cx + s.w / 2, s.y + 62, 88, false, 0);
    text(ctx, crop.name, cx + s.w / 2, s.y + 84, 16, selected ? '#3a2c10' : '#fff', 'center', 'bold');
    text(ctx, `${crop.days} hari · jual ${crop.sell}🪙`, cx + s.w / 2, s.y + 103, 12, selected ? '#5a4a20' : '#b8d8a8', 'center');
    text(ctx, crop.season === seasonOfDay(world.day).id ? `★ bonus ${crop.season}` : `musim ${crop.season}`, cx + s.w / 2, s.y + 120, 12, crop.season === seasonOfDay(world.day).id ? '#ffb84d' : '#9db894', 'center');
    text(ctx, `Punya: ${owned}`, cx + s.w / 2, s.y + 137, 13, selected ? '#3a2c10' : '#eaf4e2', 'center', 'bold');
    ctx.fillStyle = world.coins >= crop.seedCost ? '#7ed957' : 'rgba(255,255,255,0.2)';
    rr(ctx, cx + 8, s.y + s.h - 28, s.w - 16, 22, 6);
    ctx.fill();
    text(ctx, `+ BELI ${crop.seedCost}🪙`, cx + s.w / 2, s.y + s.h - 13, 12, '#14301a', 'center', 'bold');
    text(ctx, `${i + 1}`, cx + 10, s.y + 18, 12, selected ? '#3a2c10' : '#9db894');
  });
  // Harvest inventory
  const h = LAYOUT.harvestPanel;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  rr(ctx, h.x, h.y, h.w, h.h, 10);
  ctx.fill();
  text(ctx, 'PANEN — hasil kebunmu', h.x + 14, h.y + 22, 15, '#ffe9b0', 'left', 'bold');
  CROPS.forEach((crop, i) => {
    const ry = h.y + 34 + i * 20;
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(h.x + 22, ry - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name, h.x + 34, ry, 13, '#eaf4e2');
    text(ctx, `× ${world.harvested[crop.id] || 0}`, h.x + 150, ry, 13, '#fff', 'left', 'bold');
    text(ctx, String((world.harvested[crop.id] || 0) * crop.sell), h.x + h.w - 26, ry, 13, '#ffd23e', 'right');
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(h.x + h.w - 14, ry - 4, 5, 0, Math.PI * 2);
    ctx.fill();
  });
  text(ctx, `Total ${totalHarvested(world)} tanaman · ${world.earned} koin dari jualan`, h.x + 14, h.y + 152, 12, '#b8d8a8');
  text(ctx, 'Tanam cepat panennya, tanam mahal untungnya — musim menentukan.', 16, 648, 13, '#9db894');
  text(ctx, 'Air tersimpan di tanah antar hari: siram hari ini, tumbuh besok. Hujan menyiram gratis.', 16, 668, 13, '#9db894');
  text(ctx, 'Ulat memakan tanaman — klik untuk membasminya. Tanaman layu bisa disiram lagi.', 16, 688, 13, '#9db894');
}

function drawSky(ctx, world, time) {
  const season = seasonOfDay(world.day);
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, season.sky[0]);
  grad.addColorStop(0.55, season.sky[1]);
  grad.addColorStop(1, '#7a9a5a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Low sun
  const sunX = 1180;
  const sunY = 92 + Math.sin(time / 4000) * 4;
  ctx.fillStyle = 'rgba(255, 236, 170, 0.9)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 110, 0.5)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 48, 0, Math.PI * 2);
  ctx.fill();
  // Distant hills
  ctx.fillStyle = '#5d8a4a';
  ctx.beginPath();
  ctx.moveTo(0, 420);
  ctx.quadraticCurveTo(320, 330, 640, 400);
  ctx.quadraticCurveTo(960, 350, 1280, 410);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  // Fireflies drifting at dusk
  for (let i = 0; i < 14; i++) {
    const fx = (i * 173 + Math.sin(time / 1600 + i * 2.1) * 30 + 1280) % 1280;
    const fy = 90 + ((i * 67) % 300) + Math.cos(time / 1300 + i) * 12;
    ctx.fillStyle = `rgba(255, 240, 150, ${0.35 + 0.3 * Math.sin(time / 300 + i * 3)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawToast(ctx, game) {
  if (!game.toast || game.toast.life <= 0) return;
  ctx.globalAlpha = Math.min(1, game.toast.life / 30);
  const msg = game.toast.label;
  ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
  const w = ctx.measureText(msg).width + 32;
  ctx.fillStyle = 'rgba(32, 56, 32, 0.92)';
  rr(ctx, (CANVAS_W - w) / 2, 76, w, 34, 10);
  ctx.fill();
  text(ctx, msg, CANVAS_W / 2, 99, 16, '#ffe9b0', 'center', 'bold');
  ctx.globalAlpha = 1;
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20, 32, 20, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'JEDA — tekan P untuk lanjut', CANVAS_W / 2, CANVAS_H / 2, 30, '#fff', 'center', 'bold');
}

// ---- screens ------------------------------------------------------------------
export function drawPlay(ctx, world, game, time) {
  drawSky(ctx, world, time);
  drawTopBar(ctx, world, time);
  drawGarden(ctx, world, game, time);
  drawLeftPanel(ctx, world, game, time);
  drawRightPanel(ctx, world, game);
  drawBottomBar(ctx, world, game);
  drawToast(ctx, game);
  if (game.paused) drawPaused(ctx);
}

export function drawTitle(ctx, world, game, time) {
  drawSky(ctx, world, time);
  // Sky life: v1 left the whole upper half an empty gradient. Clouds,
  // birds and butterflies fill it without touching the title text.
  ctx.fillStyle = 'rgba(255, 244, 214, 0.55)';
  for (let i = 0; i < 3; i++) {
    const cx = 140 + i * 480 + Math.sin(time / 6000 + i * 2) * 12;
    const cy = 66 + (i % 2) * 36;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 64, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40, cy + 6, 44, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(60, 50, 30, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const bx = 420 + i * 130 + Math.sin(time / 3000 + i) * 10;
    const by = 84 + (i % 2) * 26;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by);
    ctx.quadraticCurveTo(bx - 3, by - 7, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 7, bx + 9, by);
    ctx.stroke();
  }
  // Garden backdrop
  ctx.fillStyle = '#6fae56';
  ctx.fillRect(0, 400, CANVAS_W, 320);
  // Flower border along the top of the grass, clear of the best-score line.
  for (let i = 0; i < 24; i++) {
    const fx = 24 + i * 53;
    if (fx > 460 && fx < 820) continue; // keep the "Skor terbaik" text clear
    const fy = 402 + ((i * 37) % 10);
    ctx.fillStyle = ['#ff8fb0', '#ffd23e', '#fff', '#c9a0ff'][i % 4];
    ctx.beginPath();
    ctx.arc(fx, fy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4e7a45';
    ctx.fillRect(fx - 1, fy + 4, 2, 6);
  }
  // Bushes at both ends of the grass.
  ctx.fillStyle = '#4e7a45';
  for (const bx of [60, 1220]) {
    ctx.beginPath();
    ctx.arc(bx, 428, 34, 0, Math.PI * 2);
    ctx.arc(bx + 30, 434, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let b = 0; b < 3; b++) {
    ctx.fillStyle = '#8a6a42';
    rr(ctx, 196, 428 + b * 86, 884, 74, 10);
    ctx.fill();
    for (let p = 0; p < 8; p++) {
      const r = { x: 204 + p * 110, y: 434 + b * 86, w: 100, h: 62 };
      ctx.fillStyle = soilColor(60 + ((b * 8 + p) % 3) * 12);
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      const crop = CROPS[(b * 8 + p) % CROPS.length];
      drawCrop(ctx, crop, 1 + ((b + p) % 4), r.x + 50, r.y + 56, 84, false, time + p * 40);
    }
  }
  drawGardener(ctx, 100, 560, time, false, 1.6);
  // Butterflies around the gardener.
  for (let i = 0; i < 2; i++) {
    const bx = 170 + i * 60 + Math.sin(time / 900 + i * 2.4) * 14;
    const by = 470 + i * 40 + Math.cos(time / 700 + i) * 10;
    const flap = Math.sin(time / 120 + i * 3) * 0.5;
    ctx.fillStyle = i === 0 ? '#ffb84d' : '#ff8fb0';
    ctx.beginPath();
    ctx.ellipse(bx - 6, by, 7, 4 + flap * 3, -0.5, 0, Math.PI * 2);
    ctx.ellipse(bx + 6, by, 7, 4 + flap * 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20, 40, 20, 0.45)';
  ctx.fillRect(0, 0, CANVAS_W, 400);
  text(ctx, 'KEBUN SENJA', CANVAS_W / 2, 130, 72, '#ffe9b0', 'center', 'bold');
  text(ctx, 'Taman Empat Musim — tanam, siram, panen, dan kalahkan musim', CANVAS_W / 2, 172, 22, '#fff', 'center');
  text(ctx, 'Enam tanaman · empat musim · 28 hari · target 600 koin', CANVAS_W / 2, 204, 17, '#d8ecc9', 'center');
  // How to play
  ctx.fillStyle = 'rgba(32, 56, 32, 0.9)';
  rr(ctx, 340, 232, 600, 108, 14);
  ctx.fill();
  text(ctx, '🌱 Pilih benih (1–6), klik bedeng untuk menanam', 640, 264, 16, '#eaf4e2', 'center');
  text(ctx, '🚿 Siram (W) — tanaman hanya tumbuh kalau tanahnya basah', 640, 290, 16, '#eaf4e2', 'center');
  text(ctx, '🧺 Panen (E) saat matang — musim memberi bonus harga', 640, 316, 16, '#eaf4e2', 'center');
  const btn = { x: 490, y: 356, w: 300, h: 52 };
  ctx.fillStyle = game.hoverStart ? '#ffb84d' : '#ff9d2e';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  text(ctx, 'MULAI BERKEBUN', 640, 390, 22, '#3a2c10', 'center', 'bold');
  const best = game.best || 0;
  text(ctx, best > 0 ? `Skor terbaik: ${best}` : 'Klik atau tekan Enter untuk mulai', 640, 440 - 12, 15, '#eaf4e2', 'center');
  void time;
}

export function drawSummary(ctx, world, game) {
  drawPlay(ctx, world, game, 0);
  ctx.fillStyle = 'rgba(20, 32, 20, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const rep = world.lastNight || { grew: 0, ready: 0, wilted: 0, eaten: 0, rained: false };
  const panel = { x: 390, y: 150, w: 500, h: 380 };
  ctx.fillStyle = '#fdf6df';
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  text(ctx, `Malam berlalu — Hari ${world.day}`, 640, panel.y + 48, 26, '#3a2c10', 'center', 'bold');
  text(ctx, `Musim ${seasonOfDay(world.day).name} · Cuaca besok: ${WEATHER[world.weather].name}`, 640, panel.y + 78, 15, '#6a5a3a', 'center');
  const lines = [
    `🌱 ${rep.grew} tanaman tumbuh semalam`,
    `🧺 ${rep.ready} tanaman siap dipanen`,
    rep.wilted > 0 ? `🥀 ${rep.wilted} tanaman layu — siram lagi` : '🥀 Tidak ada yang layu',
    rep.eaten > 0 ? `🐛 ${rep.eaten} tanaman dimakan ulat` : '🐛 Tidak ada ulat',
    rep.rained ? '🌧 Hujan semalam menyiram semua bedeng' : '☀ Langit cerah — cek tanahmu',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 640, panel.y + 122 + i * 32, 17, '#3a2c10', 'center');
  });
  text(ctx, `Koin: ${world.coins}🪙 · Dipanen: ${totalHarvested(world)}`, 640, panel.y + 300, 17, '#3a2c10', 'center', 'bold');
  const btn = { x: 490, y: panel.y + 316, w: 300, h: 44 };
  ctx.fillStyle = game.hoverContinue ? '#ffb84d' : '#ff9d2e';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 10);
  ctx.fill();
  text(ctx, 'LANJUT BERKEBUN', 640, btn.y + 29, 18, '#3a2c10', 'center', 'bold');
}

export function drawEnd(ctx, world, game) {
  drawSky(ctx, world, 0);
  // The garden stays visible behind the card: v1 hid it under a flat dim.
  ctx.fillStyle = '#6fae56';
  ctx.fillRect(0, 400, CANVAS_W, 320);
  for (let b = 0; b < 3; b++) {
    ctx.fillStyle = '#8a6a42';
    rr(ctx, 196, 428 + b * 86, 884, 74, 10);
    ctx.fill();
    for (let p = 0; p < 8; p++) {
      const r = { x: 204 + p * 110, y: 434 + b * 86, w: 100, h: 62 };
      ctx.fillStyle = soilColor(60 + ((b * 8 + p) % 3) * 12);
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      const crop = CROPS[(b * 8 + p) % CROPS.length];
      drawCrop(ctx, crop, 4, r.x + 50, r.y + 56, 84, false, p * 40);
    }
  }
  ctx.fillStyle = 'rgba(20, 40, 20, 0.5)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const panel = { x: 330, y: 110, w: 620, h: 480 };
  ctx.fillStyle = '#fdf6df';
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  text(ctx, world.won ? '🎉 PANEN RAYA!' : '🌾 MUSIM BERAKHIR', 640, panel.y + 56, 34, '#3a2c10', 'center', 'bold');
  text(
    ctx,
    world.won ? 'Kamu mencapai target 600 koin sebelum musim berakhir.' : 'Target 600 koin belum tercapai — kebunmu tetap indah.',
    640,
    panel.y + 92,
    16,
    '#6a5a3a',
    'center',
  );
  text(ctx, `Koin akhir: ${world.coins}🪙`, 640, panel.y + 140, 24, '#3a2c10', 'center', 'bold');
  text(ctx, `Skor: ${game.score}   ·   Terbaik: ${game.best}`, 640, panel.y + 176, 20, '#3a2c10', 'center');
  text(ctx, `Total panen: ${totalHarvested(world)} tanaman · ${world.earned}🪙 dari jualan`, 640, panel.y + 212, 16, '#6a5a3a', 'center');
  CROPS.forEach((crop, i) => {
    const x = 420 + (i % 3) * 170;
    const y = panel.y + 250 + Math.floor(i / 3) * 52;
    drawCrop(ctx, crop, 4, x + 20, y + 26, 64, false, 0);
    text(ctx, `${crop.name} × ${world.harvested[crop.id] || 0}`, x + 44, y + 30, 15, '#3a2c10', 'left', 'bold');
  });
  const btn = { x: 490, y: panel.y + 392, w: 300, h: 48 };
  ctx.fillStyle = game.hoverRestart ? '#ffb84d' : '#ff9d2e';
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
  ctx.fill();
  text(ctx, 'MAIN LAGI (R)', 640, btn.y + 32, 20, '#3a2c10', 'center', 'bold');
  // Senja celebrates beside the card, confetti over the scene.
  drawGardener(ctx, 130, 580, 0, false, 1.5);
  for (let i = 0; i < 40; i++) {
    const cx = (i * 173 + 41) % 1280;
    const cy = (i * 97 + 13) % 560;
    ctx.fillStyle = ['#ffd23e', '#ff8fb0', '#7ed957', '#7fb0e8', '#fff'][i % 5];
    ctx.fillRect(cx, cy, 7, 4);
  }
}
