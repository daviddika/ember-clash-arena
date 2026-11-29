// Ember Clash — Twin Flame Arena: stages.js
// One job: the three stages. Each stage draws its own procedural parallax
// background on the canvas — sky gradient, far silhouettes, mid-ground
// architecture, floor and foreground details — with no images at all.
// render.js asks for the stage's palette (config.js) and calls
// drawStageBackground(ctx, stageId, t, shakeX, shakeY) every frame; the
// `t` clock drives embers, rain, snow and flicker so each stage feels alive.

import { VIEW_W, VIEW_H, GROUND_Y, STAGE_PALETTES } from './config.js';

export const STAGES = [
  { id: 'forge', name: 'Ember Forge', line: 'Hammer-song and furnace light. The floor is warm; the crowd is warmer.' },
  { id: 'storm', name: 'Storm Rooftop', line: 'Rain on tin roofs, lightning on the horizon. High above the sleeping city.' },
  { id: 'frost', name: 'Frost Garden', line: 'A frozen garden at first light. Every step crunches; every breath shows.' },
];

export function stageById(id) {
  return STAGES.find((s) => s.id === id) || STAGES[0];
}

// Deterministic pseudo-random from an index, so a stage paints the same
// skyline every frame without storing arrays.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function skyGradient(ctx, pal) {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.55, pal.skyMid);
  g.addColorStop(1, pal.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);
}

