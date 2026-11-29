// Ember Clash — Twin Flame Arena: ai.js
// One job: the CPU opponent. Three difficulties share one brain; the
// difficulty only changes how often it thinks, how often it guesses right,
// and how aggressively it presses. The AI reads the same fight state a
// human sees — distance, the foe's state, its own meter — and answers with
// the same intent object a keyboard player produces, so CPU and human
// fights run through identical combat code.
//
// Difficulty table:
//   Easy    — thinks every 24 frames, blocks 15% of the time, rarely combos,
//             walks into fireballs, never uses its super on purpose.
//   Normal  — thinks every 14 frames, blocks 35%, punishes whiffs sometimes,
//             uses projectiles at range and its super when it is free.
//   Hard    — thinks every 8 frames, blocks 55%, punishes whiffs, anti-airs
//             jumps, mixes throws into blocked foes, and cancels into super.

import { THROW_RANGE } from './config.js';
import { getMoves } from './moves.js';

const DIFFICULTY = {
  easy: { thinkEvery: 24, blockChance: 0.15, aggression: 0.35, punishChance: 0.15, superChance: 0.05, throwChance: 0.05, mistakeChance: 0.3 },
  normal: { thinkEvery: 14, blockChance: 0.35, aggression: 0.55, punishChance: 0.4, superChance: 0.3, throwChance: 0.18, mistakeChance: 0.12 },
  hard: { thinkEvery: 8, blockChance: 0.55, aggression: 0.7, punishChance: 0.7, superChance: 0.6, throwChance: 0.35, mistakeChance: 0.04 },
};

export function createAiController(difficultyName) {
  const name = DIFFICULTY[difficultyName] ? difficultyName : 'normal';
  return {
    difficulty: name,
    cfg: DIFFICULTY[name],
    thinkT: 0,
    plan: null, // {action, untilFrame} — the current committed decision
    planT: 0,
    holdBlockUntil: 0,
    frame: 0,
  };
}

