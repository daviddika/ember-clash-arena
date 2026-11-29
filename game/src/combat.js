// Ember Clash — Twin Flame Arena: combat.js
// One job: the fight itself. Fighter state machines, hit detection,
// hitstop, blockstun and hitstun, combos and the super meter, throws,
// projectiles and their clashes, rounds, the 60-second timer, KO slow
// motion and the match result. It knows nothing about drawing or sound:
// it writes events (hits, blocks, KOs) into game.events, and main.js
// turns those into sparks, shake and SFX.
//
// A fighter's state is one of:
//   idle | walk | jump | crouch | block | dash | attack | hit | blockstun
//   ko | win | throwAnim
// `stateT` counts frames inside the current state. Attacks read their
// frame data from moves.js; the active window is
//   startup <= stateT < startup + active.

import {
  ARENA_LEFT, ARENA_RIGHT, GROUND_Y, MAX_HP, MAX_METER, GRAVITY,
  JUMP_VELOCITY, HITSTOP_LIGHT, HITSTOP_HEAVY, HITSTOP_SUPER,
  COMBO_WINDOW, DASH_SPEED, DASH_FRAMES, THROW_RANGE, THROW_DAMAGE,
  CHIP_DAMAGE, ROUND_TIME, ROUNDS_TO_WIN,
} from './config.js';
import { fighterById } from './fighters.js';
import { getMoves } from './moves.js';
import { consumeBuffer } from './input.js';

export const ARMOR_FRAMES = 6;

export function createFighter(fighterId, side, x) {
  const def = fighterById(fighterId);
  return {
    id: fighterId,
    def,
    side, // 0 = left player, 1 = right player
    x, y: GROUND_Y, vx: 0, vy: 0,
    facing: side === 0 ? 1 : -1,
    width: def.width, height: def.height,
    hp: MAX_HP, meter: 0,
    state: 'idle', stateT: 0,
    move: null, moveHitDone: false, moveId: 0,
    combo: 0, comboTimer: 0, comboDamage: 0,
    roundsWon: 0,
    blocking: false, crouchBlocking: false,
    onGround: true,
    hitstun: 0, blockstun: 0,
    armor: 0,
    lastHitBy: null,
    // AI writes here; human input overwrites it every frame.
    ai: null,
    // Per-fighter cosmetic timers (idle bob phase, walk cycle).
    bobPhase: Math.random() * 6.28,
    walkPhase: 0,
    // Training-mode display: the last move this fighter used, with its
    // frame data, so the frame-data panel can show it.
    lastMove: null,
    lastMoveAdvantage: 0,
  };
}

export function createFight(p1Id, p2Id, stageId, mode) {
  return {
    mode,
    stageId,
    fighters: [createFighter(p1Id, 0, 420), createFighter(p2Id, 1, 860)],
    projectiles: [],
    particles: [],
    damageNumbers: [],
    timer: ROUND_TIME * 60,
    timerSeconds: ROUND_TIME,
    round: 1,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseT: 0,
    banner: 'ROUND 1',
    bannerSub: 'FIGHT!',
    hitstop: 0,
    slowmo: 0,
    shake: 0,
    flash: 0,
    winner: null,
    matchWinner: null,
    loser: null,
    koSlowmoT: 0,
    events: [],
    // Combo display per side: {hits, damage, t}
    comboDisplay: [null, null],
    // Training toggles (only used in training mode).
    training: { infiniteHp: false, dummyAction: 'stand', showFrameData: true },
    // Arcade ladder progress.
    arcadeIndex: 0,
    arcadeWins: 0,
  };
}

export function resetPositions(fight) {
  const [a, b] = fight.fighters;
  a.x = 420; b.x = 860;
  for (const f of fight.fighters) {
    f.y = GROUND_Y; f.vx = 0; f.vy = 0;
    f.state = 'idle'; f.stateT = 0; f.move = null;
    f.hitstun = 0; f.blockstun = 0; f.onGround = true;
  }
  fight.projectiles.length = 0;
}

