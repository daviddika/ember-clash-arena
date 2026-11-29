// Ember Clash — Twin Flame Arena: render.js
// One job: everything the eye sees. Canvas drawing of the fighters
// (procedural silhouettes built from each fighter's proportions and
// palette — no images), the HUD (health bars, meter, timer, round pips,
// combo counters), projectiles, hit sparks, damage numbers, banners, and
// every menu screen (title, mode select, character select, stage select,
// how-to, pause, match end). It reads game state and never changes it,
// except for recording the clickable button rectangles main.js needs.
//
// Fighter poses are driven by state: idle bob, walk cycle, jump tuck,
// crouch, block guard, attack extension per move height, hit recoil,
// KO lying down, win pose. The drawing flips horizontally with facing.

import { VIEW_W, VIEW_H, GROUND_Y, MAX_HP, MAX_METER } from './config.js';
import { FIGHTERS } from './fighters.js';
import { STAGES } from './stages.js';
import { drawStageBackground } from './stages.js';
import { frameDataTable } from './moves.js';

export const SCREEN_PLAY = { x: 0, y: 0, w: VIEW_W, h: VIEW_H };

// Every button drawn this frame, rebuilt each render: {id, x, y, w, h}.
// main.js checks clicks against this list.
export function freshButtons() {
  return [];
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function textOutline(ctx, str, x, y, size, color, outline = '#000', align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = outline;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawButton(ctx, buttons, id, x, y, w, h, label, sub, opts = {}) {
  const hovered = opts.hover;
  ctx.save();
  if (hovered) ctx.shadowColor = opts.accent || '#ffb347';
  if (hovered) ctx.shadowBlur = 18;
  ctx.fillStyle = opts.selected ? '#ffb347' : 'rgba(16, 12, 22, 0.88)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = opts.selected ? '#fff3e0' : (opts.accent || '#ffb347');
  ctx.lineWidth = opts.selected ? 4 : 2;
  ctx.stroke();
  ctx.restore();
  text(ctx, label, x + w / 2, y + h / 2 - (sub ? 10 : 0), opts.size || 24, opts.selected ? '#1c0d12' : '#fff3e0');
  if (sub) text(ctx, sub, x + w / 2, y + h / 2 + 16, 13, opts.selected ? '#3a2410' : '#c9b8a8', 'center', 'normal');
  buttons.push({ id, x, y, w, h });
  return hovered;
}

// --- fighters ---------------------------------------------------------------

function limb(ctx, x1, y1, x2, y2, w, color, shade) {
  ctx.strokeStyle = shade;
  ctx.lineWidth = w + 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawFighter(ctx, f, t, opts = {}) {
  const def = f.def;
  const pal = def.palette;
  const dir = f.facing;
  const h = def.height;
  const s = def.bulk;
  const scale = opts.scale || 1;
  const crouch = f.state === 'crouch' || (f.state === 'block' && f.crouchBlocking);
  const squash = crouch ? 0.74 : 1;
  const bob = f.state === 'idle' ? Math.sin(t * 0.09 + f.bobPhase) * 3 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;
  const hitLean = f.state === 'hit' ? -dir * 10 : 0;
  const ko = f.state === 'ko';

  const hipY = -def.legLen * squash;
  const shoulderY = hipY - (h - def.legLen - def.headR * 2) * squash;
  const headY = shoulderY - def.headR - 6;
  const shoulderW = def.shoulderW * s / 2;
  const hipW = def.hipW * s / 2;

  // Shadow (skipped for select-screen portraits, which are not on the floor).
  if (opts.shadow !== false) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(f.x, GROUND_Y + 8, 46 * s, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(f.x, f.y);
  if (ko) {
    // Lying flat on the ground, knocked out: rotate the whole body so it
    // lies along the floor instead of standing squashed.
    ctx.rotate(dir * 1.45);
    ctx.translate(0, 6);
  } else ctx.scale(dir, 1);
  ctx.scale(scale, scale);
  ctx.translate(hitLean, -bob);

  // Legs.
  const legSpread = f.state === 'walk' ? walkSwing : 8;
  const frontFootX = legSpread;
  const backFootX = -legSpread * 0.8;
  limb(ctx, -6, hipY, backFootX - 6, -2, 13 * s, pal.pants, pal.pantsShade);
  limb(ctx, 6, hipY, frontFootX + 8, -2, 13 * s, pal.pants, pal.pantsShade);
  // Boots.
  ctx.fillStyle = pal.boots;
  rr(ctx, backFootX - 16, -12, 26, 12, 4); ctx.fill();
  rr(ctx, frontFootX - 2, -12, 26, 12, 4); ctx.fill();

  // Torso.
  ctx.fillStyle = pal.topShade;
  rr(ctx, -shoulderW - 3, shoulderY - 4, shoulderW * 2 + 6, hipY - shoulderY + 10, 12);
  ctx.fill();
  ctx.fillStyle = pal.top;
  rr(ctx, -shoulderW, shoulderY, shoulderW * 2, hipY - shoulderY + 4, 12);
  ctx.fill();
  // Belt / trim.
  ctx.fillStyle = pal.trim;
  ctx.fillRect(-hipW, hipY - 8, hipW * 2, 6);
  // Chest emblem: a small flame diamond, the Twin Flame mark.
  ctx.fillStyle = pal.glow;
  ctx.beginPath();
  ctx.moveTo(0, shoulderY + 16);
  ctx.lineTo(9, shoulderY + 28);
  ctx.lineTo(0, shoulderY + 40);
  ctx.lineTo(-9, shoulderY + 28);
  ctx.closePath();
  ctx.fill();

  // Arms — pose depends on state and on the move being thrown.
  const guardY = shoulderY + 16;
  const move = f.move;
  const attacking = f.state === 'attack' && move;
  const airAttack = f.state === 'jumpAttack' && move;
  let frontArm = { x2: 26, y2: guardY + 16 };
  let backArm = { x2: -20, y2: guardY + 22 };
  if (f.state === 'block') {
    frontArm = { x2: 22, y2: guardY - 6 };
    backArm = { x2: 12, y2: guardY - 16 };
  } else if (attacking || airAttack) {
    const m = move;
    const ext = m.range * 0.62 + 20;
    if (m.height === 'low') frontArm = { x2: ext, y2: -14 };
    else if (m.height === 'high') frontArm = { x2: ext * 0.55, y2: headY - 6 };
    else if (m.action === 'projectile') frontArm = { x2: ext * 0.8, y2: guardY - 4 };
    else if (m.action === 'super') { frontArm = { x2: ext, y2: guardY }; backArm = { x2: ext * 0.85, y2: guardY + 14 }; }
    else frontArm = { x2: ext, y2: guardY + 2 };
  } else if (f.state === 'win') {
    frontArm = { x2: 14, y2: headY - 26 };
    backArm = { x2: -12, y2: headY - 20 };
  } else if (f.state === 'hit') {
    frontArm = { x2: -8, y2: guardY - 18 };
    backArm = { x2: -26, y2: guardY - 8 };
  }
  const armLen = def.armLen;
  const frontShoulder = { x: shoulderW - 4, y: shoulderY + 10 };
  const backShoulder = { x: -shoulderW + 6, y: shoulderY + 12 };
  // Back arm first (behind torso).
  limb(ctx, backShoulder.x, backShoulder.y, backArm.x2, backArm.y2, 11 * s, pal.topShade, pal.topShade);
  limb(ctx, frontShoulder.x, frontShoulder.y, frontArm.x2, frontArm.y2, 11 * s, pal.skin, pal.skinShade);
  // Gloves / fists.
  ctx.fillStyle = pal.gloves;
  ctx.beginPath(); ctx.arc(frontArm.x2, frontArm.y2, 10 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(backArm.x2, backArm.y2, 9 * s, 0, Math.PI * 2); ctx.fill();

  // Head.
  ctx.fillStyle = pal.skinShade;
  ctx.beginPath(); ctx.arc(2, headY + 2, def.headR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.skin;
  ctx.beginPath(); ctx.arc(0, headY, def.headR, 0, Math.PI * 2); ctx.fill();
  // Eyes: determined, facing forward.
  ctx.fillStyle = '#1c0d12';
  ctx.beginPath(); ctx.arc(8, headY - 2, 2.6, 0, Math.PI * 2); ctx.fill();
  // Hair / crest / veil, per fighter — the silhouette difference.
  ctx.fillStyle = pal.hair;
  if (def.hair === 'flame') {
    ctx.beginPath();
    ctx.moveTo(-def.headR, headY - 6);
    ctx.quadraticCurveTo(-def.headR - 6, headY - def.headR - 22, -4, headY - def.headR - 14);
    ctx.quadraticCurveTo(2, headY - def.headR - 30, 8, headY - def.headR - 12);
    ctx.quadraticCurveTo(16, headY - def.headR - 20, def.headR + 2, headY - 8);
    ctx.quadraticCurveTo(def.headR - 4, headY - def.headR + 4, 0, headY - def.headR + 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = pal.hairHot;
    ctx.beginPath();
    ctx.moveTo(-6, headY - def.headR - 8);
    ctx.quadraticCurveTo(0, headY - def.headR - 20, 8, headY - def.headR - 6);
    ctx.closePath(); ctx.fill();
  } else if (def.hair === 'crest') {
    ctx.beginPath();
    ctx.moveTo(-def.headR + 2, headY - 4);
    ctx.lineTo(-2, headY - def.headR - 16);
    ctx.lineTo(8, headY - def.headR - 26);
    ctx.lineTo(16, headY - def.headR - 8);
    ctx.lineTo(def.headR - 2, headY - 6);
    ctx.closePath(); ctx.fill();
  } else if (def.hair === 'crest-stone') {
    ctx.fillStyle = pal.hair;
    rr(ctx, -def.headR - 2, headY - def.headR - 8, def.headR * 2 + 4, 12, 5); ctx.fill();
    ctx.fillStyle = pal.hairHot;
    ctx.beginPath(); ctx.arc(-8, headY - def.headR - 6, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(8, headY - def.headR - 8, 5, 0, Math.PI * 2); ctx.fill();
  } else {
    // MIRA's veil: a long pale fall behind the head.
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-def.headR + 4, headY - def.headR + 2);
    ctx.quadraticCurveTo(-def.headR - 18, headY + 26, -def.headR - 6, shoulderY + 22);
    ctx.lineTo(-2, shoulderY + 10);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, headY - def.headR + 4, def.headR - 2, Math.PI, 0);
    ctx.fill();
  }

  // Super aura: a fighter with a full meter burns brighter.
  if (f.meter >= 100 && f.state !== 'ko') {
    ctx.globalAlpha = 0.25 + 0.12 * Math.sin(t * 0.15);
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.arc(0, shoulderY - 30, def.height * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Attack reach arc (only while the hitbox is live) — a subtle tell.
  if ((f.state === 'attack' || f.state === 'jumpAttack') && f.move) {
    const m = f.move;
    if (f.stateT >= m.startup && f.stateT < m.startup + m.active) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = pal.glow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.x, f.y - f.height * 0.55, m.range * 0.7, f.facing === 1 ? -0.9 : Math.PI - 0.9, f.facing === 1 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// --- HUD --------------------------------------------------------------------

function drawHealthBar(ctx, f, x, y, w, flip) {
  const pct = Math.max(0, f.hp / MAX_HP);
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  rr(ctx, x - 3, y - 3, w + 6, 30, 6); ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  if (flip) { grad.addColorStop(0, '#ff9a3c'); grad.addColorStop(1, '#ff2e2e'); }
  else { grad.addColorStop(0, '#ff2e2e'); grad.addColorStop(1, '#ffb347'); }
  ctx.fillStyle = '#3a0d0d';
  rr(ctx, x, y, w, 24, 4); ctx.fill();
  const fillW = Math.max(0, w * pct);
  ctx.fillStyle = grad;
  if (flip) { rr(ctx, x + w - fillW, y, fillW, 24, 4); ctx.fill(); }
  else { rr(ctx, x, y, fillW, 24, 4); ctx.fill(); }
  // Damage ghost: the pale bar that drains after the red one.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(flip ? x : x + fillW, y + 2, 0, 20);
  // Meter under the health bar.
  const mpct = f.meter / MAX_METER;
  ctx.fillStyle = '#12233a';
  rr(ctx, x, y + 30, w, 10, 4); ctx.fill();
  const mgrad = ctx.createLinearGradient(x, 0, x + w, 0);
  mgrad.addColorStop(0, '#2e7dff'); mgrad.addColorStop(1, '#7fd4ff');
  ctx.fillStyle = mgrad;
  const mfill = Math.max(0, w * mpct);
  if (flip) { rr(ctx, x + w - mfill, y + 30, mfill, 10, 4); ctx.fill(); }
  else { rr(ctx, x, y + 30, mfill, 10, 4); ctx.fill(); }
  if (f.meter >= 100) {
    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(Date.now() / 120);
    text(ctx, 'SUPER READY', flip ? x + w : x, y + 52, 13, '#7fd4ff', flip ? 'right' : 'left');
    ctx.restore();
  }
  ctx.restore();
}

function drawHud(ctx, fight, t) {
  const [a, b] = fight.fighters;
  ctx.save();
  // Top panel.
  ctx.fillStyle = 'rgba(8, 6, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, 86);
  text(ctx, a.def.name, 40, 26, 26, a.def.palette.glow, 'left');
  text(ctx, b.def.name, VIEW_W - 40, 26, 26, b.def.palette.glow, 'right');
  drawHealthBar(ctx, a, 40, 40, 470, false);
  drawHealthBar(ctx, b, VIEW_W - 40 - 470, 40, 470, true);
  // Timer in the middle.
  ctx.fillStyle = '#0c0a12';
  rr(ctx, VIEW_W / 2 - 46, 8, 92, 62, 10); ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, String(fight.timerSeconds), VIEW_W / 2, 40, 34, fight.timerSeconds <= 10 ? '#ff4d4d' : '#fff3e0');
  // Round pips.
  for (let i = 0; i < 2; i += 1) {
    ctx.fillStyle = i < a.roundsWon ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(560 + i * 22, 78, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < b.roundsWon ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(VIEW_W - 560 - i * 22, 78, 7, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, `ROUND ${fight.round}`, VIEW_W / 2, 84, 13, '#c9b8a8');
  // Combo counters.
  for (let i = 0; i < 2; i += 1) {
    const c = fight.comboDisplay[i];
    if (c && c.hits > 1) {
      const x = i === 0 ? 60 : VIEW_W - 60;
      textOutline(ctx, `${c.hits} HITS`, x, 150, 34, '#ffd23e', '#000', i === 0 ? 'left' : 'right');
      text(ctx, `${c.damage} damage`, x, 182, 16, '#fff3e0', i === 0 ? 'left' : 'right', 'normal');
    }
  }
  ctx.restore();
}

function drawProjectiles(ctx, fight) {
  for (const p of fight.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, p.size + 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, p.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, p.size + 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, fight) {
  for (const pt of fight.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.t / pt.max);
    ctx.fillStyle = pt.color;
    if (pt.shape === 'spark') {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);
      ctx.fillRect(-pt.size, -1.5, pt.size * 2, 3);
      ctx.fillRect(-1.5, -pt.size, 3, pt.size * 2);
    } else if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size * (1 - pt.t / pt.max) + 6, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  for (const d of fight.damageNumbers) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, d.t / 40);
    textOutline(ctx, d.text, d.x, d.y, 24, d.color, '#000');
    ctx.restore();
  }
}

// --- banners ------------------------------------------------------------------

function drawBanner(ctx, fight) {
  if (!fight.banner) return;
  const big = fight.phase === 'roundEnd' || fight.phase === 'matchEnd';
  const size = big ? 92 : 64;
  const y = fight.phase === 'intro' ? 250 : 230;
  ctx.save();
  if (fight.phase === 'intro' && fight.phaseT < 30) ctx.globalAlpha = fight.phaseT / 30;
  textOutline(ctx, fight.banner, VIEW_W / 2, y, size, '#ffd23e', '#1c0d12');
  if (fight.bannerSub) textOutline(ctx, fight.bannerSub, VIEW_W / 2, y + size * 0.75, 26, '#fff3e0', '#1c0d12');
  ctx.restore();
}

// --- screens ------------------------------------------------------------------

function drawTitle(ctx, game, buttons, t, mouse) {
  drawStageBackground(ctx, 'forge', t);
  ctx.fillStyle = 'rgba(8, 6, 12, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  textOutline(ctx, 'EMBER CLASH', VIEW_W / 2, 190, 96, '#ffb347', '#1c0d12');
  textOutline(ctx, '— Twin Flame Arena —', VIEW_W / 2, 268, 30, '#fff3e0', '#1c0d12');
  text(ctx, 'Four fighters. One arena. Best of three rounds.', VIEW_W / 2, 320, 20, '#c9b8a8', 'center', 'normal');
  const bw = 340;
  const bx = VIEW_W / 2 - bw / 2;
  drawButton(ctx, buttons, 'start', bx, 380, bw, 64, 'FIGHT', 'Versus · CPU · Arcade · Training', { hover: hover(mouse, bx, 380, bw, 64), size: 28 });
  drawButton(ctx, buttons, 'howto', bx, 460, bw, 52, 'HOW TO PLAY', 'Controls, moves and frame data', { hover: hover(mouse, bx, 460, bw, 52), size: 20 });
  text(ctx, 'A two-player fighting game — keyboard + mouse · sound on for the full forge', VIEW_W / 2, 580, 15, '#c9b8a8', 'center', 'normal');
  text(ctx, 'P1: A/D move · W jump · S block · F/G/H attacks   ·   P2: Arrows + J/K/L', VIEW_W / 2, 610, 15, '#c9b8a8', 'center', 'normal');
}

function hover(mouse, x, y, w, h) {
  return mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
}

function drawModeSelect(ctx, game, buttons, t, mouse) {
  drawStageBackground(ctx, 'storm', t);
  ctx.fillStyle = 'rgba(8, 6, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  textOutline(ctx, 'CHOOSE YOUR BATTLE', VIEW_W / 2, 110, 48, '#fff3e0', '#1c0d12');
  const modes = [
    { id: 'versus', label: 'VERSUS 2P', sub: 'Two players, one keyboard', desc: 'P1 vs P2 on the same screen. The classic.' },
    { id: 'cpu', label: 'VS CPU', sub: 'Easy · Normal · Hard', desc: 'Pick a difficulty and test your reads.' },
    { id: 'arcade', label: 'ARCADE LADDER', sub: '3 opponents, rising difficulty', desc: 'Beat Volt, Kara and Bram in a row to take the crown.' },
    { id: 'training', label: 'TRAINING', sub: 'Dummy + frame data', desc: 'Lab your combos. Infinite HP toggle, live frame data.' },
  ];
  modes.forEach((m, i) => {
    const x = 140 + i * 260;
    const y = 190;
    const hov = hover(mouse, x, y, 230, 260);
    drawButton(ctx, buttons, `mode-${m.id}`, x, y, 230, 260, m.label, m.sub, { hover: hov, size: 22 });
    text(ctx, m.desc, x + 115, y + 200, 14, '#c9b8a8', 'center', 'normal');
  });
  drawButton(ctx, buttons, 'back-title', 40, 640, 180, 44, '← BACK', null, { hover: hover(mouse, 40, 640, 180, 44), size: 18 });
  if (game.mode === 'cpu') {
    text(ctx, 'CPU difficulty: use ← → or click', VIEW_W / 2, 520, 18, '#ffd23e');
  }
}

function drawSelect(ctx, game, buttons, t, mouse) {
  const stage = game.stageId || 'forge';
  drawStageBackground(ctx, stage, t);
  ctx.fillStyle = 'rgba(8, 6, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  textOutline(ctx, 'CHOOSE YOUR FIGHTER', VIEW_W / 2, 86, 44, '#fff3e0', '#1c0d12');
  const p1 = game.selectP1;
  const p2 = game.selectP2;
  FIGHTERS.forEach((f, i) => {
    const x = 110 + i * 280;
    const y = 140;
    const w = 240;
    const h = 380;
    const hov = hover(mouse, x, y, w, h);
    ctx.save();
    if (p1 === i || p2 === i) ctx.shadowColor = p1 === i ? '#ff6a00' : '#4dc3ff';
    if (p1 === i || p2 === i) ctx.shadowBlur = 22;
    ctx.fillStyle = hov ? 'rgba(40, 28, 44, 0.95)' : 'rgba(16, 12, 22, 0.9)';
    rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = p1 === i ? '#ff6a00' : p2 === i ? '#4dc3ff' : '#5a4a5a';
    ctx.lineWidth = p1 === i || p2 === i ? 4 : 2;
    ctx.stroke();
    ctx.restore();
    text(ctx, f.name, x + w / 2, y + 36, 30, f.palette.glow);
    text(ctx, f.title, x + w / 2, y + 68, 15, '#fff3e0', 'center', 'normal');
    text(ctx, `${f.style} · ${f.difficulty}`, x + w / 2, y + 94, 14, '#c9b8a8', 'center', 'normal');
    if (p1 === i) text(ctx, '◀ P1 ▶', x + 22, y + 122, 18, '#ff6a00', 'left');
    if (p2 === i) text(ctx, '◀ P2 ▶', x + w - 22, y + 122, 18, '#4dc3ff', 'right');
    // Portrait: the fighter drawn at 0.8 scale on a pedestal, clear of the
    // name block above and the tagline below.
    const ghost = { ...createGhostFighter(f), x: x + w / 2, y: y + 300, facing: 1, state: 'idle', stateT: 0, bobPhase: i * 1.7, walkPhase: 0, meter: p1 === i || p2 === i ? 100 : 0, move: null };
    drawFighter(ctx, ghost, t + i * 20, { scale: 0.8, shadow: false });
    const lines = wrapText(f.tagline, 30).slice(0, 2);
    lines.forEach((ln, li) => text(ctx, ln, x + w / 2, y + 326 + li * 18, 13, '#c9b8a8', 'center', 'normal'));
    buttons.push({ id: `pick-${i}`, x, y, w, h });
  });
  text(ctx, game.mode === 'versus' ? 'P1: A/D to choose, F to lock in · P2: ←/→ to choose, J to lock in' : 'P1: A/D to choose, F to lock in · CPU picks after you', VIEW_W / 2, 556, 17, '#ffd23e');
  text(ctx, 'Click a card to lock in P1. Super: ' + (FIGHTERS[p1]?.superName || '') + ' — costs a full meter.', VIEW_W / 2, 588, 15, '#c9b8a8', 'center', 'normal');
  drawButton(ctx, buttons, 'back-mode', 40, 640, 180, 44, '← BACK', null, { hover: hover(mouse, 40, 640, 180, 44), size: 18 });
  if (game.selectP1Locked && game.selectP2Locked) {
    drawButton(ctx, buttons, 'to-stage', VIEW_W / 2 - 130, 620, 260, 52, 'CHOOSE STAGE →', null, { hover: hover(mouse, VIEW_W / 2 - 130, 620, 260, 52), size: 20 });
  }
}

function createGhostFighter(f) {
  return {
    id: f.id, def: f, side: 0, x: 0, y: 0, vx: 0, vy: 0, facing: 1,
    width: f.width, height: f.height, hp: 1000, meter: 0, state: 'idle',
    stateT: 0, move: null, moveHitDone: false, combo: 0, comboTimer: 0,
    roundsWon: 0, blocking: false, crouchBlocking: false, onGround: true,
    hitstun: 0, blockstun: 0, armor: 0, bobPhase: 0, walkPhase: 0,
    lastMove: null, lastMoveAdvantage: 0,
  };
}

function wrapText(str, maxChars) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > maxChars) { lines.push(cur.trim()); cur = w; }
    else cur += ' ' + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
}

function drawStageSelect(ctx, game, buttons, t, mouse) {
  drawStageBackground(ctx, game.stageId || 'forge', t);
  ctx.fillStyle = 'rgba(8, 6, 12, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  textOutline(ctx, 'CHOOSE YOUR STAGE', VIEW_W / 2, 110, 46, '#fff3e0', '#1c0d12');
  STAGES.forEach((s, i) => {
    const x = 150 + i * 340;
    const y = 200;
    const hov = hover(mouse, x, y, 300, 240);
    const sel = game.stageId === s.id;
    drawButton(ctx, buttons, `stage-${s.id}`, x, y, 300, 240, s.name, s.line, { hover: hov, selected: sel, size: 24 });
  });
  text(ctx, 'A/D or ←/→ to browse · Enter / click to fight', VIEW_W / 2, 500, 18, '#ffd23e');
  drawButton(ctx, buttons, 'fight-start', VIEW_W / 2 - 150, 550, 300, 60, 'FIGHT!', null, { hover: hover(mouse, VIEW_W / 2 - 150, 550, 300, 60), size: 28 });
  drawButton(ctx, buttons, 'back-select', 40, 640, 180, 44, '← BACK', null, { hover: hover(mouse, 40, 640, 180, 44), size: 18 });
}

function drawHowto(ctx, game, buttons, t, mouse) {
  drawStageBackground(ctx, 'frost', t);
  ctx.fillStyle = 'rgba(8, 6, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  textOutline(ctx, 'HOW TO PLAY', VIEW_W / 2, 80, 44, '#fff3e0', '#1c0d12');
  const lines = [
    'Goal: win 2 rounds. A round ends by KO or when the 60-second timer runs out.',
    '',
    'P1 — Move A / D · Jump W · Block S (hold) or hold Away · Dash: double-tap A or D',
    'P1 — Jab F · Heavy G · Sweep H · Uppercut R · Bolt T · Super Y (full meter) · Throw E',
    'P2 — Move ← / → · Jump ↑ · Block ↓ (hold) or hold Away · Dash: double-tap ← or →',
    'P2 — Jab J · Heavy K · Sweep L · Uppercut U · Bolt I · Super O (full meter) · Throw P',
    '',
    'Blocking: stand block stops mid and high attacks. Hold Block (S / ↓) to crouch-block Sweeps.',
    'Jump attacks are overheads — they beat a crouch block. Throws are unblockable — they beat a block.',
    'Jabs beat throws. Uppercut beats jumps. Two fireballs that meet in the air clash and cancel.',
    'Meter builds when you hit, block, or take a hit. A full meter unlocks your Super.',
    'Esc pauses · M mutes the music and sound · Training: T toggles infinite HP, R resets positions.',
    '',
    'Frame data lives on the Training screen — every move shows startup / active / recovery.',
  ];
  lines.forEach((ln, i) => text(ctx, ln, VIEW_W / 2, 130 + i * 28, ln === '' ? 10 : 17, ln.startsWith('P1') || ln.startsWith('P2') ? '#ffd23e' : '#fff3e0', 'center', 'normal'));
  drawButton(ctx, buttons, 'back-title', VIEW_W / 2 - 130, 620, 260, 52, '← BACK', null, { hover: hover(mouse, VIEW_W / 2 - 130, 620, 260, 52), size: 20 });
}

function drawPause(ctx, game, buttons, mouse) {
  ctx.fillStyle = 'rgba(8, 6, 12, 0.7)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  textOutline(ctx, 'PAUSED', VIEW_W / 2, 220, 64, '#fff3e0', '#1c0d12');
  drawButton(ctx, buttons, 'resume', VIEW_W / 2 - 150, 300, 300, 56, 'RESUME', null, { hover: hover(mouse, VIEW_W / 2 - 150, 300, 300, 56), size: 24 });
  drawButton(ctx, buttons, 'quit-title', VIEW_W / 2 - 150, 380, 300, 56, 'QUIT TO TITLE', null, { hover: hover(mouse, VIEW_W / 2 - 150, 380, 300, 56), size: 24 });
  drawButton(ctx, buttons, 'mute-toggle', VIEW_W / 2 - 150, 460, 300, 56, game.muted ? 'UNMUTE (M)' : 'MUTE (M)', null, { hover: hover(mouse, VIEW_W / 2 - 150, 460, 300, 56), size: 24 });
}

function drawEnd(ctx, game, buttons, t, mouse) {
  const fight = game.fight;
  const winner = fight?.matchWinner;
  drawStageBackground(ctx, game.stageId || 'forge', t);
  ctx.fillStyle = 'rgba(8, 6, 12, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (winner) {
    textOutline(ctx, `${winner.def.name} WINS!`, VIEW_W / 2, 200, 72, winner.def.palette.glow, '#1c0d12');
    text(ctx, winner.def.superLine, VIEW_W / 2, 270, 20, '#fff3e0', 'center', 'normal');
    const ghost = { ...createGhostFighter(winner.def), x: VIEW_W / 2, y: 560, facing: 1, state: 'win', stateT: 0, bobPhase: 0, walkPhase: 0, meter: 100, move: null };
    drawFighter(ctx, ghost, t);
  } else {
    textOutline(ctx, 'DRAW!', VIEW_W / 2, 200, 72, '#fff3e0', '#1c0d12');
    text(ctx, 'Nobody takes the Twin Flame crown today.', VIEW_W / 2, 270, 20, '#fff3e0', 'center', 'normal');
  }
  const [a, b] = fight ? fight.fighters : [null, null];
  if (a && b) text(ctx, `${a.def.name} ${a.roundsWon} — ${b.roundsWon} ${b.def.name}`, VIEW_W / 2, 320, 24, '#ffd23e');
  drawButton(ctx, buttons, 'rematch', VIEW_W / 2 - 160, 420, 320, 60, 'REMATCH', 'Same fighters, same stage', { hover: hover(mouse, VIEW_W / 2 - 160, 420, 320, 60), size: 24 });
  drawButton(ctx, buttons, 'change-fighters', VIEW_W / 2 - 160, 500, 320, 56, 'CHANGE FIGHTERS', null, { hover: hover(mouse, VIEW_W / 2 - 160, 500, 320, 56), size: 22 });
  drawButton(ctx, buttons, 'quit-title', VIEW_W / 2 - 160, 574, 320, 52, 'QUIT TO TITLE', null, { hover: hover(mouse, VIEW_W / 2 - 160, 574, 320, 52), size: 20 });
}

function drawTrainingPanel(ctx, fight) {
  const [a] = fight.fighters;
  const rows = frameDataTable(a.id);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 12, 0.78)';
  rr(ctx, 30, 470, 560, 220, 10); ctx.fill();
  ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, `FRAME DATA — ${a.def.name}  (T: infinite HP ${fight.training.infiniteHp ? 'ON' : 'OFF'} · R: reset · Dummy: ${fight.training.dummyAction})`, 50, 492, 14, '#7fd4ff', 'left');
  text(ctx, 'move              startup  active  recovery  dmg  range', 50, 518, 13, '#c9b8a8', 'left', 'normal');
  rows.forEach((r, i) => {
    const hl = a.lastMove && a.lastMove.action === r.action;
    text(ctx, `${r.name.padEnd(16, ' ')}  ${String(r.startup).padStart(2)}        ${String(r.active).padStart(2)}        ${String(r.recovery).padStart(2)}        ${String(r.damage).padStart(3)}   ${String(r.range).padStart(3)}`, 50, 542 + i * 18, 13, hl ? '#ffd23e' : '#fff3e0', 'left', 'normal');
  });
  if (a.lastMove) {
    text(ctx, `Last: ${a.lastMove.name} — advantage on ${a.lastMoveAdvantage <= 0 ? 'hit' : 'block'}: ${a.lastMoveAdvantage > 0 ? '+' : ''}${-a.lastMoveAdvantage}f`, 50, 542 + rows.length * 18 + 6, 13, '#7dff8a', 'left', 'normal');
  }
  ctx.restore();
}

function drawFightHudExtras(ctx, game, fight) {
  if (fight.mode === 'training' && fight.training.showFrameData) drawTrainingPanel(ctx, fight);
  if (fight.mode === 'arcade') {
    text(ctx, `ARCADE — Opponent ${fight.arcadeIndex + 1} of 3`, VIEW_W / 2, 120, 16, '#ffd23e');
  }
  if (game.muted) text(ctx, '🔇 MUTED (M)', VIEW_W - 24, 120, 14, '#c9b8a8', 'right', 'normal');
}

// --- top-level render ---------------------------------------------------------

export function renderGame(ctx, game, t) {
  const buttons = freshButtons();
  const mouse = game.input.mouse;
  // Deterministic shake (a sine of the render clock), so a ?shot= render
  // with the same seed paints the same pixels every time.
  const shakeX = game.fight ? Math.sin(game.t * 0.9) * game.fight.shake : 0;
  const shakeY = game.fight ? Math.cos(game.t * 0.7) * game.fight.shake * 0.6 : 0;

  switch (game.screen) {
    case 'title':
      drawTitle(ctx, game, buttons, t, mouse);
      break;
    case 'mode':
      drawModeSelect(ctx, game, buttons, t, mouse);
      break;
    case 'select':
      drawSelect(ctx, game, buttons, t, mouse);
      break;
    case 'stage':
      drawStageSelect(ctx, game, buttons, t, mouse);
      break;
    case 'howto':
      drawHowto(ctx, game, buttons, t, mouse);
      break;
    case 'fight': {
      const fight = game.fight;
      drawStageBackground(ctx, fight.stageId, t, shakeX, shakeY);
      drawProjectiles(ctx, fight);
      // Draw the far fighter first so the near one overlaps correctly.
      const [a, b] = fight.fighters;
      const first = a.x < b.x ? b : a;
      const second = first === a ? b : a;
      drawFighter(ctx, first, t);
      drawFighter(ctx, second, t);
      drawParticles(ctx, fight);
      drawHud(ctx, fight, t);
      drawBanner(ctx, fight);
      drawFightHudExtras(ctx, game, fight);
      if (game.paused) drawPause(ctx, game, buttons, mouse);
      break;
    }
    case 'end':
      drawEnd(ctx, game, buttons, t, mouse);
      break;
    default:
      drawTitle(ctx, game, buttons, t, mouse);
      break;
  }
  game.buttons = buttons;
  return buttons;
}