function drawSunOrMoon(ctx, pal, t, kind) {
  const x = 1060;
  const y = 118;
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = pal.glow;
  ctx.beginPath();
  ctx.arc(x, y, kind === 'sun' ? 46 : 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(x, y, kind === 'sun' ? 74 : 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSkyline(ctx, pal, parallax, baseY, color, seed, minH, maxH) {
  ctx.fillStyle = color;
  let x = -parallax * 40;
  let i = 0;
  while (x < VIEW_W + 80) {
    const w = 60 + hash(seed + i * 3) * 90;
    const h = minH + hash(seed + i * 7) * (maxH - minH);
    ctx.fillRect(x, baseY - h, w, h + 4);
    // Windows: tiny lit rectangles, deterministic per building.
    if (color !== pal.far) {
      ctx.fillStyle = pal.accent;
      ctx.globalAlpha = 0.5;
      for (let wy = 0; wy < 3; wy += 1) {
        for (let wx = 0; wx < 3; wx += 1) {
          if (hash(seed + i * 13 + wy * 5 + wx) > 0.55) {
            ctx.fillRect(x + 10 + wx * 22, baseY - h + 14 + wy * 26, 9, 12);
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
    }
    x += w + 14;
    i += 1;
  }
}

function drawFloor(ctx, pal, t) {
  const g = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
  g.addColorStop(0, pal.floor);
  g.addColorStop(1, '#0a070c');
  ctx.fillStyle = g;
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  // Floor line and perspective boards.
  ctx.fillStyle = pal.floorLine;
  ctx.globalAlpha = 0.7;
  ctx.fillRect(0, GROUND_Y, VIEW_W, 3);
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = pal.floorLine;
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const x = ((i * 173 + 40) % VIEW_W);
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 3);
    ctx.lineTo(x + (x - VIEW_W / 2) * 0.12, VIEW_H);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawEmbers(ctx, t, count) {
  for (let i = 0; i < count; i += 1) {
    const speed = 0.4 + hash(i * 3) * 0.9;
    const x = (hash(i * 11) * VIEW_W + t * 12 * speed) % VIEW_W;
    const y = GROUND_Y - ((t * 22 * speed + hash(i * 7) * 480) % 520);
    const size = 1.5 + hash(i * 5) * 2.5;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.05 + i));
    ctx.fillStyle = i % 3 === 0 ? '#ffd23e' : '#ff7a1a';
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, t, count) {
  ctx.strokeStyle = 'rgba(160, 200, 255, 0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < count; i += 1) {
    const x = (hash(i * 17) * (VIEW_W + 200) + t * 9) % (VIEW_W + 200) - 100;
    const y = (hash(i * 23) * VIEW_H + t * 26) % VIEW_H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
    ctx.stroke();
  }
}

function drawSnow(ctx, t, count) {
  ctx.fillStyle = '#e8fbff';
  for (let i = 0; i < count; i += 1) {
    const drift = Math.sin(t * 0.02 + i) * 18;
    const x = (hash(i * 29) * VIEW_W + drift + t * 2) % VIEW_W;
    const y = (hash(i * 31) * VIEW_H + t * (6 + hash(i * 13) * 8)) % VIEW_H;
    ctx.globalAlpha = 0.5 + 0.4 * hash(i * 3);
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + hash(i * 5) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawForge(ctx, pal, t, shakeX) {
  skyGradient(ctx, pal);
  drawSunOrMoon(ctx, pal, t, 'sun');
  // Furnace chimneys, far and near.
  drawSkyline(ctx, pal, 0.15, GROUND_Y - 120, pal.far, 11, 120, 260);
  drawSkyline(ctx, pal, 0.35, GROUND_Y - 40, pal.near, 47, 80, 190);
  // Anvil silhouettes and hanging chains in the mid-ground.
  ctx.fillStyle = '#1c0d12';
  ctx.fillRect(120, GROUND_Y - 96, 90, 96);
  ctx.fillRect(150, GROUND_Y - 116, 30, 22);
  ctx.fillRect(1070, GROUND_Y - 84, 80, 84);
  ctx.strokeStyle = '#1c0d12';
  ctx.lineWidth = 5;
  for (const cx of [420, 700, 900]) {
    ctx.beginPath();
    ctx.moveTo(cx, GROUND_Y - 210);
    ctx.lineTo(cx, GROUND_Y - 120);
    ctx.stroke();
    ctx.fillStyle = '#1c0d12';
    ctx.beginPath();
    ctx.arc(cx, GROUND_Y - 108, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  // Furnace glow: two braziers flanking the arena.
  for (const bx of [90, 1190]) {
    const flicker = 0.75 + 0.25 * Math.sin(t * 0.12 + bx);
    const g = ctx.createRadialGradient(bx, GROUND_Y - 40, 4, bx, GROUND_Y - 40, 120 * flicker);
    g.addColorStop(0, 'rgba(255, 150, 40, 0.85)');
    g.addColorStop(1, 'rgba(255, 90, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - 130, GROUND_Y - 170, 260, 170);
    ctx.fillStyle = '#241019';
    ctx.fillRect(bx - 26, GROUND_Y - 52, 52, 52);
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.moveTo(bx - 20, GROUND_Y - 52);
    ctx.lineTo(bx, GROUND_Y - 92 - flicker * 12);
    ctx.lineTo(bx + 20, GROUND_Y - 52);
    ctx.closePath();
    ctx.fill();
  }
  drawFloor(ctx, pal, t);
  drawEmbers(ctx, t, 46);
}

function drawStorm(ctx, pal, t, shakeX) {
  skyGradient(ctx, pal);
  // Lightning: a rare, brief flash on a deterministic cycle.
  const cycle = t % 420;
  if (cycle > 396 && cycle < 404) {
    ctx.fillStyle = `rgba(220, 235, 255, ${(404 - cycle) / 8 * 0.25})`;
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y);
    ctx.strokeStyle = '#eaf4ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    let lx = 820;
    let ly = 0;
    ctx.moveTo(lx, ly);
    while (ly < 300) {
      lx += (hash(Math.floor(t) + ly) - 0.5) * 90;
      ly += 44;
      ctx.lineTo(lx, ly);
    }
    ctx.stroke();
  }
  drawSunOrMoon(ctx, pal, t, 'moon');
  drawSkyline(ctx, pal, 0.15, GROUND_Y - 110, pal.far, 23, 140, 300);
  drawSkyline(ctx, pal, 0.35, GROUND_Y - 30, pal.near, 71, 90, 210);
  // Rooftop details: water tower, antennae, vents.
  ctx.fillStyle = '#0c1424';
  ctx.fillRect(180, GROUND_Y - 190, 70, 60);
  ctx.beginPath();
  ctx.moveTo(180, GROUND_Y - 190);
  ctx.lineTo(215, GROUND_Y - 224);
  ctx.lineTo(250, GROUND_Y - 190);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0c1424';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(1000, GROUND_Y - 30);
  ctx.lineTo(1000, GROUND_Y - 220);
  ctx.stroke();
  ctx.fillStyle = '#ffe45e';
  ctx.beginPath();
  ctx.arc(1000, GROUND_Y - 226, 7, 0, Math.PI * 2);
  ctx.fill();
  // Puddles that catch the lightning.
  ctx.fillStyle = 'rgba(140, 190, 255, 0.18)';
  for (let i = 0; i < 5; i += 1) {
    const px = 150 + hash(i * 41) * 980;
    ctx.beginPath();
    ctx.ellipse(px, GROUND_Y + 52 + (i % 3) * 22, 70 + hash(i * 7) * 60, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawFloor(ctx, pal, t);
  drawRain(ctx, t, 90);
}

function drawFrost(ctx, pal, t, shakeX) {
  skyGradient(ctx, pal);
  drawSunOrMoon(ctx, pal, t, 'moon');
  // Frozen trees, far and near, drawn as bare branching silhouettes.
  const tree = (x, baseY, h, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x, baseY - h);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let b = 0; b < 6; b += 1) {
      const by = baseY - h * (0.35 + hash(b * 3 + x) * 0.55);
      const dir = b % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(x, by);
      ctx.lineTo(x + dir * (26 + hash(b + x) * 30), by - 34 - hash(b * 7 + x) * 22);
      ctx.stroke();
    }
  };
  for (let i = 0; i < 7; i += 1) tree(60 + i * 180 + hash(i) * 40, GROUND_Y - 90, 130 + hash(i * 3) * 90, pal.far);
  for (let i = 0; i < 4; i += 1) tree(200 + i * 300 + hash(i * 9) * 60, GROUND_Y - 20, 90 + hash(i * 5) * 60, pal.near);
  // A frozen fountain at the garden's heart, behind the fighters.
  ctx.fillStyle = '#1a3542';
  ctx.beginPath();
  ctx.ellipse(640, GROUND_Y - 46, 130, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fd8d2';
  ctx.beginPath();
  ctx.ellipse(640, GROUND_Y - 52, 104, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8fff4';
  ctx.fillRect(634, GROUND_Y - 150, 12, 100);
  ctx.beginPath();
  ctx.arc(640, GROUND_Y - 156, 22, 0, Math.PI * 2);
  ctx.fill();
  // Hedges dusted with snow.
  ctx.fillStyle = '#1a3542';
  for (const hx of [40, 1140]) ctx.fillRect(hx, GROUND_Y - 58, 100, 58);
  ctx.fillStyle = '#e8fbff';
  for (const hx of [40, 1140]) ctx.fillRect(hx, GROUND_Y - 62, 100, 10);
  drawFloor(ctx, pal, t);
  drawSnow(ctx, t, 70);
}

export function drawStageBackground(ctx, stageId, t, shakeX = 0, shakeY = 0) {
  const pal = STAGE_PALETTES[stageId] || STAGE_PALETTES.forge;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  if (stageId === 'storm') drawStorm(ctx, pal, t, shakeX);
  else if (stageId === 'frost') drawFrost(ctx, pal, t, shakeX);
  else drawForge(ctx, pal, t, shakeX);
  ctx.restore();
}

export function stagePalette(stageId) {
  return STAGE_PALETTES[stageId] || STAGE_PALETTES.forge;
}
