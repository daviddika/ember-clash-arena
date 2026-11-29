// Ember Clash — Twin Flame Arena: main.js
// One job: the game loop and the state machine that owns every screen.
// It wires input.js (keyboard + mouse), combat.js (the fight), ai.js
// (CPU + dummy), render.js (everything drawn) and audio.js (everything
// heard) together, and nothing else. Game rules live in combat.js, moves
// in moves.js, drawing in render.js — this file only decides which screen
// is showing, which mode is running, and what happens on each click or
// keypress.
//
// Screens: title → mode → select → stage → fight → end (rematch loops
// back to fight). How-to hangs off the title. Pause overlays the fight.
//
// ?shot=select|fight|special|ko&seed=N loads a deterministic screenshot
// scene through shots.js and sets window.__shotReady once painted.

import { VIEW_W, VIEW_H, SCREENS, MODES, CPU_DIFFICULTIES } from './config.js';
import { FIGHTERS, fighterById } from './fighters.js';
import { createInput, attachInput, beginFrame, endFrame, playerIntent, isMutePressed, isConfirmPressed } from './input.js';
import { createFight, startRound, stepFight, drainEvents, resetPositions } from './combat.js';
import { createAiController, aiIntent, dummyIntent, arcadeOpponent } from './ai.js';
import { renderGame } from './render.js';
import { createAudio, ensureAudio, setMuted, startMusic, stopMusic, musicStep, sfxHit, sfxBlock, sfxJump, sfxDash, sfxProjectile, sfxClash, sfxThrow, sfxSuper, sfxKo, sfxRoundStart, sfxSelect, sfxConfirm, sfxNoMeter } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();

const game = {
  screen: SCREENS.TITLE,
  mode: MODES.VERSUS,
  cpuDifficulty: 1, // index into CPU_DIFFICULTIES
  stageId: 'forge',
  selectP1: 0,
  selectP2: 1,
  selectP1Locked: false,
  selectP2Locked: false,
  fight: null,
  ai: null, // P2 CPU controller (vs CPU / arcade)
  aiP1: null, // unused: P1 is always human
  paused: false,
  muted: false,
  input,
  buttons: [],
  frame: 0,
  t: 0, // render clock, advances every painted frame
  shotMode: null,
  arcadeLine: '',
  statusEl: document.getElementById('status'),
};

window.__game = game;

function setStatus(text) {
  if (game.statusEl) game.statusEl.textContent = text;
}

// --- event wiring: combat events → sparks, shake, sound -------------------

function spawnHitSparks(fight, x, y, heavy) {
  const n = heavy ? 14 : 9;
  for (let i = 0; i < n; i += 1) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 2 + Math.random() * (heavy ? 9 : 6);
    fight.particles.push({
      x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1,
      grav: 0.25, t: 14 + Math.floor(Math.random() * 12), max: 26,
      size: 3 + Math.random() * (heavy ? 8 : 5),
      color: heavy ? '#ffd23e' : (Math.random() < 0.5 ? '#fff3e0' : '#ffb347'),
      shape: Math.random() < 0.6 ? 'spark' : 'dot', rot: Math.random() * Math.PI,
    });
  }
  fight.particles.push({ x, y, vx: 0, vy: 0, grav: 0, t: 16, max: 16, size: 10, color: '#ffd23e', shape: 'ring', rot: 0 });
}

function handleFightEvents(fight) {
  for (const ev of drainEvents(fight)) {
    switch (ev.type) {
      case 'hit':
        spawnHitSparks(fight, ev.x, ev.y, ev.heavy);
        sfxHit(audio, ev.heavy);
        break;
      case 'block':
        spawnHitSparks(fight, ev.x, ev.y, false);
        fight.particles.push({ x: ev.x, y: ev.y, vx: 0, vy: 0, grav: 0, t: 12, max: 12, size: 8, color: '#7fd4ff', shape: 'ring', rot: 0 });
        sfxBlock(audio);
        break;
      case 'jump':
        sfxJump(audio);
        break;
      case 'projectile':
        sfxProjectile(audio);
        break;
      case 'clash':
        spawnHitSparks(fight, ev.x, ev.y, true);
        sfxClash(audio);
        break;
      case 'throw':
        sfxThrow(audio);
        break;
      case 'super':
        sfxSuper(audio);
        break;
      case 'ko':
        sfxKo(audio);
        break;
      case 'fight':
        sfxRoundStart(audio);
        break;
      case 'noMeter':
        sfxNoMeter(audio);
        fight.damageNumbers.push({ x: ev.x, y: ev.y, text: 'NO METER', t: 36, color: '#7fd4ff' });
        break;
      case 'armor':
        fight.particles.push({ x: ev.x, y: ev.y, vx: 0, vy: 0, grav: 0, t: 14, max: 14, size: 10, color: '#c8d8b0', shape: 'ring', rot: 0 });
        sfxBlock(audio);
        break;
      default:
        break;
    }
  }
}

