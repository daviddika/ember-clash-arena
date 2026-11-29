// Ember Clash — Twin Flame Arena: moves.js
// One job: move data. Every attack in the game is a row in a table —
// name, input action, startup / active / recovery frames, reach in pixels,
// damage (out of 1000 HP), height (mid / low / overhead), knockback,
// meter gained on hit, and how far the attacker lunges. combat.js only
// reads these rows; it never invents frame data. Balance notes live here
// so a tuning pass edits numbers, not code.
//
// Frame-data vocabulary (shown on the Training screen):
//   startup — frames before the hitbox appears (you can still be hit)
//   active  — frames the hitbox is live
//   recovery — frames after the hitbox ends before you can act again
//   advantage on hit / on block is computed live in combat.js.
//
// Heights: mid (blocked standing or crouching), low (must block crouching —
// sweep), overhead (must block standing — uppercut on a crouching foe is
// not overhead; the overhead here is the jumping attack), throw (unblockable,
// beats block, loses to a jump or a jab).

export const MOVE_ACTIONS = ['jab', 'heavy', 'sweep', 'uppercut', 'projectile', 'super', 'throw', 'jumpAttack'];

// Base frame data shared by the roster; each fighter overrides the rows
// that make them distinct. Damage is pre-multiplier; combat.js applies
// the fighter's damageMult.
const BASE_MOVES = {
  jab: {
    name: 'Ember Jab', action: 'jab', startup: 5, active: 3, recovery: 7,
    range: 78, damage: 45, height: 'mid', knock: 2.5, pushback: 6,
    meter: 7, lunge: 6, hitstop: 4, blockstun: 8, hitstun: 12,
    desc: 'Fast close poke. Your fastest button; starts combos.',
  },
  heavy: {
    name: 'Heavy Blow', action: 'heavy', startup: 11, active: 4, recovery: 16,
    range: 96, damage: 95, height: 'mid', knock: 5, pushback: 14,
    meter: 11, lunge: 10, hitstop: 6, blockstun: 13, hitstun: 20,
    desc: 'A committed swing. Big damage, big recovery — whiff it and pay.',
  },
  sweep: {
    name: 'Low Sweep', action: 'sweep', startup: 9, active: 4, recovery: 18,
    range: 104, damage: 70, height: 'low', knock: 3, pushback: 8,
    meter: 9, lunge: 8, hitstop: 5, blockstun: 11, hitstun: 18,
    desc: 'Low kick. Beats a standing block; loses to a crouch block or a jump.',
  },
  uppercut: {
    name: 'Rising Upper', action: 'uppercut', startup: 7, active: 5, recovery: 22,
    range: 72, damage: 110, height: 'high', knock: 7, pushback: 10,
    meter: 13, lunge: 2, hitstop: 7, blockstun: 14, hitstun: 24,
    desc: 'Anti-air uppercut. Invulnerable on the way up; punishable on the way down.',
  },
  projectile: {
    name: 'Fireball', action: 'projectile', startup: 14, active: 2, recovery: 20,
    range: 0, damage: 60, height: 'mid', knock: 3, pushback: 6,
    meter: 8, lunge: 0, hitstop: 4, blockstun: 10, hitstun: 14,
    desc: 'A travelling bolt. Controls space; two bolts clash and cancel.',
    projectileSpeed: 7.5, projectileSize: 16,
  },
  super: {
    name: 'Super', action: 'super', startup: 6, active: 14, recovery: 26,
    range: 130, damage: 220, height: 'mid', knock: 10, pushback: 22,
    meter: 0, lunge: 26, hitstop: 12, blockstun: 20, hitstun: 34,
    desc: 'Costs a full meter. Armoured, fast, and it ends rounds.',
    cost: 100, armored: true,
  },
  throw: {
    name: 'Ember Toss', action: 'throw', startup: 4, active: 3, recovery: 18,
    range: 78, damage: 90, height: 'throw', knock: 8, pushback: 30,
    meter: 6, lunge: 10, hitstop: 6, blockstun: 0, hitstun: 26,
    desc: 'Unblockable grab. Beats a blocking foe; loses to a jump or a jab.',
  },
  jumpAttack: {
    name: 'Air Strike', action: 'jumpAttack', startup: 4, active: 6, recovery: 8,
    range: 84, damage: 70, height: 'overhead', knock: 4, pushback: 8,
    meter: 8, lunge: 0, hitstop: 5, blockstun: 10, hitstun: 16,
    desc: 'Jumping attack. An overhead — a crouch block cannot stop it.',
  },
};

