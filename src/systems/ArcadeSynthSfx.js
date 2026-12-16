/**
 * Zero-cost, zero-weight Web Audio Arcade Synth SFX layer for ZombieDefend.
 *
 * - Shares Phaser's `scene.sound.context` and automatically respects global
 *   `scene.sound.mute` and `scene.sound.volume` (from the Pause menu!).
 * - 100% safe in headless Node unit tests (no-ops cleanly without AudioContext).
 * - Built-in per-cue cooldowns keep rapid kills / multi-hits clean and punchy.
 */

import { getAudioSettings, isAudioMuted } from './AudioSettings.js';

const _lastPlayed = new Map();

function getAudioEnv(scene) {
  const sound = scene?.sound;
  if (!sound || isAudioMuted(sound)) return null;
  const { volume } = getAudioSettings();
  const master = Number.isFinite(volume) ? Math.max(0, Math.min(1, volume)) : 1;
  if (!(master > 0)) return null;
  const ctx = sound.context;
  if (!ctx || typeof ctx.createOscillator !== 'function' || typeof ctx.createGain !== 'function') {
    return null;
  }
  if (ctx.state === 'suspended') {
    try {
      ctx.resume?.().catch?.(() => {});
    } catch (_) {}
  }
  return { ctx, master };
}

function allowCooldown(key, cdMs) {
  const now = Date.now();
  const prev = _lastPlayed.get(key) || 0;
  if (now - prev < cdMs) return false;
  _lastPlayed.set(key, now);
  return true;
}

function playTone(ctx, master, {
  type = 'triangle',
  freq = 440,
  endFreq = null,
  startOffset = 0,
  dur = 0.14,
  gain = 0.16,
}) {
  try {
    const t0 = ctx.currentTime + startOffset;
    const t1 = t0 + dur;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freq), t0);
    if (Number.isFinite(endFreq) && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t1);
    }
    const peak = Math.max(0.001, gain * master);
    amp.gain.setValueAtTime(0.0008, t0);
    amp.gain.linearRampToValueAtTime(peak, t0 + Math.min(0.015, dur * 0.2));
    amp.gain.exponentialRampToValueAtTime(0.0008, t1);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t1 + 0.02);
  } catch (_) {
    /* ignore WebAudio scheduling edge cases */
  }
}

function playNoiseBurst(ctx, master, { startOffset = 0, dur = 0.14, filterFreq = 1800, gain = 0.12 }) {
  try {
    const t0 = ctx.currentTime + startOffset;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.setValueAtTime(1.2, t0);
    const amp = ctx.createGain();
    const peak = Math.max(0.001, gain * master);
    amp.gain.setValueAtTime(peak, t0);
    amp.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch (_) {}
}

/** Heroic rising arcade fanfare when 8s FEVER TIME!! erupts! */
export function playFeverFanfare(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('fever', 900)) return;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, idx) => {
    playTone(env.ctx, env.master, { type: 'square', freq: f, startOffset: idx * 0.055, dur: 0.18, gain: 0.11 });
    playTone(env.ctx, env.master, { type: 'triangle', freq: f * 0.5, startOffset: idx * 0.055, dur: 0.22, gain: 0.1 });
  });
}

/** Pentatonic pitch-escalating chime as kill combos climb (5, 10, 15, 20, 30+). */
export function playComboChime(scene, combo = 5) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('combo', 260)) return;
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
  const step = Math.min(scale.length - 1, Math.max(0, Math.floor((Number(combo) || 5) / 5) - 1));
  const root = scale[step];
  playTone(env.ctx, env.master, { type: 'triangle', freq: root, endFreq: root * 1.03, dur: 0.12, gain: 0.13 });
  playTone(env.ctx, env.master, { type: 'sine', freq: root * 1.5, startOffset: 0.045, dur: 0.14, gain: 0.09 });
}

/** Electric violet-gold power-surge arpeggio for Pet Overdrive (+1..+N) and Evolution! */
export function playOverdriveSurge(scene, level = 1) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('overdrive', 240)) return;
  const shift = 1 + Math.min(8, Math.max(0, Number(level) - 1)) * 0.045;
  const seq = [440, 554.37, 659.25, 880].map((n) => n * shift);
  seq.forEach((f, i) => {
    playTone(env.ctx, env.master, { type: 'sawtooth', freq: f, startOffset: i * 0.04, dur: 0.14, gain: 0.085 });
    playTone(env.ctx, env.master, { type: 'sine', freq: f * 2, startOffset: i * 0.04, dur: 0.11, gain: 0.06 });
  });
}

/** Bubbly rising aqua triad when Water Cannon heals & boosts a friendly pet (💧 HYPE!). */
export function playWaterHype(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('water-hype', 220)) return;
  playTone(env.ctx, env.master, { type: 'sine', freq: 420, endFreq: 760, startOffset: 0, dur: 0.11, gain: 0.13 });
  playTone(env.ctx, env.master, { type: 'triangle', freq: 660, endFreq: 990, startOffset: 0.055, dur: 0.13, gain: 0.11 });
  playTone(env.ctx, env.master, { type: 'sine', freq: 1175, startOffset: 0.1, dur: 0.14, gain: 0.09 });
}

