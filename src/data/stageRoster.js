/**
 * Main-stage enemy roster (v0.36.33).
 *
 * Five stages. The clear loop is stages 1–5 (`PLAYABLE_STAGE_CAP`).
 * Stages 1–4 grow the skin pool. Stage 5 is the Balun boss stage.
 * Building Robot (`building-robot`) is one equal entry on stages 4–5.
 * Giant mech-zombie (`mech-giant`) is one equal entry on the stage 5
 * escorts. v0.36.33 does not add a second copy of either id here.
 * The short-run guarantee is a single pinned spawn in stageBalance.js,
 * not a heavier weight in this list. HP, speed, contact DPS, and gold
 * stay the existing row. A missing strip falls back to `office-worker-v2` only.
 */

/** How many main stages exist. Direct `?stage=` accepts 1–10. */
export const STAGE_COUNT = 10;

/**
 * Title buttons and the shop Next loop run through Stage 10.
 */
export const PLAYABLE_STAGE_CAP = 10;

/**
 * True when the shop's bottom button advances to the next stage.
 * Stage 4 offers Next into stage 5. Stage 5 returns to the title.
 * @param {number} stage
 */
export function shopOffersNext(stage) {
  const n = Math.floor(Number(stage) || 1);
  return n < PLAYABLE_STAGE_CAP && n < STAGE_COUNT;
}

/**
 * Stage 1 → stage 5, in play order. Must stay the first five DEMO_ENEMY_IDS.
 * Stage 1's live pool is STAGE_1_MIX, not only the first id.
 * @type {string[]}
 */
export const STAGE_ROSTER = [
  'office-worker-v2',
  'delivery',
  'chef',
  'nurse',
  'brute',
  'riot',
  'steel-balam',
  'building-robot',
  'mech-giant',
  'lava-balon',
];

/**
 * Stage 1 spawn pool. Professions 1–3, the two early S4 groups, and slime.
 * Kept as the stage-1 alias. Later stages append; they do not drop these.
 * @type {string[]}
 */
export const STAGE_1_MIX = [
  'office-worker-v2',
  'delivery',
  'chef',
  's4-construction',
  's4-schoolgirl',
  'slime',
];

/** Stage 2 adds a runner and the exploder. Nurse stays off until stage 3. */
const STAGE_2_MIX = [...STAGE_1_MIX, 'sprinter', 'exploder'];

/** Stage 3 adds the nurse line plus cyborg and trashcan. */
const STAGE_3_MIX = [...STAGE_2_MIX, 'nurse', 'cyborg', 'trashcan'];

/**
 * Stage 4 adds riot, the wired salaryman, and Building Robot.
 * Harder than stage 3. Robot HP/DPS/gold stay this stage's existing row.
 */
const STAGE_4_MIX = [...STAGE_3_MIX, 'riot', 's4-salaryman', 'building-robot'];

/**
 * Stage 5 escorts. No nurse, so the stage-3 nurse line does not repeat.
 * Building Robot repeats here. Giant mech-zombie is the late escort and
 * uses this same escort row (placeholder numbers, not a new formula).
 * The boss itself is named on the boss wave, not rolled from this list.
 * @type {string[]}
 */
export const STAGE_5_ESCORTS = [
  'sprinter',
  'riot',
  'trashcan',
  'cyborg',
  'exploder',
  'slime',
  's4-construction',
  'building-robot',
  'mech-giant',
];

const STAGE_6_MIX = [...STAGE_4_MIX, 's4-delivery', 'brute', 'mech-giant'];
const STAGE_7_ESCORTS = [...STAGE_5_ESCORTS, 'nurse', 'brute', 's4-delivery'];
const STAGE_8_MIX = [...STAGE_6_MIX, 'clown'];
const STAGE_9_MIX = [...STAGE_8_MIX];
const STAGE_10_ESCORTS = [...STAGE_7_ESCORTS, 'clown'];

/**
 * Pools by stage. Stages 1–5 preserve exact baseline pools; Stages 6–10 escalate
 * with heavy elites, brutes, mech giants, and dual bosses.
 * @type {Record<number, string[]>}
 */
export const EARLY_STAGE_POOLS = {
  1: STAGE_1_MIX,
  2: STAGE_2_MIX,
  3: STAGE_3_MIX,
  4: STAGE_4_MIX,
  5: ['lava-balon', ...STAGE_5_ESCORTS],
  6: STAGE_6_MIX,
  7: ['steel-balam', ...STAGE_7_ESCORTS],
  8: STAGE_8_MIX,
  9: STAGE_9_MIX,
  10: ['lava-balon', 'steel-balam', ...STAGE_10_ESCORTS],
};

/**
 * Clamp a stage number onto 1..STAGE_COUNT.
 * @param {number} stage
 * @returns {number}
 */
export function clampStage(stage) {
  const n = Math.floor(Number(stage) || 1);
  if (n < 1) return 1;
  if (n > STAGE_COUNT) return STAGE_COUNT;
  return n;
}

/**
 * The headline skin for this stage. Stage 1's headline is type 1.
 * The stage 1 spawn pool is {@link rosterForStage}.
 * @param {number} stage
 * @returns {string}
 */
export function skinForStage(stage) {
  return STAGE_ROSTER[clampStage(stage) - 1];
}

/**
 * Skin ids this stage may spawn.
 * Stages 1–5 roll {@link EARLY_STAGE_POOLS}.
 * @param {number} stage
 * @returns {string[]}
 */
export function rosterForStage(stage) {
  const n = clampStage(stage);
  const pool = EARLY_STAGE_POOLS[n];
  if (pool) return pool.slice();
  return [skinForStage(n)];
}

/**
 * `?stage=N` when N is a real main stage. Missing or unknown values
 * return null so the title still offers every stage.
 * @param {string} [search]
 * @returns {number|null}
 */
export function stageFromQuery(search) {
  try {
    const raw = search ?? (globalThis.location?.search || '');
    const value = new URLSearchParams(raw || '').get('stage');
    if (value == null || value.trim() === '') return null;
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n) || n < 1 || n > STAGE_COUNT) return null;
    return n;
  } catch (_) {
    return null;
  }
}
