/**
 * Distinct combat identities and mechanics for each cataloged zombie skin.
 *
 * Stage wave rows (`stageBalance.js`) provide the stage/wave baseline
 * (`hp`, `speed`, `dps`, `gold`). `applyZombieRoleToSpawn` scales those
 * baseline numbers per skin and attaches special behavior specs:
 *
 * 1. Rushers (`delivery`, `sprinter`): high speed, lighter HP — punishes slow greedy L3 holds.
 * 2. Armored (`trashcan`, `riot`): damage-reducing armor shield that shatters under L2/L3/crit
 *    into the bare unarmored skin (`trashcan-bare`, `riot-bare`).
 * 3. Splitter (`slime`): splits into 2 fast `slime-mini` bodies on death.
 * 4. Tactical Exploder (`exploder`): self-destructs on barricade contact for burst wall damage,
 *    OR explodes mid-lane on player kill to blast nearby zombies (red-barrel risk/reward).
 * 5. Backline Healer (`nurse`): walks slower behind the pack and periodically heals wounded allies.
 * 6. Elite Heavies (`cyborg`, `building-robot`, `mech-giant`): high HP, knockback resistance / immunity.
 * 7. Treasure Clown (`clown`): mid-stage bonus invader that bursts into collectible coin & gem pickups.
 */

/**
 * @typedef {object} ZombieRoleSpec
 * @property {string} id
 * @property {'rusher'|'armored'|'splitter'|'exploder'|'healer'|'elite'|'loot'|'walker'|'boss'} role
 * @property {'walker'|'runner'|'tank'} [variant]
 * @property {number} [hpMult]
 * @property {number} [speedMult]
 * @property {number} [dpsMult]
 * @property {number} [goldMult]
 * @property {number} [knockbackMult]
 * @property {boolean} [noHurtKnockback]
 * @property {number} [armorRatio]
 * @property {number} [lightArmorMult]
 * @property {number} [heavyArmorMult]
 * @property {string} [breakAnim]
 * @property {string} [breakCue]
 * @property {string} [bareSkinId]
 * @property {number} [bareSpeedMult]
 * @property {string} [splitSkinId]
 * @property {number} [splitCount]
 * @property {number} [splitHpRatio]
 * @property {number} [splitSpeedMult]
 * @property {number} [splitDpsRatio]
 * @property {string} [splitCue]
 * @property {boolean} [explodesOnDeath]
 * @property {boolean} [explodesAtWall]
 * @property {number} [wallBlastDpsMult]
 * @property {number} [mobBlastHpRatio]
 * @property {number} [mobBlastMinDmg]
 * @property {number} [blastRadiusFieldPx]
 * @property {string} [explodeCue]
 * @property {number} [healIntervalSec]
 * @property {number} [healRadiusFieldPx]
 * @property {number} [healMaxTargets]
 * @property {number} [healRatio]
 * @property {number} [healMinHp]
 * @property {string} [healAnim]
 * @property {string} [healCue]
 * @property {number} [lootBurst]
 * @property {string} [lootCue]
 */