/** Tailored elemental synth bursts for Hero Water × Pet Co-op Reactions. */
export function playElementReaction(scene, roleId) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown(`react-${roleId}`, 180)) return;
  if (roleId === 'phoenix') {
    // Steam hiss + fiery pop
    playNoiseBurst(env.ctx, env.master, { dur: 0.16, filterFreq: 2600, gain: 0.13 });
    playTone(env.ctx, env.master, { type: 'sawtooth', freq: 340, endFreq: 140, dur: 0.13, gain: 0.11 });
  } else if (roleId === 'panda') {
    // Crystalline ice shatter chime
    playTone(env.ctx, env.master, { type: 'triangle', freq: 1480, endFreq: 960, dur: 0.14, gain: 0.13 });
    playTone(env.ctx, env.master, { type: 'sine', freq: 2093, startOffset: 0.03, dur: 0.16, gain: 0.1 });
  } else if (roleId === 'lion') {
    // Crackling electric arc zap
    playTone(env.ctx, env.master, { type: 'sawtooth', freq: 920, endFreq: 260, dur: 0.09, gain: 0.12 });
    playTone(env.ctx, env.master, { type: 'square', freq: 1240, endFreq: 480, startOffset: 0.05, dur: 0.1, gain: 0.09 });
  } else {
    // Dragon resonant emerald tidal chord
    playTone(env.ctx, env.master, { type: 'triangle', freq: 293.66, endFreq: 587.33, dur: 0.18, gain: 0.14 });
    playTone(env.ctx, env.master, { type: 'sine', freq: 880, startOffset: 0.04, dur: 0.18, gain: 0.1 });
  }
}

/** Tight sub-bass punch layered under explosive barrel BOOM! blasts. */
export function playBarrelSubPunch(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('barrel-sub', 140)) return;
  playTone(env.ctx, env.master, { type: 'sine', freq: 108, endFreq: 32, dur: 0.26, gain: 0.26 });
  playNoiseBurst(env.ctx, env.master, { dur: 0.22, filterFreq: 680, gain: 0.14 });
}

/** Two-pulse low warning synth siren when a Boss enters the battlefield. */
export function playBossAlarmSiren(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('boss-alarm', 1200)) return;
  playTone(env.ctx, env.master, { type: 'sawtooth', freq: 320, endFreq: 460, startOffset: 0, dur: 0.24, gain: 0.11 });
  playTone(env.ctx, env.master, { type: 'sawtooth', freq: 320, endFreq: 480, startOffset: 0.3, dur: 0.28, gain: 0.11 });
}

/** Crisp retro two-tone chime for Pause / Resume. */
export function playPauseToggle(scene, paused) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('pause', 120)) return;
  const f1 = paused ? 659.25 : 493.88;
  const f2 = paused ? 493.88 : 659.25;
  playTone(env.ctx, env.master, { type: 'square', freq: f1, startOffset: 0, dur: 0.08, gain: 0.08 });
  playTone(env.ctx, env.master, { type: 'square', freq: f2, startOffset: 0.07, dur: 0.11, gain: 0.08 });
}

/** Satisfying coin-register double-chime on Shop purchase. */
export function playShopPurchase(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('shop-buy', 90)) return;
  playTone(env.ctx, env.master, { type: 'triangle', freq: 987.77, startOffset: 0, dur: 0.08, gain: 0.14 });
  playTone(env.ctx, env.master, { type: 'triangle', freq: 1318.51, startOffset: 0.065, dur: 0.16, gain: 0.15 });
}

/** Gentle low buzz when clicking an unaffordable or locked Shop button. */
export function playShopDeny(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('shop-deny', 140)) return;
  playTone(env.ctx, env.master, { type: 'sawtooth', freq: 175, endFreq: 130, dur: 0.14, gain: 0.1 });
}

/** Urgent 3-pulse tactical lock-on beep when a Boss channels a cross-lane telegraph! */
export function playBossCastWarn(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('boss-cast-warn', 600)) return;
  [0, 0.13, 0.26].forEach((offset, idx) => {
    playTone(env.ctx, env.master, {
      type: 'square',
      freq: 580 + idx * 90,
      startOffset: offset,
      dur: 0.085,
      gain: 0.095,
    });
  });
}

/** Heavy crystalline shatter + heroic chord when a charged shot interrupts a Boss (`💥 BREAK!`)! */
export function playBossBreakSting(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('boss-break', 350)) return;
  playNoiseBurst(env.ctx, env.master, { dur: 0.18, filterFreq: 2400, gain: 0.15 });
  playTone(env.ctx, env.master, { type: 'sine', freq: 130, endFreq: 48, dur: 0.22, gain: 0.22 });
  [587.33, 880, 1174.66].forEach((f, idx) => {
    playTone(env.ctx, env.master, { type: 'triangle', freq: f, startOffset: 0.03 + idx * 0.045, dur: 0.18, gain: 0.13 });
  });
}

/** Snappy upward whoosh-chime on dodging or shooting down a Boss cross-lane bolt! */
export function playBossDodgeChime(scene) {
  const env = getAudioEnv(scene);
  if (!env || !allowCooldown('boss-dodge', 220)) return;
  playTone(env.ctx, env.master, { type: 'sine', freq: 659.25, endFreq: 1318.5, dur: 0.14, gain: 0.12 });
}

