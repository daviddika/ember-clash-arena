// Ember Clash — Twin Flame Arena: input.js
// One job: turn raw keyboard and mouse events into per-player game
// actions, with an 8-frame input buffer so a button pressed a few frames
// early still comes out. The game logic never reads `event.code` directly;
// it asks this module what each player is doing this frame.
//
// Player 1 (left): A/D move, W jump, S block, F jab, G heavy, H sweep,
//   R uppercut, T projectile, Y super, E throw. Double-tap A/D to dash.
// Player 2 (right): Arrow keys move/jump/block, J jab, K heavy, L sweep,
//   U uppercut, I projectile, O super, P throw. Double-tap arrows to dash.
// Mouse: every menu is clickable; the click positions are handed to main.js.

import { BUFFER_FRAMES } from './config.js';

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', sweep: 'KeyH', uppercut: 'KeyR',
  projectile: 'KeyT', super: 'KeyY', throw: 'KeyE',
};

export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  jab: 'KeyJ', heavy: 'KeyK', sweep: 'KeyL', uppercut: 'KeyU',
  projectile: 'KeyI', super: 'KeyO', throw: 'KeyP',
};

// Human-readable control lines, printed on the How to Play screen and in
// the README so a new player never has to guess a button.
export const CONTROL_LINES = [
  'P1 — Move A / D · Jump W · Block S (hold) · Dash: double-tap A or D',
  'P1 — Jab F · Heavy G · Sweep H · Uppercut R · Bolt T · Super Y · Throw E',
  'P2 — Move ← / → · Jump ↑ · Block ↓ (hold) · Dash: double-tap ← or →',
  'P2 — Jab J · Heavy K · Sweep L · Uppercut U · Bolt I · Super O · Throw P',
  'Block beats mid and high attacks. Hold Block (S / ↓) to crouch-block Sweeps; hold Away to stand-block.',
  'Jump attacks are overheads: they beat a crouch block. Throws beat a block. Jabs beat throws.',
  'Pause: Esc or P1+P2 Start · Mute: M · Training: T toggles infinite HP, R resets positions',
];

const ATTACK_KEYS = ['jab', 'heavy', 'sweep', 'uppercut', 'projectile', 'super', 'throw'];

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    // Per-player buffered attack actions: [{action, frame}] with frame the
    // frame number the press arrived on; entries older than BUFFER_FRAMES
    // are dropped by consumeBuffer().
    buffers: [[], []],
    // Double-tap dash detection: last tap frame per direction per player.
    lastTap: [{ left: -999, right: -999 }, { left: -999, right: -999 }],
    dash: [0, 0],
    frame: 0,
    // Mouse state, read by main.js for menu clicks.
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    anyKey: false,
  };
}

export function attachInput(input, canvas) {
  const down = (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (input.keys.has(e.code)) return;
    input.keys.add(e.code);
    input.pressed.add(e.code);
    input.anyKey = true;
    // Buffer attack presses for both players.
    for (let p = 0; p < 2; p += 1) {
      const map = p === 0 ? P1_KEYS : P2_KEYS;
      for (const action of ATTACK_KEYS) {
        if (map[action] === e.code) {
          input.buffers[p].push({ action, frame: input.frame });
        }
      }
      // Double-tap dash: a second tap within 14 frames dashes.
      const dir = map.left === e.code ? 'left' : map.right === e.code ? 'right' : null;
      if (dir) {
        if (input.frame - input.lastTap[p][dir] <= 14) input.dash[p] = dir === 'left' ? -1 : 1;
        input.lastTap[p][dir] = input.frame;
      }
    }
  };
  const up = (e) => input.keys.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * 1280;
    input.mouse.y = ((e.clientY - r.top) / r.height) * 720;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.clickX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouse.clickY = ((e.clientY - r.top) / r.height) * 720;
    input.mouse.clicked = true;
  });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// Advance one frame: expire old buffered inputs, clear the per-frame
// "pressed" set at the end of the frame (main.js calls endFrame()).
export function beginFrame(input) {
  input.frame += 1;
  for (let p = 0; p < 2; p += 1) {
    input.buffers[p] = input.buffers[p].filter((b) => input.frame - b.frame <= BUFFER_FRAMES);
  }
}

export function endFrame(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
  input.dash[0] = 0;
  input.dash[1] = 0;
  input.anyKey = false;
}

function keyDown(input, code) {
  return input.keys.has(code);
}

function keyPressed(input, code) {
  return input.pressed.has(code);
}

// The per-player intent for this frame: movement direction relative to the
// screen, whether jump / block are held, and the oldest buffered attack.
export function playerIntent(input, playerIndex, facing) {
  const map = playerIndex === 0 ? P1_KEYS : P2_KEYS;
  let move = 0;
  if (keyDown(input, map.left)) move -= 1;
  if (keyDown(input, map.right)) move += 1;
  // Block is "hold away from the foe" OR the dedicated block key, so a
  // player who holds back blocks without learning a new button first.
  const away = facing === 1 ? keyDown(input, map.left) : keyDown(input, map.right);
  const block = keyDown(input, map.block) || away;
  const crouch = keyDown(input, map.block) && (playerIndex === 0 ? keyDown(input, 'KeyS') : keyDown(input, 'ArrowDown'));
  return {
    move,
    jump: keyPressed(input, map.jump),
    jumpHeld: keyDown(input, map.jump),
    block,
    crouchBlock: block && (keyDown(input, map.block)),
    dash: input.dash[playerIndex],
    // Peek, do not consume: combat.js consumes the buffered attack only
    // when it actually starts one, so a press during hitstun or recovery
    // survives until the fighter can act (up to BUFFER_FRAMES).
    attack: peekBuffer(input, playerIndex),
  };
}

// Take the oldest buffered attack for a player, if any is still fresh.
export function consumeBuffer(input, playerIndex) {
  const buf = input.buffers[playerIndex];
  if (buf.length === 0) return null;
  return buf.shift().action;
}

export function peekBuffer(input, playerIndex) {
  return input.buffers[playerIndex].length > 0 ? input.buffers[playerIndex][0].action : null;
}

export function isPausePressed(input) {
  return keyPressed(input, 'Escape');
}

export function isMutePressed(input) {
  return keyPressed(input, 'KeyM');
}

// Any menu-confirm key (Enter / Space / click) — used on title and
// end screens so keyboard-only players can navigate without a mouse.
export function isConfirmPressed(input) {
  return keyPressed(input, 'Enter') || keyPressed(input, 'Space') || input.mouse.clicked;
}