export function startRound(fight) {
  fight.phase = 'intro';
  fight.phaseT = 0;
  fight.banner = `ROUND ${fight.round}`;
  fight.bannerSub = 'FIGHT!';
  fight.timer = ROUND_TIME * 60;
  fight.timerSeconds = ROUND_TIME;
  fight.winner = null;
  fight.loser = null;
  fight.hitstop = 0;
  fight.slowmo = 0;
  resetPositions(fight);
  for (const f of fight.fighters) {
    f.hp = MAX_HP;
    f.combo = 0; f.comboTimer = 0;
  }
}

// --- helpers ---------------------------------------------------------------

function hurtbox(f) {
  // The body box an attack must overlap. Crouching fighters are shorter.
  const h = f.state === 'crouch' || f.state === 'block' && f.crouchBlocking ? f.height * 0.72 : f.height;
  const w = f.width * 0.9;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

function attackBox(f, move) {
  // The striking limb / weapon box, in front of the attacker, only during
  // the move's active frames.
  const reach = move.range;
  const yTop = f.y - f.height * 0.82;
  const yBot = f.y - f.height * 0.25;
  if (move.height === 'low') {
    return { x: f.facing === 1 ? f.x : f.x - reach, y: f.y - 46, w: reach, h: 40 };
  }
  if (move.height === 'high') {
    return { x: f.facing === 1 ? f.x : f.x - reach, y: f.y - f.height - 18, w: reach * 0.8, h: 70 };
  }
  return { x: f.facing === 1 ? f.x : f.x - reach, y: yTop, w: reach, h: yBot - yTop };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function facingOf(a, b) {
  return b.x >= a.x ? 1 : -1;
}

function isBlocking(f, attacker) {
  if (!f.blocking || f.state === 'hit' || f.state === 'blockstun' || f.state === 'ko') return false;
  // You must face the attacker to block them.
  return f.facing === facingOf(f, attacker);
}

function pushEvent(fight, type, data) {
  fight.events.push({ type, ...data });
}

// --- damage ----------------------------------------------------------------

function applyHit(fight, attacker, defender, move, opts = {}) {
  const def = defender.def;
  const damage = Math.round(move.damage * attacker.def.damageMult);
  const blocked = opts.blocked === true;
  const isThrow = move.height === 'throw';
  let dealt = damage;
  if (blocked) dealt = Math.max(1, Math.round(damage * CHIP_DAMAGE));
  if (fight.training.infiniteHp && fight.mode === 'training') dealt = 0;
  defender.hp = Math.max(0, defender.hp - dealt);

  // Meter: the attacker gains on hit, a little on block; the defender
  // gains a little for taking a hit, so comebacks stay possible.
  attacker.meter = Math.min(MAX_METER, attacker.meter + move.meter * attacker.def.meterGain);
  if (blocked) {
    attacker.meter = Math.min(MAX_METER, attacker.meter + 3);
    defender.meter = Math.min(MAX_METER, defender.meter + 4);
  } else {
    defender.meter = Math.min(MAX_METER, defender.meter + move.meter * 0.35);
  }

  // Combo counting: hits within COMBO_WINDOW frames of the last one chain.
  if (!blocked && !isThrow) {
    if (attacker.comboTimer > 0) attacker.combo += 1;
    else attacker.combo = 1;
    attacker.comboTimer = COMBO_WINDOW;
    attacker.comboDamage += dealt;
    fight.comboDisplay[attacker.side] = { hits: attacker.combo, damage: attacker.comboDamage, t: 90 };
  } else if (isThrow) {
    attacker.combo = 1; attacker.comboTimer = COMBO_WINDOW; attacker.comboDamage = dealt;
    fight.comboDisplay[attacker.side] = { hits: 1, damage: dealt, t: 90 };
  }

  const cx = defender.x + (defender.facing * -defender.width) / 2;
  const cy = defender.y - defender.height * 0.62;
  const sparkX = attacker.facing === 1 ? defender.x - defender.width / 2 : defender.x + defender.width / 2;
  if (blocked) {
    defender.state = 'blockstun';
    defender.stateT = 0;
    defender.blockstun = move.blockstun;
    defender.vx = attacker.facing * 2.2;
    fight.hitstop = Math.max(fight.hitstop, 2);
    pushEvent(fight, 'block', { x: sparkX, y: cy, attacker: attacker.side, defender: defender.side, damage: dealt });
  } else {
    defender.state = 'hit';
    defender.stateT = 0;
    defender.hitstun = move.hitstun;
    defender.vx = attacker.facing * move.knock;
    defender.lastHitBy = attacker.side;
    fight.hitstop = Math.max(fight.hitstop, move.hitstop || HITSTOP_LIGHT);
    fight.shake = Math.max(fight.shake, move.damage >= 100 ? 9 : 5);
    pushEvent(fight, 'hit', {
      x: sparkX, y: cy, attacker: attacker.side, defender: defender.side,
      damage: dealt, heavy: move.damage >= 100, move: move.name,
    });
    fight.damageNumbers.push({ x: defender.x, y: defender.y - defender.height - 14, text: String(dealt), t: 40, color: move.damage >= 100 ? '#ffd23e' : '#ffffff' });
  }
  attacker.lastMoveAdvantage = blocked
    ? move.recovery - move.blockstun
    : move.recovery - move.hitstun;
  if (defender.hp <= 0) endRoundByKo(fight, attacker, defender, move);
}

function endRoundByKo(fight, winner, loser, move) {
  loser.state = 'ko';
  loser.stateT = 0;
  loser.hp = 0;
  winner.state = 'win';
  winner.stateT = 0;
  fight.winner = winner;
  fight.loser = loser;
  fight.phase = 'roundEnd';
  fight.phaseT = 0;
  fight.banner = 'K.O.!';
  fight.bannerSub = `${winner.def.name} takes the round`;
  fight.slowmo = 70;
  fight.koSlowmoT = 70;
  fight.shake = 14;
  fight.flash = 10;
  pushEvent(fight, 'ko', { x: loser.x, y: loser.y - loser.height / 2, winner: winner.side });
}

// --- attacks ---------------------------------------------------------------

function tryStartAttack(fight, f, foe, action) {
  if (f.state === 'ko' || f.state === 'win') return false;
  if (f.state === 'attack' || f.state === 'hit' || f.state === 'blockstun') return false;
  if (f.state === 'throwAnim') return false;
  const moves = getMoves(f.id);
  const move = moves[action];
  if (!move) return false;
  if (action === 'super' && f.meter < (move.cost || 100)) {
    pushEvent(fight, 'noMeter', { x: f.x, y: f.y - f.height - 20, side: f.side });
    return false;
  }
  if (action === 'projectile' && !f.onGround) return false;
  if (action === 'super') f.meter -= move.cost || 100;
  if (action === 'throw') {
    const dist = Math.abs(foe.x - f.x);
    if (dist > THROW_RANGE || !foe.onGround) return false;
  }
  f.move = move;
  f.moveId += 1;
  f.moveHitDone = false;
  f.lastMove = move;
  f.state = 'attack';
  f.stateT = 0;
  f.vx = 0;
  if (action === 'super') {
    f.armor = ARMOR_FRAMES + move.active;
    fight.flash = 6;
    pushEvent(fight, 'super', { x: f.x, y: f.y - f.height / 2, side: f.side, name: move.name });
  }
  return true;
}

function spawnProjectile(fight, f) {
  const move = f.move;
  const size = move.projectileSize || 16;
  fight.projectiles.push({
    owner: f.side,
    x: f.x + f.facing * (f.width / 2 + 14),
    y: f.y - f.height * 0.62,
    vx: f.facing * (move.projectileSpeed || 7.5),
    damage: Math.round(move.damage * f.def.damageMult),
    size,
    life: 240,
    fighterId: f.id,
    color: f.def.palette.glow,
  });
  pushEvent(fight, 'projectile', { x: f.x + f.facing * 60, y: f.y - f.height * 0.6, side: f.side });
}

function resolveAttackHit(fight, f, foe) {
  const move = f.move;
  if (!move || f.moveHitDone) return;
  if (move.action === 'projectile') {
    // The bolt leaves on the first active frame.
    if (f.stateT >= move.startup) {
      spawnProjectile(fight, f);
      f.moveHitDone = true;
    }
    return;
  }
  if (move.action === 'throw') {
    const dist = Math.abs(foe.x - f.x);
    if (dist <= THROW_RANGE + 14 && foe.onGround && foe.state !== 'ko') {
      f.moveHitDone = true;
      // A throw cannot be blocked; a jumping foe escapes it.
      applyHit(fight, f, foe, move, { blocked: false });
      foe.y = GROUND_Y;
      pushEvent(fight, 'throw', { x: foe.x, y: foe.y - foe.height / 2, side: f.side });
    }
    return;
  }
  const box = attackBox(f, move);
  const hurt = hurtbox(foe);
  if (!boxesOverlap(box, hurt)) return;
  f.moveHitDone = true;
  // Bram's armour: the first hit while armoured is soaked into a stumble
  // instead of a full hitstun (once per armour window).
  if (foe.armor > 0 && move.action !== 'super') {
    foe.armor = 0;
    foe.hp = Math.max(0, foe.hp - Math.round(move.damage * 0.25));
    pushEvent(fight, 'armor', { x: foe.x, y: foe.y - foe.height * 0.6, side: foe.side });
    return;
  }
  const blocked = isBlocking(foe, f) && move.height !== 'throw';
  let actuallyBlocked = false;
  if (blocked) {
    if (move.height === 'low' && !foe.crouchBlocking) actuallyBlocked = false;
    else if (move.height === 'overhead' && foe.crouchBlocking) actuallyBlocked = false;
    else actuallyBlocked = true;
  }
  applyHit(fight, f, foe, move, { blocked: actuallyBlocked });
}

// --- per-fighter step ------------------------------------------------------

function stepFighter(fight, f, foe, intent, input) {
  f.stateT += 1;
  if (f.comboTimer > 0) f.comboTimer -= 1;
  else if (f.combo > 0) { f.combo = 0; f.comboDamage = 0; }
  if (f.armor > 0) f.armor -= 1;

  // Face the foe whenever free to act.
  if (['idle', 'walk', 'crouch', 'block', 'dash'].includes(f.state)) {
    f.facing = facingOf(f, foe);
  }

  // Hitstop freezes both fighters; the timer is handled in stepFight.
  switch (f.state) {
    case 'idle':
    case 'walk':
    case 'crouch':
    case 'block': {
      f.blocking = !!intent.block && f.onGround;
      f.crouchBlocking = !!intent.crouchBlock && f.onGround;
      if (intent.jump && f.onGround) {
        f.state = 'jump';
        f.stateT = 0;
        f.vy = JUMP_VELOCITY * (f.def.jumpVelocity / -15.5);
        f.onGround = false;
        pushEvent(fight, 'jump', { x: f.x, y: f.y, side: f.side });
        break;
      }
      if (intent.dash && f.onGround) {
        f.state = 'dash';
        f.stateT = 0;
        f.vx = intent.dash * DASH_SPEED;
        break;
      }
      if (intent.attack) {
        const action = intent.attack;
        // A jump attack needs air; a grounded jumpAttack press becomes a jab.
        if (tryStartAttack(fight, f, foe, action)) {
          if (input) consumeBuffer(input, f.side);
          break;
        }
        // A super with no meter is spent, not retried for 8 frames.
        if (action === 'super' && f.meter < 100 && input) consumeBuffer(input, f.side);
      }
      if (intent.block && f.onGround) {
        f.state = 'block';
        f.stateT = 0;
        f.vx = 0;
        break;
      }
      if (intent.move !== 0 && f.onGround) {
        f.state = 'walk';
        f.stateT = 0;
        f.vx = intent.move * f.def.walkSpeed;
        f.walkPhase += 0.25;
      } else {
        f.state = 'idle';
        f.vx = 0;
      }
      break;
    }
    case 'dash': {
      if (f.stateT >= DASH_FRAMES || !f.onGround) {
        f.state = 'idle'; f.stateT = 0; f.vx = 0;
      }
      break;
    }
    case 'jump': {
      // Air attack: the buffered attack becomes a jump attack in the air.
      if (intent.attack && !f.move) {
        const moves = getMoves(f.id);
        f.move = moves.jumpAttack;
        f.moveId += 1;
        f.moveHitDone = false;
        f.lastMove = moves.jumpAttack;
        f.state = 'jumpAttack';
        f.stateT = 0;
        if (input) consumeBuffer(input, f.side);
        break;
      }
      if (intent.move !== 0) f.vx = intent.move * f.def.walkSpeed * 0.8;
      break;
    }
    case 'jumpAttack': {
      const m = f.move;
      if (m) resolveAttackHit(fight, f, foe);
      if (f.onGround) {
        f.state = 'idle'; f.stateT = 0; f.move = null;
      }
      break;
    }
    case 'attack': {
      const m = f.move;
      if (!m) { f.state = 'idle'; f.stateT = 0; break; }
      // Lunge forward during startup so attacks close distance.
      if (f.stateT <= m.startup) f.vx = f.facing * (m.lunge / Math.max(1, m.startup));
      else f.vx = 0;
      const inActive = f.stateT >= m.startup && f.stateT < m.startup + m.active;
      if (inActive) resolveAttackHit(fight, f, foe);
      if (f.stateT >= m.startup + m.active + m.recovery) {
        f.state = 'idle'; f.stateT = 0; f.move = null; f.vx = 0;
      }
      break;
    }
    case 'hit': {
      if (f.stateT >= f.hitstun) {
        f.state = 'idle'; f.stateT = 0; f.vx = 0;
      }
      break;
    }
    case 'blockstun': {
      if (f.stateT >= f.blockstun) {
        f.state = 'idle'; f.stateT = 0; f.vx = 0;
      }
      break;
    }
    case 'ko':
    case 'win':
      f.vx = 0;
      break;
    default:
      f.state = 'idle';
      f.stateT = 0;
      break;
  }

  // Gravity and ground.
  if (!f.onGround || f.vy !== 0) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y;
      f.vy = 0;
      f.onGround = true;
      if (f.state === 'jump' || f.state === 'jumpAttack') {
        f.state = 'idle'; f.stateT = 0; f.move = null;
      }
    }
  }

  // Integrate horizontal velocity, clamp to the arena, and keep the two
  // fighters from passing through each other.
  f.x += f.vx;
  if (f.state === 'hit' || f.state === 'blockstun') f.vx *= 0.82;
  f.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, f.x));
  const minGap = (f.width + foe.width) / 2 - 6;
  if (Math.abs(f.x - foe.x) < minGap && f.onGround && foe.onGround && foe.state !== 'ko') {
    const push = (minGap - Math.abs(f.x - foe.x)) / 2;
    const dir = f.x < foe.x ? -1 : 1;
    f.x += dir * push;
    foe.x -= dir * push;
  }
}