/** @type {Record<string, ZombieRoleSpec>} */
export const ZOMBIE_ROLE_SPECS = Object.freeze({
  'office-worker-v2': {
    id: 'office-worker-v2',
    role: 'walker',
    hpMult: 1,
    speedMult: 1,
    dpsMult: 1,
    goldMult: 1,
  },
  chef: {
    id: 'chef',
    role: 'walker',
    hpMult: 1.15,
    speedMult: 0.94,
    dpsMult: 1.1,
    goldMult: 1.05,
  },
  's4-construction': {
    id: 's4-construction',
    role: 'walker',
    hpMult: 1.22,
    speedMult: 0.92,
    dpsMult: 1.1,
    goldMult: 1.1,
    knockbackMult: 0.75,
  },
  's4-schoolgirl': {
    id: 's4-schoolgirl',
    role: 'rusher',
    hpMult: 0.85,
    speedMult: 1.25,
    dpsMult: 0.95,
    goldMult: 1,
  },
  's4-salaryman': {
    id: 's4-salaryman',
    role: 'walker',
    hpMult: 1.1,
    speedMult: 1.08,
    dpsMult: 1.05,
    goldMult: 1.05,
  },
  delivery: {
    id: 'delivery',
    role: 'rusher',
    hpMult: 0.76,
    speedMult: 1.58,
    dpsMult: 1,
    goldMult: 1.1,
  },
  's4-delivery': {
    id: 's4-delivery',
    role: 'rusher',
    hpMult: 0.82,
    speedMult: 1.52,
    dpsMult: 1.05,
    goldMult: 1.12,
  },
  'steel-balam': {
    id: 'steel-balam',
    role: 'boss',
    variant: 'tank',
    hpMult: 1,
    speedMult: 1,
    dpsMult: 1,
    goldMult: 1,
    noHurtKnockback: true,
    armorRatio: 0.28,
    lightArmorMult: 0.35,
    heavyArmorMult: 2.2,
  },
  sprinter: {
    id: 'sprinter',
    role: 'rusher',
    variant: 'runner',
    hpMult: 0.62,
    speedMult: 1.95,
    dpsMult: 1.05,
    goldMult: 1.15,
  },
  trashcan: {
    id: 'trashcan',
    role: 'armored',
    variant: 'tank',
    hpMult: 1.12,
    speedMult: 0.85,
    dpsMult: 1.05,
    goldMult: 1.25,
    knockbackMult: 0.5,
    armorRatio: 0.45,
    lightArmorMult: 0.35,
    heavyArmorMult: 2.4,
    breakAnim: 'zombie-trashcan-break',
    breakCue: 'skill-break',
    bareSkinId: 'trashcan-bare',
    bareSpeedMult: 1.18,
  },
  riot: {
    id: 'riot',
    role: 'armored',
    variant: 'tank',
    hpMult: 1.28,
    speedMult: 0.82,
    dpsMult: 1.15,
    goldMult: 1.35,
    knockbackMult: 0.4,
    armorRatio: 0.55,
    lightArmorMult: 0.3,
    heavyArmorMult: 2.5,
    breakAnim: 'zombie-riot-armor_break',
    breakCue: 'skill-armor_break',
    bareSkinId: 'riot-bare',
    bareSpeedMult: 1.16,
  },
  slime: {
    id: 'slime',
    role: 'splitter',
    hpMult: 0.92,
    speedMult: 0.92,
    dpsMult: 0.9,
    goldMult: 0.9,
    splitSkinId: 'slime-mini',
    splitCount: 2,
    splitHpRatio: 0.34,
    splitSpeedMult: 1.38,
    splitDpsRatio: 0.55,
    splitCue: 'skill-split',
  },
  'slime-mini': {
    id: 'slime-mini',
    role: 'rusher',
    variant: 'runner',
    hpMult: 1,
    speedMult: 1,
    dpsMult: 1,
    goldMult: 1,
  },
  exploder: {
    id: 'exploder',
    role: 'exploder',
    hpMult: 0.8,
    speedMult: 1.24,
    dpsMult: 1,
    goldMult: 1.2,
    explodesOnDeath: true,
    explodesAtWall: true,
    wallBlastDpsMult: 4.2,
    mobBlastHpRatio: 0.65,
    mobBlastMinDmg: 38,
    blastRadiusFieldPx: 96,
    explodeCue: 'skill-explode',
  },
  nurse: {
    id: 'nurse',
    role: 'healer',
    hpMult: 1.05,
    speedMult: 0.78,
    dpsMult: 0.9,
    goldMult: 1.3,
    healIntervalSec: 4.5,
    healRadiusFieldPx: 135,
    healMaxTargets: 3,
    healRatio: 0.2,
    healMinHp: 12,
    healAnim: 'zombie-nurse-attach',
    healCue: 'skill-attach',
  },
  cyborg: {
    id: 'cyborg',
    role: 'elite',
    variant: 'tank',
    hpMult: 1.38,
    speedMult: 0.88,
    dpsMult: 1.15,
    goldMult: 1.25,
    knockbackMult: 0.5,
  },
  brute: {
    id: 'brute',
    role: 'elite',
    variant: 'tank',
    hpMult: 1.75,
    speedMult: 0.78,
    dpsMult: 1.3,
    goldMult: 1.5,
    noHurtKnockback: true,
  },
  'building-robot': {
    id: 'building-robot',
    role: 'elite',
    variant: 'tank',
    hpMult: 2.0,
    speedMult: 0.78,
    dpsMult: 1.35,
    goldMult: 1.75,
    noHurtKnockback: true,
  },
  'mech-giant': {
    id: 'mech-giant',
    role: 'elite',
    variant: 'tank',
    hpMult: 3.4,
    speedMult: 0.68,
    dpsMult: 1.7,
    goldMult: 2.4,
    noHurtKnockback: true,
  },
  clown: {
    id: 'clown',
    role: 'loot',
    variant: 'runner',
    hpMult: 1.25,
    speedMult: 1.28,
    dpsMult: 0.8,
    goldMult: 1.5,
    lootBurst: 6,
    lootCue: 'skill-loot_explode',
  },
  'lava-balon': {
    id: 'lava-balon',
    role: 'boss',
    variant: 'tank',
    hpMult: 1,
    speedMult: 1,
    dpsMult: 1,
    goldMult: 1,
    noHurtKnockback: true,
    armorRatio: 0.47,
    lightArmorMult: 0.35,
    heavyArmorMult: 2.2,
  },
});

/**
 * @param {string|null|undefined} skinId
 * @returns {ZombieRoleSpec|null}
 */
export function getZombieRoleSpec(skinId) {
  if (!skinId || typeof skinId !== 'string') return null;
  return ZOMBIE_ROLE_SPECS[skinId] || null;
}

/**
 * Apply role stat multipliers to a wave spawn config.
 * Bosses (`boss: true` or `role === 'boss'`) keep their authored wave numbers untouched.
 * @param {{ hp: number, speed: number, dps: number, gold?: number, variant?: string, skin?: string, boss?: boolean }} arch
 */
export function applyZombieRoleToSpawn(arch) {
  if (!arch) return arch;
  const spec = getZombieRoleSpec(arch.skin);
  if (!spec || arch.boss || spec.role === 'boss') return { ...arch, roleSpec: spec };
  const hp = Math.max(8, Math.round((Number(arch.hp) || 40) * (spec.hpMult ?? 1)));
  const speed = Math.max(12, Math.round((Number(arch.speed) || 30) * (spec.speedMult ?? 1)));
  const dps = Math.max(1, Math.round((Number(arch.dps) || 3) * (spec.dpsMult ?? 1) * 10) / 10);
  const baseGold = Number.isFinite(Number(arch.gold)) ? Number(arch.gold) : undefined;
  const gold = baseGold != null ? Math.max(2, Math.round(baseGold * (spec.goldMult ?? 1))) : undefined;
  return {
    ...arch,
    hp,
    speed,
    dps,
    gold,
    variant: spec.variant || arch.variant,
    roleSpec: spec,
  };
}
