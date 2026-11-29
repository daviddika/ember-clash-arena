// Ember Clash — Twin Flame Arena: config.js
// One job: every tunable number, layout constant and palette the rest of
// the game reads. Nothing here draws, updates or plays sound; it only
// declares the shared constants so a balance tweak lives in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 600;
export const ARENA_LEFT = 60;
export const ARENA_RIGHT = 1220;
export const FPS = 60;
export const STEP = 1 / 60;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 1000;
export const MAX_METER = 100;
export const GRAVITY = 0.85;
export const JUMP_VELOCITY = -15.5;
export const HITSTOP_LIGHT = 4;
export const HITSTOP_HEAVY = 8;
export const HITSTOP_SUPER = 12;
export const BUFFER_FRAMES = 8;
export const COMBO_WINDOW = 75;
export const DASH_SPEED = 11;
export const DASH_FRAMES = 12;
export const THROW_RANGE = 78;
export const THROW_DAMAGE = 90;
export const CHIP_DAMAGE = 0.12;

// Screen ids used by the state machine in main.js.
export const SCREENS = {
  TITLE: 'title',
  MODE: 'mode',
  SELECT: 'select',
  STAGE: 'stage',
  FIGHT: 'fight',
  HOWTO: 'howto',
  END: 'end',
};

export const MODES = {
  VERSUS: 'versus',
  CPU: 'cpu',
  ARCADE: 'arcade',
  TRAINING: 'training',
};

export const CPU_DIFFICULTIES = ['Easy', 'Normal', 'Hard'];

// Mulberry32: the small seeded RNG every deterministic scene uses, so a
// ?shot= render with the same seed always paints the same frame.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Stage palettes: sky gradient, far and near parallax tints, floor tint,
// and the accent colour used for torches, banners and the music's mood.
export const STAGE_PALETTES = {
  forge: {
    skyTop: '#2b0f1e', skyMid: '#7a2a1a', skyBot: '#e07b2e',
    far: '#4a1c22', near: '#33121c', floor: '#241019', floorLine: '#ff9a3c',
    accent: '#ffb347', glow: '#ff6a00', name: 'Ember Forge',
  },
  storm: {
    skyTop: '#0d1526', skyMid: '#274060', skyBot: '#5f7fa8',
    far: '#1c2f4d', near: '#14233a', floor: '#101a2c', floorLine: '#7fd4ff',
    accent: '#8fd8ff', glow: '#ffe45e', name: 'Storm Rooftop',
  },
  frost: {
    skyTop: '#0e2233', skyMid: '#2e5a6e', skyBot: '#9fd8d2',
    far: '#274b5c', near: '#1a3542', floor: '#12262e', floorLine: '#aef2e8',
    accent: '#c8fff4', glow: '#b8f1ff', name: 'Frost Garden',
  },
};

// HUD / menu palette shared by render.js and the canvas CSS in index.html.
export const UI = {
  panel: 'rgba(12, 10, 18, 0.82)',
  panelEdge: '#ffb347',
  text: '#fff3e0',
  dim: '#c9b8a8',
  gold: '#ffd166',
  red: '#ff4d4d',
  blue: '#4dc3ff',
  green: '#7dff8a',
};