// --- fight setup ------------------------------------------------------------

function startFight() {
  const p1Id = FIGHTERS[game.selectP1].id;
  const p2Id = FIGHTERS[game.selectP2].id;
  const fight = createFight(p1Id, p2Id, game.stageId, game.mode);
  game.fight = fight;
  game.ai = null;
  if (game.mode === MODES.CPU) {
    game.ai = createAiController(CPU_DIFFICULTIES[game.cpuDifficulty].toLowerCase());
  } else if (game.mode === MODES.ARCADE) {
    const opp = arcadeOpponent(fight.arcadeIndex);
    fight.fighters[1] = createFight(opp.fighter, opp.fighter, game.stageId, game.mode).fighters[1];
    // Rebuild cleanly: the ladder opponent replaces P2 entirely.
    const fresh = createFight(p1Id, opp.fighter, opp.stage, game.mode);
    fresh.arcadeIndex = fight.arcadeIndex;
    game.fight = fresh;
    game.ai = createAiController(opp.difficulty);
    game.stageId = opp.stage;
    game.arcadeLine = opp.line;
    startRound(game.fight);
    setStatus(`Arcade: ${opp.line}`);
  }
  if (game.mode !== MODES.ARCADE) startRound(game.fight);
  game.screen = SCREENS.FIGHT;
  game.paused = false;
  startMusic(audio, game.stageId);
  setStatus(`Fight: ${fighterById(p1Id).name} versus ${fighterById(p2Id).name} on ${game.stageId}.`);
}

function startArcadeRun() {
  game.mode = MODES.ARCADE;
  game.selectP1 = 0;
  game.selectP2 = 1;
  game.selectP1Locked = true;
  game.selectP2Locked = true;
  game.screen = SCREENS.SELECT;
}

function nextArcadeOpponent() {
  const fight = game.fight;
  fight.arcadeIndex += 1;
  if (fight.arcadeIndex >= 3) {
    // Ladder complete: the champion screen is the end screen.
    game.screen = SCREENS.END;
    return;
  }
  const opp = arcadeOpponent(fight.arcadeIndex);
  const p1Id = fight.fighters[0].id;
  const fresh = createFight(p1Id, opp.fighter, opp.stage, MODES.ARCADE);
  fresh.arcadeIndex = fight.arcadeIndex;
  fresh.arcadeWins = fight.arcadeWins + 1;
  game.fight = fresh;
  game.stageId = opp.stage;
  game.ai = createAiController(opp.difficulty);
  game.arcadeLine = opp.line;
  startRound(game.fight);
  game.screen = SCREENS.FIGHT;
  startMusic(audio, game.stageId);
  setStatus(`Arcade: ${opp.line}`);
}

// --- per-screen input -------------------------------------------------------

function clickedButton(id) {
  if (!input.mouse.clicked) return false;
  return game.buttons.some((b) => b.id === id
    && input.mouse.clickX >= b.x && input.mouse.clickX <= b.x + b.w
    && input.mouse.clickY >= b.y && input.mouse.clickY <= b.y + b.h);
}

function stepTitle() {
  if (clickedButton('start') || isConfirmPressed(input)) {
    ensureAudio(audio);
    sfxConfirm(audio);
    game.screen = SCREENS.MODE;
    game.selectP1Locked = false;
    game.selectP2Locked = false;
  } else if (clickedButton('howto')) {
    ensureAudio(audio);
    sfxSelect(audio);
    game.screen = SCREENS.HOWTO;
  }
}

function stepMode() {
  const modes = ['versus', 'cpu', 'arcade', 'training'];
  for (const m of modes) {
    if (clickedButton(`mode-${m}`)) {
      ensureAudio(audio);
      sfxConfirm(audio);
      game.mode = m;
      if (m === 'arcade') { startArcadeRun(); return; }
      game.screen = SCREENS.SELECT;
      game.selectP1 = 0;
      game.selectP2 = m === 'versus' ? 1 : (1 + Math.floor(Math.random() * 3)) % 4;
      game.selectP1Locked = false;
      game.selectP2Locked = false;
      return;
    }
  }
  if (clickedButton('back-title')) { sfxSelect(audio); game.screen = SCREENS.TITLE; }
}

