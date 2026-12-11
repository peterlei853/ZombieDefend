import { rosterForStage } from '../data/stageRoster.js';
import { STAGE_DURATION, waveDefsForStage } from '../data/waves.js';

/**
 * Nominal spawn time before jitter. WaveManager uses this for every body.
 * @param {{ startSec: number, endSec: number, total: number }} def
 * @param {number} index 0-based index inside the wave
 */
export function waveSpawnNominalSec(def, index) {
  const span = Math.max(0.05, def.endSec - def.startSec);
  return def.startSec + ((index + 0.5) / def.total) * span;
}

/**
 * Spreads spawn events across each wave window and tracks remaining-to-spawn.
 * StageScene owns living zombies; WaveManager only schedules spawn intents.
 */
export class WaveManager {
  /**
   * @param {object} [opts]
   * @param {number} [opts.stage]
   * @param {string[]} [opts.roster]
   * @param {object[]} [opts.waveDefs]
   * @param {number} [opts.duration]
   */
  constructor(opts = {}) {
    this.stage = Math.max(1, Math.floor(Number(opts.stage) || 1));
    this.roster = Array.isArray(opts.roster) && opts.roster.length ? opts.roster : rosterForStage(this.stage);
    this.waveDefs = opts.waveDefs || waveDefsForStage(this.stage);
    this.duration = opts.duration ?? STAGE_DURATION;
    this.elapsed = 0;
    this.finished = false;
    /** @type {{ time: number, archetype: object, wave: number }[]} */
    this.queue = [];
    this.spawnedCount = 0;
    this.totalPlanned = 0;
    /** Round-robin when a pool has one id. Multi-id pools roll, including duplicate weights. */
    this._skinCursor = 0;
    this._buildQueue();
  }

  _buildQueue() {
    this.queue = [];
    for (const def of this.waveDefs) {
      const span = Math.max(0.05, def.endSec - def.startSec);
      const pin = this._pinIndex(def);
      for (let i = 0; i < def.total; i++) {
        const archetype = this._pickArchetype(def.archetypes);
        // One pinned slot. HP, speed, DPS, and gold stay on the rolled row.
        if (i === pin) archetype.skin = def.guaranteeSkin;
        // Bosses enter right after the Boss Warning banner (~1.8s after wave start)
        // instead of waiting in the middle of a 38-second wave window!
        let time;
        if (archetype.boss) {
          time = Math.min(def.endSec - 0.01, def.startSec + 1.8);
        } else {
          // Spread evenly; slight jitter so packs aren't perfectly synced
          const t = waveSpawnNominalSec(def, i);
          const jitter = (Math.random() - 0.5) * (span / def.total) * 0.6;
          time = Math.min(def.endSec - 0.01, Math.max(def.startSec, t + jitter));
        }
        this.queue.push({
          time,
          wave: def.wave,
          archetype,
        });
      }
    }
    this.queue.sort((a, b) => a.time - b.time);
    this.totalPlanned = this.queue.length;
  }

  /**
   * 0-based spawn to force, or -1 when this wave has no pin.
   * A missing index uses the middle spawn. An index outside the wave is ignored.
   * @param {{ total?: number, guaranteeSkin?: string|null, guaranteeIndex?: number|null }} def
   */
  _pinIndex(def) {
    if (!def?.guaranteeSkin || !(def.total > 0)) return -1;
    const raw = def.guaranteeIndex;
    const index = Number.isFinite(raw) ? Math.floor(Number(raw)) : Math.floor((def.total - 1) / 2);
    if (index < 0 || index >= def.total) return -1;
    return index;
  }

  _pickArchetype(archetypes) {
    if (!archetypes || archetypes.length === 0) {
      return { hp: 40, speed: 40, dps: 12, skin: this._nextSkin(null) };
    }
    const totalWeight = archetypes.reduce((s, a) => s + (a.weight || 1), 0);
    let roll = Math.random() * totalWeight;
    let picked = archetypes[archetypes.length - 1];
    for (const a of archetypes) {
      roll -= a.weight || 1;
      if (roll <= 0) {
        picked = a;
        break;
      }
    }
    return { ...picked, skin: this._nextSkin(picked.skins) };
  }

  /**
   * Next skin in the pool. `skins` on the row wins; otherwise the stage roster.
   * A pool longer than one rolls, so a repeated id is a weight.
   * A pool of one returns that id (stage 4+).
   * @param {string[]|null|undefined} skins
   */
  _nextSkin(skins) {
    const pool = Array.isArray(skins) && skins.length ? skins : this.roster;
    if (!pool.length) return null;
    if (pool.length > 1) {
      return pool[Math.floor(Math.random() * pool.length)];
    }
    const skin = pool[this._skinCursor % pool.length];
    this._skinCursor += 1;
    return skin;
  }

  /**
   * Advance timer; return spawn intents whose time has elapsed.
   * @param {number} deltaSec
   * @returns {{ time: number, archetype: object, wave: number }[]}
   */
  update(deltaSec) {
    this.elapsed += deltaSec;
    if (this.finished) return [];
    const due = [];
    while (this.queue.length > 0 && this.queue[0].time <= this.elapsed) {
      due.push(this.queue.shift());
      this.spawnedCount += 1;
    }
    if (this.elapsed >= this.duration && this.queue.length === 0) {
      this.finished = true;
    }
    return due;
  }

  /** Stop all remaining queued spawns (e.g. when FINAL STAND starts at 90s). */
  clearPendingSpawns() {
    this.queue.length = 0;
    this.finished = true;
  }

  getCurrentWave() {
    const t = this.elapsed;
    let current = 1;
    for (const def of this.waveDefs) {
      if (t >= def.startSec) current = def.wave;
    }
    return current;
  }

  getRemainingToSpawn() {
    return this.queue.length;
  }

  getElapsed() {
    return this.elapsed;
  }

  isTimeUp() {
    return this.elapsed >= this.duration;
  }

  reset() {
    this.elapsed = 0;
    this.finished = false;
    this.spawnedCount = 0;
    this._skinCursor = 0;
    this._buildQueue();
  }
}
