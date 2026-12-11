import {
  barricadeXAtY,
  depthFromY,
  displayScaleFromY,
  grassYMax,
  grassYMin,
  layoutPx,
} from '../systems/DepthView.js';
import { PET_SKILL_LOAD_KEYS } from './petSkills.js';

/**
 * Baby bodies on the field. Idle / move / skill / sleep strips are
 * 48×48, feet origin, face west. Hurt is the Wave2 remake: panda 8×48,
 * lion 8×52, dragon and phoenix 8×64. Sleep is the recall bed:
 * sleep-start once, then the sleep loop. Young and ancient idle strips
 * stay on disk. All twelve cast strips and their skill FX load with
 * the stage. `attack` is the Wave2 8-frame basic attack, preloaded
 * beside `pet-*-baby-claw`. A basic swing plays `attack` when that
 * anim is loaded. `pet-dragon-baby-attack` is the v1.1 overhead slam
 * (8×64); the v1.0 subtle claw is replaced. Claw stays on disk.
 * Order is party order: far → near, and the HUD column top → bottom.
 * Pets are not spawned with the stage. The bar summons and recalls them.
 * `hudBar` is the 64×32 bar (head already composited on the left).
 * `hudHead` is the 48×48 icon that art baked into that bar.
 * Orb keys are 16×16 dark / lit / flash. The CD ring is drawn in code.
 */