// Decide the CPU's intent for this frame. `me` and `foe` are the fighter
// objects from combat.js; `frame` is the global frame counter.
export function aiIntent(controller, me, foe, fight, frame) {
  controller.frame = frame;
  const cfg = controller.cfg;
  const intent = { move: 0, jump: false, jumpHeld: false, block: false, crouchBlock: false, dash: 0, attack: null };
  if (!me || me.state === 'ko' || me.state === 'win') return intent;
  if (fight.phase !== 'fight') return intent;
  if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'attack') return intent;

  // Keep holding a block the brain committed to a moment ago.
  if (frame < controller.holdBlockUntil) {
    intent.block = true;
    intent.crouchBlock = foe.move && foe.move.height === 'low';
    return intent;
  }

  // Only re-think every N frames; between thoughts, keep the last plan.
  controller.thinkT -= 1;
  if (controller.thinkT > 0 && controller.plan) {
    return runPlan(controller, intent, me, foe, frame);
  }
  controller.thinkT = cfg.thinkEvery;
  controller.plan = null;

  const dist = Math.abs(foe.x - me.x);
  const foeAttacking = foe.state === 'attack' && foe.move;
  const foeInStartup = foeAttacking && foe.stateT < foe.move.startup;
  const foeRecovering = foeAttacking && foe.stateT >= foe.move.startup + foe.move.active;
  const foeJumping = foe.state === 'jump' || foe.state === 'jumpAttack';
  const foeBlocking = foe.blocking;
  const moves = getMoves(me.id);
  const r = Math.random();

  // Mistakes: the Easy CPU sometimes just walks forward into danger, and
  // every CPU occasionally picks a bad option, so it reads as a player.
  if (r < cfg.mistakeChance) {
    intent.move = foe.x > me.x ? 1 : -1;
    return intent;
  }

  // 1. Punish: the foe whiffed a big move right in front of us.
  if (foeRecovering && dist < moves.heavy.range + 30 && r < cfg.punishChance) {
    intent.attack = dist < moves.jab.range ? 'jab' : 'heavy';
    return intent;
  }

  // 2. Anti-air: the foe is jumping in — meet them with an uppercut.
  if (foeJumping && dist < 190 && r < 0.45 + cfg.punishChance * 0.4) {
    intent.attack = 'uppercut';
    return intent;
  }

  // 3. Block a telegraphed attack, more often on higher difficulties.
  if (foeInStartup && dist < 260 && r < cfg.blockChance) {
    controller.holdBlockUntil = frame + 10 + Math.floor(Math.random() * 10);
    intent.block = true;
    intent.crouchBlock = foe.move && foe.move.height === 'low';
    return intent;
  }

  // 4. Throw a foe who keeps blocking.
  if (foeBlocking && dist <= THROW_RANGE + 10 && r < cfg.throwChance) {
    intent.attack = 'throw';
    return intent;
  }

  // 5. Super: a full meter and a foe in range is a free round-ender.
  if (me.meter >= 100 && dist < moves.super.range + 40 && r < cfg.superChance) {
    intent.attack = 'super';
    return intent;
  }

  // 6. Zoning: at long range, throw a bolt; jump over an incoming one.
  const incoming = fight.projectiles.find((p) => p.owner !== me.side && Math.abs(p.x - me.x) < 260 && ((p.vx > 0) === (me.x > p.x)));
  if (incoming && r < cfg.blockChance + 0.2) {
    if (r < 0.5) intent.jump = true;
    else { intent.block = true; }
    return intent;
  }
  if (dist > 380 && r < cfg.aggression * 0.6) {
    intent.attack = 'projectile';
    return intent;
  }

  // 7. Close the gap, then fight at the range our best button likes.
  const preferRange = moves.heavy.range;
  if (dist > preferRange + 24) {
    intent.move = foe.x > me.x ? 1 : -1;
    // Dash in sometimes on Hard, so the approach is not a slow walk.
    if (dist > 420 && r < cfg.aggression * 0.4) intent.dash = foe.x > me.x ? 1 : -1;
    // Jump in over a fireball or a sweep-happy foe.
    if (foeAttacking && foe.move && foe.move.height === 'low' && r < 0.4) intent.jump = true;
    return intent;
  }
  if (dist < 46) {
    intent.move = foe.x > me.x ? -1 : 1;
    return intent;
  }

  // 8. In range: pick a button. Jab to start pressure, heavy to punish,
  // sweep to catch a stand-blocker, uppercut if they like to jump.
  const roll = Math.random();
  if (roll < cfg.aggression * 0.45) intent.attack = 'jab';
  else if (roll < cfg.aggression * 0.7) intent.attack = 'heavy';
  else if (roll < cfg.aggression * 0.85) intent.attack = 'sweep';
  else if (roll < cfg.aggression * 0.95) intent.attack = 'uppercut';
  else intent.block = true;
  return intent;
}

function runPlan(controller, intent, me, foe, frame) {
  const plan = controller.plan;
  if (!plan) return intent;
  if (plan.action === 'approach') intent.move = foe.x > me.x ? 1 : -1;
  else if (plan.action === 'retreat') intent.move = foe.x > me.x ? -1 : 1;
  else if (plan.action === 'block') intent.block = true;
  return intent;
}

// Training dummy: the mode's practice partner. 'stand' does nothing,
// 'block' holds block, 'jump' hops in place, 'walk' paces back and forth.
export function dummyIntent(action, me, foe, frame) {
  const intent = { move: 0, jump: false, jumpHeld: false, block: false, crouchBlock: false, dash: 0, attack: null };
  if (action === 'block') {
    intent.block = true;
    intent.crouchBlock = (frame >> 6) % 2 === 0;
  } else if (action === 'jump') {
    intent.jump = frame % 90 === 0;
  } else if (action === 'walk') {
    intent.move = ((frame >> 7) % 2 === 0 ? 1 : -1) * (foe.x > me.x ? 1 : -1);
  } else if (action === 'crouch') {
    intent.block = true;
    intent.crouchBlock = true;
  }
  return intent;
}

// The arcade ladder: three opponents in sequence, each harder than the
// last, with a short intro line for each.
export const ARCADE_LADDER = [
  { fighter: 'volt', difficulty: 'easy', line: 'VOLT cracks her knuckles. "First round is free. The second one costs."', stage: 'storm' },
  { fighter: 'kara', difficulty: 'normal', line: 'KARA rolls her shoulders. "The forge taught me patience. It did not teach me mercy."', stage: 'forge' },
  { fighter: 'bram', difficulty: 'hard', line: 'BRAM opens one stone eye. "You climbed this far. Climb no further."', stage: 'frost' },
];

export function arcadeOpponent(index) {
  return ARCADE_LADDER[Math.min(index, ARCADE_LADDER.length - 1)];
}