function stepSelect() {
  // Keyboard: P1 browses with A/D, locks with F; P2 with arrows + J.
  if (input.pressed.has('KeyA')) { game.selectP1 = (game.selectP1 + FIGHTERS.length - 1) % FIGHTERS.length; sfxSelect(audio); }
  if (input.pressed.has('KeyD')) { game.selectP1 = (game.selectP1 + 1) % FIGHTERS.length; sfxSelect(audio); }
  if (input.pressed.has('ArrowLeft') && game.mode === MODES.VERSUS) { game.selectP2 = (game.selectP2 + FIGHTERS.length - 1) % FIGHTERS.length; sfxSelect(audio); }
  if (input.pressed.has('ArrowRight') && game.mode === MODES.VERSUS) { game.selectP2 = (game.selectP2 + 1) % FIGHTERS.length; sfxSelect(audio); }
  if (input.pressed.has('KeyF') && !game.selectP1Locked) {
    game.selectP1Locked = true;
    sfxConfirm(audio);
    if (game.mode !== MODES.VERSUS) {
      // CPU picks after the player: a random fighter that is not the player's.
      let pick = Math.floor(Math.random() * FIGHTERS.length);
      if (pick === game.selectP1) pick = (pick + 1) % FIGHTERS.length;
      game.selectP2 = pick;
      game.selectP2Locked = true;
    }
  }
  if (input.pressed.has('KeyJ') && game.mode === MODES.VERSUS && game.selectP1Locked && !game.selectP2Locked) {
    game.selectP2Locked = true;
    sfxConfirm(audio);
  }
  // Mouse: clicking a card locks P1 in (then P2 in versus).
  for (let i = 0; i < FIGHTERS.length; i += 1) {
    if (clickedButton(`pick-${i}`)) {
      sfxConfirm(audio);
      if (!game.selectP1Locked) {
        game.selectP1 = i;
        game.selectP1Locked = true;
        if (game.mode !== MODES.VERSUS) {
          let pick = (i + 1 + Math.floor(Math.random() * 3)) % FIGHTERS.length;
          game.selectP2 = pick;
          game.selectP2Locked = true;
        }
      } else if (game.mode === MODES.VERSUS && !game.selectP2Locked) {
        game.selectP2 = i;
        game.selectP2Locked = true;
      }
    }
  }
  if (clickedButton('back-mode')) { sfxSelect(audio); game.screen = game.mode === MODES.ARCADE ? SCREENS.MODE : SCREENS.MODE; }
  if (clickedButton('to-stage') || (game.selectP1Locked && game.selectP2Locked && isConfirmPressed(input))) {
    if (game.selectP1Locked && game.selectP2Locked) {
      sfxConfirm(audio);
      game.screen = SCREENS.STAGE;
    }
  }
}

function stepStage() {
  const stages = ['forge', 'storm', 'frost'];
  if (input.pressed.has('KeyA') || input.pressed.has('ArrowLeft')) {
    game.stageId = stages[(stages.indexOf(game.stageId) + stages.length - 1) % stages.length];
    sfxSelect(audio);
  }
  if (input.pressed.has('KeyD') || input.pressed.has('ArrowRight')) {
    game.stageId = stages[(stages.indexOf(game.stageId) + 1) % stages.length];
    sfxSelect(audio);
  }
  for (const s of stages) {
    if (clickedButton(`stage-${s}`)) { game.stageId = s; sfxSelect(audio); }
  }
  if (clickedButton('fight-start') || isConfirmPressed(input)) {
    sfxConfirm(audio);
    startFight();
  }
  if (clickedButton('back-select')) { sfxSelect(audio); game.screen = SCREENS.SELECT; }
}

function stepHowto() {
  if (clickedButton('back-title') || isConfirmPressed(input)) {
    sfxSelect(audio);
    game.screen = SCREENS.TITLE;
  }
}

function stepEnd() {
  if (clickedButton('rematch') || (isConfirmPressed(input) && game.frame % 2 === 0)) {
    if (clickedButton('rematch') || input.pressed.has('Enter')) {
      sfxConfirm(audio);
      if (game.mode === MODES.ARCADE) {
        // Rematch in arcade restarts the ladder from opponent 1.
        game.fight.arcadeIndex = 0;
        nextArcadeOpponent();
        game.fight.arcadeIndex = 0;
        const opp = arcadeOpponent(0);
        const p1Id = game.fight.fighters[0].id;
        const fresh = createFight(p1Id, opp.fighter, opp.stage, MODES.ARCADE);
        game.fight = fresh;
        game.stageId = opp.stage;
        game.ai = createAiController(opp.difficulty);
        startRound(game.fight);
        game.screen = SCREENS.FIGHT;
      } else {
        const fight = game.fight;
        for (const f of fight.fighters) f.roundsWon = 0;
        fight.round = 1;
        startRound(fight);
        game.screen = SCREENS.FIGHT;
      }
    }
  }
  if (clickedButton('change-fighters')) {
    sfxSelect(audio);
    game.screen = SCREENS.SELECT;
    game.selectP1Locked = false;
    game.selectP2Locked = false;
  }
  if (clickedButton('quit-title')) {
    sfxSelect(audio);
    stopMusic(audio);
    game.screen = SCREENS.TITLE;
  }
}