export const PET_LINEUP = [
  {
    id: 'phoenix',
    element: 'fire',
    elementZh: '火',
    roleTagZh: '火・遠程穿透',
    roleDescZh: '高攻火羽壓制，適合穩陣流',
    maxHp: 100,
    speedMult: 1.05,
    damageMult: 1.1,
    critBonus: 0.08,
    key: 'pet-phoenix-baby-idle',
    move: 'pet-phoenix-baby-move',
    youngIdle: 'pet-phoenix-young-idle',
    youngMove: 'pet-phoenix-young-move',
    ancientIdle: 'pet-phoenix-ancient-idle',
    ancientMove: 'pet-phoenix-ancient-move',
    skill: 'pet-phoenix-baby-skill',
    hurt: 'pet-phoenix-baby-hurt',
    // PIXELLAB_HOOK: 8×64 attack beside pet-phoenix-baby-claw. Basic swing plays this key.
    attack: 'pet-phoenix-baby-attack',
    sleepStart: 'pet-phoenix-baby-sleep-start',
    sleep: 'pet-phoenix-baby-sleep',
    projectile: 'fx-pet-phoenix-spark-feather',
    impact: 'fx-pet-phoenix-spark-feather-hit',
    hudBar: 'ui-pet-phoenix-bar',
    hudHead: 'ui-pet-phoenix-head',
    orbDark: 'ui-pet-orb-phoenix-dark',
    orbLit: 'ui-pet-orb-phoenix-lit',
    orbFlash: 'ui-pet-orb-phoenix-flash',
  },
  {
    id: 'panda',
    element: 'ice',
    elementZh: '冰',
    roleTagZh: '冰・重裝肉盾',
    roleDescZh: '170高血量＋冰凍控場幫蓄力',
    maxHp: 170,
    speedMult: 0.9,
    damageMult: 0.95,
    critBonus: 0,
    key: 'pet-panda-baby-idle',
    move: 'pet-panda-baby-move',
    youngIdle: 'pet-panda-young-idle',
    youngMove: 'pet-panda-young-move',
    ancientIdle: 'pet-panda-ancient-idle',
    ancientMove: 'pet-panda-ancient-move',
    skill: 'pet-panda-baby-skill',
    hurt: 'pet-panda-baby-hurt',
    // PIXELLAB_HOOK: 8×48 attack beside pet-panda-baby-claw. Basic swing plays this key.
    attack: 'pet-panda-baby-attack',
    sleepStart: 'pet-panda-baby-sleep-start',
    sleep: 'pet-panda-baby-sleep',
    windup: 'fx-pet-panda-roll-dust',
    impact: 'fx-pet-panda-roll-impact',
    hudBar: 'ui-pet-panda-bar',
    hudHead: 'ui-pet-panda-head',
    orbDark: 'ui-pet-orb-panda-dark',
    orbLit: 'ui-pet-orb-panda-lit',
    orbFlash: 'ui-pet-orb-panda-flash',
  },
  {
    id: 'lion',
    element: 'electric',
    elementZh: '電',
    roleTagZh: '電・暴擊刺客',
    roleDescZh: '高速切入＋高暴擊斬殺殘血',
    maxHp: 110,
    speedMult: 1.25,
    damageMult: 1.15,
    critBonus: 0.18,
    key: 'pet-lion-baby-idle',
    move: 'pet-lion-baby-move',
    youngIdle: 'pet-lion-young-idle',
    youngMove: 'pet-lion-young-move',
    ancientIdle: 'pet-lion-ancient-idle',
    ancientMove: 'pet-lion-ancient-move',
    skill: 'pet-lion-baby-skill',
    hurt: 'pet-lion-baby-hurt',
    // PIXELLAB_HOOK: 8×52 attack beside pet-lion-baby-claw. Basic swing plays this key.
    attack: 'pet-lion-baby-attack',
    sleepStart: 'pet-lion-baby-sleep-start',
    sleep: 'pet-lion-baby-sleep',
    impact: 'fx-pet-lion-pounce-slash',
    hudBar: 'ui-pet-lion-bar',
    hudHead: 'ui-pet-lion-head',
    orbDark: 'ui-pet-orb-lion-dark',
    orbLit: 'ui-pet-orb-lion-lit',
    orbFlash: 'ui-pet-orb-lion-flash',
  },
  {
    id: 'dragon',
    element: 'poison',
    elementZh: '毒',
    roleTagZh: '毒・群怪剋星',
    roleDescZh: '大鎚清場＋毒火持續灼燒',
    maxHp: 135,
    speedMult: 0.96,
    damageMult: 1.15,
    critBonus: 0.05,
    key: 'pet-dragon-baby-idle',
    move: 'pet-dragon-baby-move',
    youngIdle: 'pet-dragon-young-idle',
    youngMove: 'pet-dragon-young-move',
    ancientIdle: 'pet-dragon-ancient-idle',
    ancientMove: 'pet-dragon-ancient-move',
    skill: 'pet-dragon-baby-skill',
    hurt: 'pet-dragon-baby-hurt',
    // PIXELLAB_HOOK: 8×64 v1.1 overhead slam. Basic swing plays this key, not claw.
    attack: 'pet-dragon-baby-attack',
    sleepStart: 'pet-dragon-baby-sleep-start',
    sleep: 'pet-dragon-baby-sleep',
    breath: 'fx-pet-dragon-smoke-breath',
    hudBar: 'ui-pet-dragon-bar',
    hudHead: 'ui-pet-dragon-head',
    orbDark: 'ui-pet-orb-dragon-dark',
    orbLit: 'ui-pet-orb-dragon-lit',
    orbFlash: 'ui-pet-orb-dragon-flash',
  },
];

/** Rim / bar tint for the four elements. Dragon's element is poison. */
export const PET_ELEMENT_TINT = {
  fire: 0xff7043,
  ice: 0x81d4fa,
  electric: 0xffee58,
  poison: 0x9ccc65,
};

/**
 * Baby body strips, the v0.21 bar / head / orb HUD icons, and every
 * form's cast strip plus skill FX (`PET_SKILL_LOAD_KEYS`).
 */
export const PET_STAGE_KEYS = new Set([
  ...PET_LINEUP.flatMap((pet) =>
    [
      pet.key,
      pet.move,
      pet.youngIdle,
      pet.youngMove,
      pet.ancientIdle,
      pet.ancientMove,
      pet.skill,
      pet.hurt,
      pet.attack,
      pet.sleepStart,
      pet.sleep,
      pet.projectile,
      pet.windup,
      pet.impact,
      pet.breath,
      pet.hudBar,
      pet.hudHead,
      pet.orbDark,
      pet.orbLit,
      pet.orbFlash,
    ].filter(Boolean)
  ),
  ...PET_SKILL_LOAD_KEYS,
]);

/**
 * Canvas px to the right of the grass edge (the fence's safe-side face).
 * The hero lane is layoutPx(32), so this rank stands between the posts
 * and the defender — behind the barricade, not glued to the hero's back.
 * The near fence is already close to the camera's right edge, so the
 * offset stays small enough that the bottom pet remains on screen.
 */