// --- projectiles -----------------------------------------------------------

function stepProjectiles(fight) {
  const [a, b] = fight.fighters;
  for (const p of fight.projectiles) {
    p.x += p.vx;
    p.life -= 1;
  }
  // Projectile clashes: two opposing bolts meeting cancel each other in
  // a burst of sparks — the zoning mind-game in one rule.
  for (let i = 0; i < fight.projectiles.length; i += 1) {
    for (let j = i + 1; j < fight.projectiles.length; j += 1) {
      const p = fight.projectiles[i];
      const q = fight.projectiles[j];
      if (p.owner !== q.owner && Math.abs(p.x - q.x) < p.size + q.size) {
        pushEvent(fight, 'clash', { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
        p.life = 0; q.life = 0;
      }
    }
  }
  for (const p of fight.projectiles) {
    if (p.life <= 0) continue;
    const foe = fight.fighters[1 - p.owner];
    const owner = fight.fighters[p.owner];
    if (Math.abs(p.x - foe.x) < foe.width / 2 + p.size && p.y > foe.y - foe.height && p.y < foe.y + 10) {
      const blocked = isBlocking(foe, owner);
      const move = getMoves(owner.id).projectile;
      p.life = 0;
      if (foe.state === 'ko') continue;
      applyHit(fight, owner, foe, move, { blocked });
    }
  }
  fight.projectiles = fight.projectiles.filter((p) => p.life > 0 && p.x > -80 && p.x < 1360);
}

// --- particles / damage numbers --------------------------------------------

function stepCosmetics(fight) {
  for (const pt of fight.particles) {
    pt.x += pt.vx; pt.y += pt.vy; pt.vy += pt.grav || 0; pt.t -= 1;
  }
  fight.particles = fight.particles.filter((pt) => pt.t > 0);
  for (const d of fight.damageNumbers) { d.y -= 0.8; d.t -= 1; }
  fight.damageNumbers = fight.damageNumbers.filter((d) => d.t > 0);
  for (let i = 0; i < 2; i += 1) {
    const c = fight.comboDisplay[i];
    if (c) { c.t -= 1; if (c.t <= 0) fight.comboDisplay[i] = null; }
  }
  if (fight.shake > 0) fight.shake *= 0.86;
  if (fight.flash > 0) fight.flash -= 1;
}

// --- the round / match flow -----------------------------------------------

function endRoundByTime(fight) {
  const [a, b] = fight.fighters;
  let winner = null;
  let loser = null;
  if (a.hp > b.hp) { winner = a; loser = b; }
  else if (b.hp > a.hp) { winner = b; loser = a; }
  fight.phase = 'roundEnd';
  fight.phaseT = 0;
  if (!winner) {
    fight.banner = 'DRAW';
    fight.bannerSub = 'Nobody takes the round';
    fight.winner = null;
    return;
  }
  winner.state = 'win'; winner.stateT = 0;
  loser.state = 'idle'; loser.stateT = 0;
  fight.winner = winner;
  fight.loser = loser;
  fight.banner = 'TIME UP';
  fight.bannerSub = `${winner.def.name} takes the round`;
  pushEvent(fight, 'timeup', { winner: winner.side });
}

function finishRound(fight) {
  const winner = fight.winner;
  if (winner) winner.roundsWon += 1;
  if (winner && winner.roundsWon >= ROUNDS_TO_WIN) {
    fight.phase = 'matchEnd';
    fight.phaseT = 0;
    fight.matchWinner = winner;
    fight.banner = `${winner.def.name} WINS!`;
    fight.bannerSub = 'Twin Flame Champion';
    pushEvent(fight, 'matchEnd', { winner: winner.side });
    return;
  }
  if (fight.round >= 3) {
    // Three rounds played and nobody has two: most rounds wins.
    const [a, b] = fight.fighters;
    const mw = a.roundsWon > b.roundsWon ? a : b.roundsWon > a.roundsWon ? b : null;
    fight.phase = 'matchEnd';
    fight.phaseT = 0;
    fight.matchWinner = mw;
    fight.banner = mw ? `${mw.def.name} WINS!` : 'DRAW!';
    fight.bannerSub = 'Twin Flame Champion';
    return;
  }
  fight.round += 1;
  startRound(fight);
}

// --- the top-level step -----------------------------------------------------

export function stepFight(fight, intentA, intentB, input) {
  fight.events.length = 0;
  if (fight.phase === 'intro') {
    fight.phaseT += 1;
    if (fight.phaseT === 1) pushEvent(fight, 'announce', { text: fight.banner });
    if (fight.phaseT > 100) {
      fight.phase = 'fight';
      fight.phaseT = 0;
      fight.banner = '';
      pushEvent(fight, 'fight', {});
    }
    stepCosmetics(fight);
    return;
  }
  if (fight.phase === 'roundEnd') {
    fight.phaseT += 1;
    if (fight.slowmo > 0) {
      fight.slowmo -= 1;
      // Slow motion: only step cosmetics every other frame.
      if (fight.phaseT % 2 === 0) stepCosmetics(fight);
      return;
    }
    stepCosmetics(fight);
    if (fight.phaseT > 130) finishRound(fight);
    return;
  }
  if (fight.phase === 'matchEnd') {
    fight.phaseT += 1;
    stepCosmetics(fight);
    return;
  }

  // Hitstop: freeze the fighters, keep sparks alive.
  if (fight.hitstop > 0) {
    fight.hitstop -= 1;
    stepCosmetics(fight);
    return;
  }

  // Timer.
  fight.timer -= 1;
  fight.timerSeconds = Math.max(0, Math.ceil(fight.timer / 60));
  if (fight.timer <= 0) {
    endRoundByTime(fight);
    return;
  }

  const [a, b] = fight.fighters;
  stepFighter(fight, a, b, intentA, input);
  stepFighter(fight, b, a, intentB, input);
  stepProjectiles(fight);
  stepCosmetics(fight);
}

// Drain the frame's events (main.js reads them for sparks / shake / SFX).
export function drainEvents(fight) {
  const evs = fight.events.slice();
  fight.events.length = 0;
  return evs;
}