function stepFightScreen() {
  const fight = game.fight;
  if (!fight) { game.screen = SCREENS.TITLE; return; }

  // Pause: Esc toggles; the pause menu's buttons handle resume/quit.
  if (input.pressed.has('Escape')) {
    game.paused = !game.paused;
    sfxSelect(audio);
    return;
  }
  if (game.paused) {
    if (clickedButton('resume')) { game.paused = false; sfxConfirm(audio); }
    if (clickedButton('quit-title')) { game.paused = false; stopMusic(audio); game.screen = SCREENS.TITLE; }
    if (clickedButton('mute-toggle')) { toggleMute(); }
    return;
  }

  // Training toggles.
  if (fight.mode === 'training') {
    if (input.pressed.has('KeyT')) fight.training.infiniteHp = !fight.training.infiniteHp;
    if (input.pressed.has('KeyR')) resetPositions(fight);
    if (input.pressed.has('KeyC')) {
      const order = ['stand', 'block', 'jump', 'walk', 'crouch'];
      const i = order.indexOf(fight.training.dummyAction);
      fight.training.dummyAction = order[(i + 1) % order.length];
    }
  }

  // Intents: P1 is always human; P2 is human in versus, CPU otherwise.
  const [a, b] = fight.fighters;
  const intentA = playerIntent(input, 0, a.facing);
  let intentB;
  if (fight.mode === 'versus') {
    intentB = playerIntent(input, 1, b.facing);
  } else if (fight.mode === 'training') {
    intentB = dummyIntent(fight.training.dummyAction, b, a, game.frame);
  } else {
    intentB = aiIntent(game.ai, b, a, fight, game.frame);
  }

  stepFight(fight, intentA, intentB, input);
  handleFightEvents(fight);

  // Round / match transitions.
  if (fight.phase === 'matchEnd' && fight.phaseT > 90) {
    if (fight.mode === 'arcade' && fight.matchWinner && fight.matchWinner.side === 0) {
      // Won this ladder rung: advance, or take the crown.
      if (fight.arcadeIndex < 2) nextArcadeOpponent();
      else {
        game.screen = SCREENS.END;
        stopMusic(audio);
      }
    } else if (fight.mode === 'arcade' && fight.matchWinner && fight.matchWinner.side === 1) {
      game.screen = SCREENS.END;
      stopMusic(audio);
    } else {
      game.screen = SCREENS.END;
      stopMusic(audio);
    }
  }
}

function toggleMute() {
  game.muted = !game.muted;
  setMuted(audio, game.muted);
}

// --- the loop -----------------------------------------------------------------

function frame() {
  game.frame += 1;
  game.t += 1;
  beginFrame(input);

  if (isMutePressed(input)) toggleMute();
  if (game.shotMode) {
    // Screenshot mode: the scene is already staged; just paint it.
    musicStep(audio);
    renderGame(ctx, game, game.t);
    endFrame(input);
    requestAnimationFrame(frame);
    return;
  }

  switch (game.screen) {
    case SCREENS.TITLE: stepTitle(); break;
    case SCREENS.MODE: stepMode(); break;
    case SCREENS.SELECT: stepSelect(); break;
    case SCREENS.STAGE: stepStage(); break;
    case SCREENS.HOWTO: stepHowto(); break;
    case SCREENS.FIGHT: stepFightScreen(); break;
    case SCREENS.END: stepEnd(); break;
    default: break;
  }

  musicStep(audio);
  renderGame(ctx, game, game.t);
  endFrame(input);
  requestAnimationFrame(frame);
}

// --- boot: ?shot= presets -----------------------------------------------------

function boot() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || '1');
  if (shot) {
    const ok = applyShot(game, shot, seed);
    if (ok) {
      game.shotMode = shot;
      // Paint twice so particles and the banner settle, then signal.
      renderGame(ctx, game, game.t);
      renderGame(ctx, game, game.t + 1);
      window.__shotReady = true;
      requestAnimationFrame(frame);
      return;
    }
  }
  requestAnimationFrame(frame);
}

boot();
