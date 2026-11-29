// Ember Clash — Twin Flame Arena: audio.js
// One job: all sound, synthesized live with WebAudio — no audio files.
// Short SFX (hit thuds, block clinks, jumps, KO boom, super charge) are
// oscillator bursts and filtered noise; the music is a small step
// sequencer (bass + lead arpeggio + hats) whose scale changes per stage.
// Everything is created lazily on the first user gesture so the page
// never autoplays, and M (or the pause menu) toggles mute.

export function createAudio() {
  return {
    ctx: null,
    master: null,
    musicGain: null,
    sfxGain: null,
    muted: false,
    musicOn: false,
    musicTimer: null,
    step: 0,
    stageId: 'forge',
    // The sequencer runs on a lookahead clock; `nextStepTime` is when the
    // next 16th-note should sound.
    nextStepTime: 0,
    bpm: 112,
  };
}

export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return true;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audio.ctx = new AC();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = audio.muted ? 0 : 0.9;
    audio.master.connect(audio.ctx.destination);
    audio.musicGain = audio.ctx.createGain();
    audio.musicGain.gain.value = 0.32;
    audio.musicGain.connect(audio.master);
    audio.sfxGain = audio.ctx.createGain();
    audio.sfxGain.gain.value = 0.9;
    audio.sfxGain.connect(audio.master);
    audio.nextStepTime = audio.ctx.currentTime + 0.1;
    return true;
  } catch {
    return false;
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master && audio.ctx) {
    audio.master.gain.setTargetAtTime(muted ? 0 : 0.9, audio.ctx.currentTime, 0.02);
  }
}

function tone(audio, freq, dur, type, vol, when = 0, slideTo = null) {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + when;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(audio.sfxGain);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(audio, dur, vol, filterFreq, when = 0, type = 'bandpass') {
  if (!audio.ctx || audio.muted) return;
  const t0 = audio.ctx.currentTime + when;
  const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(audio.sfxGain);
  src.start(t0);
}

// --- SFX: one function per game event, named for the event ---------------

export function sfxHit(audio, heavy) {
  tone(audio, heavy ? 160 : 220, 0.12, 'square', heavy ? 0.5 : 0.32, 0, heavy ? 55 : 90);
  noise(audio, 0.09, heavy ? 0.5 : 0.3, heavy ? 900 : 1600);
}

export function sfxBlock(audio) {
  tone(audio, 620, 0.07, 'triangle', 0.3, 0, 420);
  noise(audio, 0.05, 0.22, 3200, 0, 'highpass');
}

export function sfxJump(audio) {
  tone(audio, 280, 0.14, 'sine', 0.22, 0, 620);
}

export function sfxDash(audio) {
  noise(audio, 0.12, 0.18, 1200, 0, 'bandpass');
}

export function sfxProjectile(audio) {
  tone(audio, 880, 0.18, 'sawtooth', 0.2, 0, 220);
  noise(audio, 0.14, 0.16, 2400);
}

export function sfxClash(audio) {
  tone(audio, 520, 0.1, 'square', 0.3, 0, 180);
  tone(audio, 780, 0.12, 'square', 0.25, 0.02, 240);
  noise(audio, 0.16, 0.4, 2800);
}

export function sfxThrow(audio) {
  tone(audio, 300, 0.16, 'sawtooth', 0.35, 0, 90);
  noise(audio, 0.12, 0.3, 700);
}

export function sfxSuper(audio) {
  tone(audio, 110, 0.5, 'sawtooth', 0.4, 0, 440);
  tone(audio, 165, 0.5, 'square', 0.25, 0.05, 660);
  noise(audio, 0.4, 0.3, 1800);
}

export function sfxKo(audio) {
  tone(audio, 90, 0.7, 'sine', 0.7, 0, 30);
  tone(audio, 55, 0.9, 'triangle', 0.5, 0.05, 28);
  noise(audio, 0.6, 0.55, 500, 0, 'lowpass');
}

export function sfxRoundStart(audio) {
  tone(audio, 440, 0.12, 'square', 0.3);
  tone(audio, 660, 0.12, 'square', 0.3, 0.12);
  tone(audio, 880, 0.24, 'square', 0.35, 0.24);
}

export function sfxSelect(audio) {
  tone(audio, 740, 0.07, 'triangle', 0.3, 0, 990);
}

export function sfxConfirm(audio) {
  tone(audio, 523, 0.09, 'triangle', 0.32);
  tone(audio, 784, 0.14, 'triangle', 0.32, 0.09);
}

export function sfxNoMeter(audio) {
  tone(audio, 200, 0.12, 'square', 0.25, 0, 140);
}

// --- music: a 32-step loop, bass + lead + hats ---------------------------
// Scales per stage: forge = E minor pentatonic drive, storm = A minor
// with a raised 4th for tension, frost = D major pentatonic, spacious.
const SCALES = {
  forge: [82.4, 98, 110, 123.5, 146.8, 164.8, 196, 220, 246.9, 293.7],
  storm: [110, 130.8, 146.8, 174.6, 196, 220, 261.6, 293.7, 349.2, 392],
  frost: [146.8, 164.8, 185, 220, 246.9, 293.7, 329.6, 369.9, 415.3, 440],
};

const BASS_PATTERN = [0, -1, 0, -1, 3, -1, 0, -1, 5, -1, 3, -1, 0, -1, 4, -1];
const LEAD_PATTERN = [0, 2, 4, 2, 7, 4, 2, 0, 5, 7, 9, 7, 4, 2, 4, 7];

function musicNote(audio, freq, when, dur, type, vol, dest) {
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(vol, when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, when + dur);
  osc.connect(g);
  g.connect(dest);
  osc.start(when);
  osc.stop(when + dur + 0.05);
}

export function musicStep(audio) {
  if (!audio.ctx || audio.muted || !audio.musicOn) return;
  const scale = SCALES[audio.stageId] || SCALES.forge;
  const stepDur = 60 / audio.bpm / 4;
  const now = audio.ctx.currentTime;
  // Schedule a little ahead so the loop never gaps.
  while (audio.nextStepTime < now + 0.15) {
    const when = audio.nextStepTime;
    const s = audio.step % 32;
    const half = Math.floor(s / 16);
    // Bass on the beat.
    const bassIdx = BASS_PATTERN[s % 16];
    if (bassIdx >= 0) {
      musicNote(audio, scale[bassIdx] / 2, when, stepDur * 1.8, 'triangle', 0.5, audio.musicGain);
    }
    // Lead arpeggio on the off-beats, quieter on the second half.
    if (s % 2 === 1) {
      const leadIdx = LEAD_PATTERN[(s + half * 3) % 16] % scale.length;
      musicNote(audio, scale[leadIdx], when, stepDur * 0.9, 'square', half === 0 ? 0.1 : 0.07, audio.musicGain);
    }
    // Hats: filtered noise ticks.
    if (s % 4 === 2) {
      const len = Math.floor(audio.ctx.sampleRate * 0.03);
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audio.ctx.createBufferSource();
      src.buffer = buf;
      const f = audio.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 6000;
      const g = audio.ctx.createGain();
      g.gain.value = 0.12;
      src.connect(f); f.connect(g); g.connect(audio.musicGain);
      src.start(when);
    }
    audio.step += 1;
    audio.nextStepTime += stepDur;
  }
}

export function startMusic(audio, stageId) {
  if (!ensureAudio(audio)) return;
  audio.stageId = stageId || audio.stageId;
  audio.musicOn = true;
  audio.step = 0;
  audio.nextStepTime = audio.ctx.currentTime + 0.08;
}

export function stopMusic(audio) {
  audio.musicOn = false;
}
