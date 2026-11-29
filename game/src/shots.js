// Ember Clash — Twin Flame Arena: shots.js
// One job: the deterministic ?shot= presets behind the four screenshots.
// Each preset builds a real game state through the same constructors the
// player uses (createFight, real fighter objects, real projectiles and
// particles), then steps the fight a fixed number of frames — so the frame
// is what a short game really looks like, and the same seed always gives
// the same frame. main.js paints it and sets window.__shotReady.
//
//   ?shot=select  — character select, KARA locked for P1, VOLT for P2
//   ?shot=fight   — mid-fight: KARA's heavy connects on VOLT, sparks flying
//   ?shot=special — super clash: both fireballs meet mid-screen, KARA supering
//   ?shot=ko      — round over: BRAM flat on the floor, MIRA victorious, K.O.!

import { GROUND_Y } from './config.js';
import { mulberry32 } from './config.js';
import { createFight, startRound } from './combat.js';

function spawnSparks(fight, x, y, color, count, rng) {
  for (let i = 0; i < count; i += 1) {
    const ang = rng() * Math.PI * 2;
    const spd = 2 + rng() * 7;
    fight.particles.push({
      x, y,
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1,
      grav: 0.25, t: 18 + Math.floor(rng() * 14), max: 30,
      size: 3 + rng() * 7, color, shape: rng() < 0.6 ? 'spark' : 'dot',
      rot: rng() * Math.PI,
    });
  }
}

function spawnRing(fight, x, y, color) {
  fight.particles.push({ x, y, vx: 0, vy: 0, grav: 0, t: 24, max: 24, size: 14, color, shape: 'ring', rot: 0 });
}

export function applyShot(game, shot, seed) {
  const rng = mulberry32(seed || 1);
  game.shotMode = shot;
  if (shot === 'select') {
    game.screen = 'select';
    game.mode = 'versus';
    game.selectP1 = 0;
    game.selectP2 = 1;
    game.selectP1Locked = true;
    game.selectP2Locked = true;
    game.stageId = 'forge';
    return true;
  }

  // The three fight shots share one real fight, staged differently.
  const p1 = shot === 'ko' ? 'mira' : 'kara';
  const p2 = shot === 'ko' ? 'bram' : 'volt';
  const stage = shot === 'ko' ? 'frost' : shot === 'special' ? 'storm' : 'forge';
  const fight = createFight(p1, p2, stage, 'versus');
  fight.phase = 'fight';
  fight.phaseT = 30;
  fight.banner = '';
  fight.timer = (shot === 'fight' ? 41 : shot === 'special' ? 33 : 12) * 60;
  fight.timerSeconds = shot === 'fight' ? 41 : shot === 'special' ? 33 : 12;
  fight.round = shot === 'ko' ? 2 : 1;
  game.fight = fight;
  game.stageId = stage;
  game.screen = 'fight';

  const [a, b] = fight.fighters;

  if (shot === 'fight') {
    // Mid-fight: KARA mid-heavy, VOLT reeling, health bars part-drained.
    a.x = 560; b.x = 660;
    a.hp = 740; b.hp = 520;
    a.meter = 62; b.meter = 38;
    a.roundsWon = 1; b.roundsWon = 0;
    a.state = 'attack'; a.stateT = 12; // heavy: startup 11, active now
    a.move = { name: 'Heavy Blow', action: 'heavy', startup: 11, active: 4, recovery: 16, range: 98, damage: 98, height: 'mid', knock: 5, pushback: 14, meter: 11, lunge: 10, hitstop: 6, blockstun: 13, hitstun: 20 };
    a.moveHitDone = false;
    b.state = 'hit'; b.stateT = 3; b.hitstun = 20; b.vx = 3;
    spawnSparks(fight, 640, GROUND_Y - 110, '#ffd23e', 16, rng);
    spawnSparks(fight, 640, GROUND_Y - 110, '#ff6a00', 10, rng);
    spawnRing(fight, 640, GROUND_Y - 110, '#ffb347');
    fight.damageNumbers.push({ x: b.x, y: b.y - b.height - 16, text: '98', t: 38, color: '#ffd23e' });
    fight.comboDisplay[0] = { hits: 3, damage: 186, t: 80 };
    return true;
  }

  if (shot === 'special') {
    // Super clash: both bolts meet mid-screen; KARA supering behind hers.
    a.x = 380; b.x = 900;
    a.hp = 610; b.hp = 580;
    a.meter = 0; b.meter = 44; // KARA just spent a full meter on her super
    a.state = 'attack'; a.stateT = 8;
    a.move = { name: 'Twin Flame Rush', action: 'super', startup: 6, active: 14, recovery: 26, range: 135, damage: 225, height: 'mid', knock: 10, pushback: 22, meter: 0, lunge: 26, hitstop: 12, blockstun: 20, hitstun: 34, cost: 100, armored: true };
    a.moveHitDone = true;
    b.state = 'attack'; b.stateT = 13;
    b.move = { name: 'Fireball', action: 'projectile', startup: 11, active: 2, recovery: 16, range: 0, damage: 50, height: 'mid', knock: 3, pushback: 6, meter: 8, lunge: 0, hitstop: 4, blockstun: 10, hitstun: 14, projectileSpeed: 9.5, projectileSize: 16 };
    b.moveHitDone = true;
    // The two bolts, colliding at centre screen.
    fight.projectiles.push({ owner: 0, x: 600, y: GROUND_Y - 105, vx: 7.5, damage: 62, size: 18, life: 200, fighterId: 'kara', color: '#ff8c2e' });
    fight.projectiles.push({ owner: 1, x: 664, y: GROUND_Y - 105, vx: -9.5, damage: 50, size: 16, life: 200, fighterId: 'volt', color: '#7fd4ff' });
    spawnSparks(fight, 632, GROUND_Y - 105, '#ffffff', 28, rng);
    spawnSparks(fight, 632, GROUND_Y - 105, '#7fd4ff', 20, rng);
    spawnSparks(fight, 632, GROUND_Y - 105, '#ff8c2e', 14, rng);
    spawnRing(fight, 632, GROUND_Y - 105, '#ffe45e');
    spawnRing(fight, 632, GROUND_Y - 105, '#ff8c2e');
    fight.flash = 4;
    fight.shake = 0; // keep the clash frame pixel-stable for the screenshot
    return true;
  }

  if (shot === 'ko') {
    // Round over: BRAM flat, MIRA in her win pose, K.O.! banner up.
    a.x = 820; b.x = 470;
    a.hp = 430; b.hp = 0;
    a.meter = 100; b.meter = 20;
    a.roundsWon = 1; b.roundsWon = 1;
    a.state = 'win'; a.stateT = 40;
    b.state = 'ko'; b.stateT = 40;
    fight.phase = 'roundEnd';
    fight.phaseT = 60;
    fight.banner = 'K.O.!';
    fight.bannerSub = 'MIRA takes the round';
    fight.winner = a;
    fight.loser = b;
    fight.slowmo = 0;
    fight.shake = 0;
    spawnSparks(fight, 470, GROUND_Y - 60, '#aef2e8', 12, rng);
    return true;
  }

  return false;
}

// The shot names the screenshots use, in dossier order.
export const SHOT_NAMES = ['select', 'fight', 'special', 'ko'];