export const PET_SAFE_OFFSET = layoutPx(14);

/** Active tile keys actually drawn by campusFill.js. */
const ACTIVE_TILE_KEYS = new Set([
  'path-campus-00',
  'path-campus-lawn-01',
  'path-concrete-sidewalk-02',
  'path-asphalt-yellow-03',
  'path-cobble-street-04',
  'path-dirt-05',
  'path-metal-grate-walkway-06',
  'wall-brick-apartment-00',
  'wall-brick-apartment-01',
  'wall-brick-apartment-02',
  'wall-brick-apartment-03',
  'wall-brick-apartment-04',
  'wall-brick-apartment-05',
]);

/** Active extra sky plates drawn by stageBackdrop.js. */
const ACTIVE_M2_RUKU_SKIES = new Set([
  'bg-m2-campus-night',
  'bg-m2-residential-street',
  'bg-m2-night-apartments',
  'bg-m2-crane-skyline',
  'bg-m2-rooftop-night',
]);

/** Active street / barricade props drawn on Stage or sandbox mounts. */
const ACTIVE_STREET_PROPS = new Set([
  'fence-damage-none',
  'fence-damage-mid',
  'fence-damage-low',
  'prop-fence-intact',
  'prop-street-lamp',
  'prop-bench',
  'prop-bollard',
  'prop-fire-hydrant',
  'prop-trash-can',
  'prop-traffic-cone',
  'prop-street-grate',
  'prop-dumpster',
  'prop-manhole',
  'prop-dumpster-green',
  // Breakable stage clutter & explosive oil barrels
  'prop-oil-barrel',
  'prop-barrel',
  'prop-wood-crate',
  'prop-crate',
  'prop-crate-stack',
  'prop-cardboard-box',
  'prop-trash-bags',
  'prop-fire-extinguisher',
]);

/**
 * Stage load filter. Skips hundreds of catalog-only tiles, unused interior
 * sky plates, and unwired UI mockups while keeping every active runtime key.
 * @param {{ category?: string, key?: string, path?: string }} asset
 */
export function stageLibraryFilter(asset) {
  if (!asset) return false;
  const p = String(asset.path || '');
  const k = String(asset.key || '');
  if (asset.category === 'pets') {
    return PET_STAGE_KEYS.has(k);
  }
  if (p.startsWith('assets/library/tiles/')) {
    return ACTIVE_TILE_KEYS.has(k);
  }
  if (p.startsWith('assets/library/environment/tiles/')) {
    return false;
  }
  if (p.startsWith('assets/library/backgrounds/m2-ruku/')) {
    return ACTIVE_M2_RUKU_SKIES.has(k);
  }
  if (p.startsWith('assets/library/environment/street/')) {
    if (k.startsWith('barricade-') || k.includes('-mount')) return true;
    return ACTIVE_STREET_PROPS.has(k);
  }
  return true;
}

/** @param {string} id */
export function petRole(id) {
  return PET_LINEUP.find((pet) => pet.id === id) ?? null;
}

/**
 * Safe-side ranks behind the posts, one per pet, spread down the grass.
 * Stage start does not spawn them. Recall claims a free rank and walks
 * there; the spots do not share a point.
 */
export function petLineupSlots() {
  const y0 = grassYMin();
  const y1 = grassYMax();
  const span = y1 - y0;
  const n = PET_LINEUP.length;
  const edge = 0.06;
  return PET_LINEUP.map((pet, i) => {
    const t = edge + (1 - 2 * edge) * ((i + 0.5) / n);
    const y = y0 + t * span;
    return {
      ...pet,
      y,
      x: barricadeXAtY(y) + PET_SAFE_OFFSET,
    };
  });
}

export function petDisplayScale(y) {
  return displayScaleFromY(y);
}

/** Just behind a body on the same lane so the hero draws in front. */
export function petDepth(y) {
  return depthFromY(y, -1);
}

/**
 * Asleep behind the fence. Posts use bias −2, so −4 draws the pet under them.
 * @param {number} y
 */
export function petSleepDepth(y) {
  return depthFromY(y, -4);
}