// Per-fighter overrides: the match-ups you can learn. Volt is fast and
// short-ranged; Bram is slow, long-reaching and heavy; Mira reaches
// furthest and her projectile is the fastest; Kara is the all-rounder.
const FIGHTER_OVERRIDES = {
  kara: {
    jab: { range: 80, damage: 48 },
    heavy: { range: 98, damage: 98 },
    sweep: { range: 106, damage: 72 },
    uppercut: { range: 74, damage: 112 },
    projectile: { projectileSpeed: 7.5, damage: 62 },
    super: { name: 'Twin Flame Rush', damage: 225, range: 135 },
    throw: { name: 'Forge Toss', damage: 92 },
  },
  volt: {
    jab: { startup: 4, recovery: 5, range: 70, damage: 38 },
    heavy: { startup: 9, recovery: 13, range: 86, damage: 78 },
    sweep: { startup: 8, recovery: 15, range: 96, damage: 58 },
    uppercut: { startup: 6, recovery: 19, range: 66, damage: 92 },
    projectile: { startup: 11, recovery: 16, projectileSpeed: 9.5, damage: 50 },
    super: { name: 'Storm Surge', startup: 5, damage: 195, range: 150, lunge: 34 },
    throw: { name: 'Static Slam', damage: 80 },
    jumpAttack: { startup: 3, damage: 60 },
  },
  bram: {
    jab: { startup: 7, recovery: 10, range: 92, damage: 62 },
    heavy: { startup: 15, recovery: 22, range: 116, damage: 140 },
    sweep: { startup: 12, recovery: 22, range: 122, damage: 95 },
    uppercut: { startup: 9, recovery: 26, range: 86, damage: 150 },
    projectile: { startup: 18, recovery: 26, projectileSpeed: 5.5, projectileSize: 22, damage: 85 },
    super: { name: 'Avalanche Slam', startup: 8, damage: 280, range: 120, lunge: 18 },
    throw: { name: 'Boulder Toss', damage: 120, range: 88 },
    jumpAttack: { damage: 95, range: 96 },
  },
  mira: {
    jab: { startup: 6, recovery: 8, range: 92, damage: 42 },
    heavy: { startup: 12, recovery: 15, range: 118, damage: 88 },
    sweep: { startup: 10, recovery: 17, range: 126, damage: 66 },
    uppercut: { startup: 8, recovery: 21, range: 78, damage: 100 },
    projectile: { startup: 12, recovery: 17, projectileSpeed: 8.5, damage: 58 },
    super: { name: 'Glacier Waltz', startup: 6, damage: 210, range: 160, lunge: 30 },
    throw: { name: 'Frost Spin', damage: 85 },
    jumpAttack: { range: 100, damage: 68 },
  },
};

export function getMoves(fighterId) {
  const overrides = FIGHTER_OVERRIDES[fighterId] || {};
  const out = {};
  for (const action of MOVE_ACTIONS) {
    out[action] = { ...BASE_MOVES[action], ...(overrides[action] || {}) };
  }
  // The super and the projectile wear the fighter's own names.
  return out;
}

export function moveByAction(fighterId, action) {
  return getMoves(fighterId)[action];
}

// The frame-data table the Training screen prints, one row per move.
export function frameDataTable(fighterId) {
  const moves = getMoves(fighterId);
  return MOVE_ACTIONS.map((action) => {
    const m = moves[action];
    return {
      action, name: m.name, startup: m.startup, active: m.active,
      recovery: m.recovery, damage: m.damage, height: m.height,
      range: m.range, total: m.startup + m.active + m.recovery,
    };
  });
}

// Combo routes the game rewards: jab links into heavy, heavy into sweep,
// and any grounded hit into a super cancel while the meter is full.
export const COMBO_ROUTES = [
  { from: 'jab', into: 'heavy', window: 10, note: 'Jab links into Heavy' },
  { from: 'heavy', into: 'sweep', window: 12, note: 'Heavy links into Sweep' },
  { from: 'jab', into: 'uppercut', window: 10, note: 'Jab links into Uppercut' },
  { from: 'sweep', into: 'projectile', window: 14, note: 'Sweep links into Bolt' },
];
