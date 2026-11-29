// Ember Clash — Twin Flame Arena: fighters.js
// One job: the roster. Each fighter is a plain data object — name, title,
// story line, body proportions that shape its silhouette, palette, speed,
// damage multiplier, jump, and its super move. No logic lives here; combat.js
// reads these numbers and render.js reads the proportions and palette.

export const FIGHTERS = [
  {
    id: 'kara',
    name: 'KARA',
    title: 'the Ember Brawler',
    tagline: 'Forge-apprentice. Steady, then all fire at once.',
    style: 'Balanced',
    difficulty: 'Easy',
    // Body proportions (pixels at scale 1, drawn by render.js).
    height: 168, width: 62, headR: 21, shoulderW: 64, hipW: 50,
    legLen: 74, armLen: 62, bulk: 1.0,
    walkSpeed: 3.4, jumpVelocity: -15.5, damageMult: 1.0, meterGain: 1.0,
    // Silhouette notes: broad shoulders, wild flame hair, heavy boots.
    hair: 'flame', build: 'brawler', stance: 'low',
    palette: {
      skin: '#e8a06a', skinShade: '#b96f3e', hair: '#ff7a1a', hairHot: '#ffd23e',
      top: '#c22e2e', topShade: '#7d1a1a', pants: '#3a2a22', pantsShade: '#241812',
      boots: '#5a3a22', gloves: '#8a1f1f', glow: '#ff8c2e', trim: '#ffd23e',
    },
    superName: 'Twin Flame Rush',
    superLine: 'Kara wraps both fists in forge-fire and rushes through her foe.',
    projectileName: 'Ember Shot',
    wins: 0,
  },
  {
    id: 'volt',
    name: 'VOLT',
    title: 'the Storm Duelist',
    tagline: 'Rooftop courier. Never in one place twice.',
    style: 'Rushdown',
    difficulty: 'Medium',
    height: 158, width: 48, headR: 19, shoulderW: 50, hipW: 40,
    legLen: 78, armLen: 58, bulk: 0.82,
    walkSpeed: 4.4, jumpVelocity: -16.5, damageMult: 0.85, meterGain: 1.15,
    hair: 'crest', build: 'slim', stance: 'high',
    palette: {
      skin: '#d9b48f', skinShade: '#a67c52', hair: '#ffe45e', hairHot: '#ffffff',
      top: '#2456c2', topShade: '#142f6e', pants: '#1c2a44', pantsShade: '#101a2c',
      boots: '#d8e6ff', gloves: '#ffe45e', glow: '#7fd4ff', trim: '#ffe45e',
    },
    superName: 'Storm Surge',
    superLine: 'Volt calls the rooftop storm down in a blazing dash.',
    projectileName: 'Spark Bolt',
    wins: 0,
  },
  {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Golem',
    tagline: 'A garden statue that woke up and never sat down.',
    style: 'Grappler',
    difficulty: 'Medium',
    height: 196, width: 92, headR: 24, shoulderW: 96, hipW: 78,
    legLen: 80, armLen: 74, bulk: 1.45,
    walkSpeed: 2.3, jumpVelocity: -13.5, damageMult: 1.35, meterGain: 0.9,
    // Bram's "hair" is a mossy stone crest; his armour soaks the first
    // frames of a hit (see combat.js ARMOR_FRAMES).
    hair: 'crest-stone', build: 'golem', stance: 'low',
    palette: {
      skin: '#9aa5a0', skinShade: '#5f6d68', hair: '#6f8f6a', hairHot: '#b8d8a8',
      top: '#6e7a72', topShade: '#46524b', pants: '#4a4a44', pantsShade: '#2e2e2a',
      boots: '#3a3f3a', gloves: '#8a938a', glow: '#c8d8b0', trim: '#e8e0b0',
    },
    superName: 'Avalanche Slam',
    superLine: 'Bram leaps and brings the whole mountain down on one spot.',
    projectileName: 'Stone Hurl',
    wins: 0,
  },
  {
    id: 'mira',
    name: 'MIRA',
    title: 'the Frost Dancer',
    tagline: 'Every step a pirouette, every pirouette a kick.',
    style: 'Zoner',
    difficulty: 'Hard',
    height: 172, width: 50, headR: 19, shoulderW: 52, hipW: 44,
    legLen: 86, armLen: 66, bulk: 0.88,
    walkSpeed: 3.1, jumpVelocity: -15.0, damageMult: 0.95, meterGain: 1.05,
    hair: 'veil', build: 'dancer', stance: 'high',
    palette: {
      skin: '#f0d8c8', skinShade: '#c09a84', hair: '#bfe8ff', hairHot: '#ffffff',
      top: '#3fa8a0', topShade: '#1f6a64', pants: '#e8f4f2', pantsShade: '#b8d8d2',
      boots: '#7fd4ff', gloves: '#bfe8ff', glow: '#aef2e8', trim: '#ffffff',
    },
    superName: 'Glacier Waltz',
    superLine: 'Mira spins a ring of frost that freezes the air itself.',
    projectileName: 'Frost Shard',
    wins: 0,
  },
];

export function fighterById(id) {
  return FIGHTERS.find((f) => f.id === id) || FIGHTERS[0];
}

export function fighterIndex(id) {
  const i = FIGHTERS.findIndex((f) => f.id === id);
  return i < 0 ? 0 : i;
}

// The four select-screen cards, in roster order, with the one-line pitch
// the character-select screen prints under each portrait.
export function selectCards() {
  return FIGHTERS.map((f) => ({
    id: f.id,
    name: f.name,
    title: f.title,
    style: f.style,
    difficulty: f.difficulty,
    line: f.tagline,
  }));
}
