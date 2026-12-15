/**
 * Canonical Audio Settings Store (Mute + Master Volume) for ZombieDefend.
 *
 * Solves Chrome/WebAudio's suspended-AudioContext `GainNode.gain.value` lag
 * where reading `scene.sound.mute` / `scene.sound.volume` after reload returns
 * stale pre-unlock values (`mute=true`, old volume) and traps the player in
 * muted state.
 *
 * - Single source of truth in memory, persisted to `localStorage`.
 * - Works identically when muted or unmuted; raising volume (`delta > 0`)
 *   automatically unmutes.
 * - Immediately syncs Phaser's `sound.mute`, `sound.volume`, underlying
 *   WebAudio `masterMuteNode` / `masterVolumeNode`, and resumes `AudioContext`.
 */

const MUTE_KEY = 'zd_audio_mute';
const VOL_KEY = 'zd_audio_vol';

let _loaded = false;
let _muted = false;
let _volume = 1;
let _lastNonZeroVolume = 1;

function storage() {
  try {
    return globalThis.window?.localStorage || null;
  } catch (_) {
    return null;
  }
}

function roundStep(v) {
  return Math.round(Math.max(0, Math.min(1, Number(v) || 0)) * 10) / 10;
}

/** Load persisted mute/volume from localStorage once per page load. */
export function loadAudioSettings() {
  if (_loaded) return getAudioSettings();
  _loaded = true;
  const ls = storage();
  if (!ls) return getAudioSettings();
  try {
    const rawMute = ls.getItem(MUTE_KEY);
    if (rawMute === '1') _muted = true;
    else if (rawMute === '0') _muted = false;

    const rawVol = ls.getItem(VOL_KEY);
    if (rawVol !== null && rawVol !== '') {
      const parsed = Number(rawVol);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
        _volume = roundStep(parsed);
        if (_volume > 0) _lastNonZeroVolume = _volume;
      }
    }
  } catch (_) {
    /* ignore storage errors */
  }
  return getAudioSettings();
}

function saveAudioSettings() {
  const ls = storage();
  if (!ls) return;
  try {
    ls.setItem(MUTE_KEY, _muted ? '1' : '0');
    ls.setItem(VOL_KEY, String(_volume));
  } catch (_) {
    /* ignore quota/private mode errors */
  }
}

/** Return current canonical audio settings snapshot. */
export function getAudioSettings() {
  if (!_loaded) loadAudioSettings();
  return {
    muted: _muted,
    volume: _volume,
    volumePct: Math.round(_volume * 100),
  };
}

/**
 * Check if audio is currently muted (respects canonical state AND explicit
 * test-mock `sound.mute === true` when running headless unit tests).
 * @param {any} [sound]
 */
export function isAudioMuted(sound = null) {
  if (!_loaded) loadAudioSettings();
  if (_muted) return true;
  // Preserve headless unit-test mocks that toggle `mockSound.mute = true` directly
  if (sound && !sound.context && sound.mute === true) return true;
  return false;
}

/**
 * Push canonical mute + volume immediately onto Phaser's sound manager and
 * WebAudio gain nodes (cancelling any queued t=0 gain locks from before unlock).
 * @param {Phaser.Scene|null|undefined} scene
 * @param {{ paused?: boolean, resumeContext?: boolean }} [opts]
 */
export function applyAudioSettingsToScene(scene, opts = {}) {
  const state = getAudioSettings();
  const sound = scene?.sound;
  if (sound) {
    try {
      if (typeof sound.setMute === 'function') sound.setMute(state.muted);
      else sound.mute = state.muted;
    } catch (_) {
      try { sound.mute = state.muted; } catch (__) {}
    }
    try {
      if (typeof sound.setVolume === 'function') sound.setVolume(state.volume);
      else sound.volume = state.volume;
    } catch (_) {
      try { sound.volume = state.volume; } catch (__) {}
    }

    // Force immediate GainNode update so Chrome's suspended-context AudioParam
    // never holds onto a stale t=0 mute=0 value!
    const ctx = sound.context;
    const now = Number.isFinite(ctx?.currentTime) ? ctx.currentTime : 0;
    try {
      const mGain = sound.masterMuteNode?.gain;
      if (mGain) {
        mGain.cancelScheduledValues?.(0);
        mGain.setValueAtTime?.(state.muted ? 0 : 1, now);
        mGain.value = state.muted ? 0 : 1;
      }
      const vGain = sound.masterVolumeNode?.gain;
      if (vGain) {
        vGain.cancelScheduledValues?.(0);
        vGain.setValueAtTime?.(state.volume, now);
        vGain.value = state.volume;
      }
    } catch (_) {}

    if ((opts.resumeContext !== false) && !state.muted && ctx?.state === 'suspended') {
      try {
        ctx.resume?.().catch?.(() => {});
      } catch (_) {}
    }
  }

  scene?.audio?.onAudioSettingsChanged?.({ paused: !!opts.paused });
  return state;
}

/**
 * Toggle mute in a single action, restoring saved non-zero volume when unmuting.
 * @param {Phaser.Scene|null|undefined} scene
 * @param {{ paused?: boolean }} [opts]
 */
export function toggleAudioMute(scene, opts = {}) {
  if (!_loaded) loadAudioSettings();
  _muted = !_muted;
  if (!_muted && !(_volume > 0)) {
    _volume = _lastNonZeroVolume > 0 ? _lastNonZeroVolume : 1;
  }
  saveAudioSettings();
  return applyAudioSettingsToScene(scene, { paused: !!opts.paused, resumeContext: true });
}

/**
 * Adjust volume by delta (e.g. +0.1 or -0.1) in BOTH muted and unmuted states.
 * Raising volume (`delta > 0`) automatically unmutes!
 * @param {Phaser.Scene|null|undefined} scene
 * @param {number} delta
 * @param {{ paused?: boolean }} [opts]
 */
export function adjustAudioVolume(scene, delta, opts = {}) {
  if (!_loaded) loadAudioSettings();
  const d = Number(delta) || 0;
  _volume = roundStep(_volume + d);
  if (_volume > 0) _lastNonZeroVolume = _volume;
  if (d > 0 && _volume > 0 && _muted) {
    _muted = false;
  }
  saveAudioSettings();
  return applyAudioSettingsToScene(scene, { paused: !!opts.paused, resumeContext: !_muted });
}

/** Helper for automated tests to reset in-memory cache and re-read storage. */
export function resetAudioSettingsCache() {
  _loaded = false;
  _muted = false;
  _volume = 1;
  _lastNonZeroVolume = 1;
}
