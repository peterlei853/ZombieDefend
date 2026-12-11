/**
 * Phase 5 Roguelike Perks — 3-choice tactical upgrades offered for free
 * after each stage clear (before shopping).
 */

export const PERK_POOL = [
  {
    id: 'turbo-charge',
    title: 'TURBO CHARGE',
    titleZh: '渦輪增壓',
    descZh: '水炮 L2/L3 蓄力速度 +35%',
    tag: '水炮',
    color: 0x4fc3f7,
    accent: '#81d4fa',
  },
  {
    id: 'split-water',
    title: 'SPLIT STREAM',
    titleZh: '分裂水彈',
    descZh: 'L1 水彈命中時額外彈出 2 粒斜角水珠',
    tag: '水炮',
    color: 0x29b6f6,
    accent: '#4fc3f7',
  },
  {
    id: 'sub-overdrive',
    title: 'SUB OVERDRIVE',
    titleZh: '副武超頻',
    descZh: '支援副武器自動開火速度 +35%',
    tag: '副武',
    color: 0xffee58,
    accent: '#fff59d',
  },
  {
    id: 'combo-amp',
    title: 'ELEMENTAL AMP',
    titleZh: '元素共鳴',
    descZh: 'SHOCK / SHATTER / STEAM 連攜傷害 +35%',
    tag: '連攜',
    color: 0x80deea,
    accent: '#b2ebf2',
  },
  {
    id: 'crit-focus',
    title: 'DEADEYE',
    titleZh: '弱點狙擊',
    descZh: '全武器暴擊率 +15%、暴擊傷害 +25%',
    tag: '輸出',
    color: 0xffb74d,
    accent: '#ffe082',
  },
  {
    id: 'chain-pop',
    title: 'HYDRO BLAST',
    titleZh: '連鎖水爆',
    descZh: '擊殺喪屍有 25% 機率引發小型水爆傷敵',
    tag: '爆發',
    color: 0x26c6da,
    accent: '#80deea',
  },
  {
    id: 'heavy-wall',
    title: 'STEEL WALL',
    titleZh: '鋼筋城牆',
    descZh: '城牆最大血量 +300，每關起手滿血',
    tag: '防禦',
    color: 0x90a4ae,
    accent: '#cfd8dc',
  },
  {
    id: 'field-repair',
    title: 'FIELD REPAIR',
    titleZh: '戰地搶修',
    descZh: '召回殘血寵物（<50%）即刻修牆 +150 HP',
    tag: '防禦',
    color: 0x66bb6a,
    accent: '#a5d6a7',
  },
  {
    id: 'frost-nova',
    title: 'FROST THORNS',
    titleZh: '寒冰護牆',
    descZh: '城牆受擊時 35% 機率反手冰凍攻擊者 1.2 秒',
    tag: '控場',
    color: 0x80d8ff,
    accent: '#b3e5fc',
  },
  {
    id: 'pet-vamp',
    title: 'PET VAMPIRISM',
    titleZh: '嗜血萌寵',
    descZh: '寵物每次近戰命中回復自身 8 HP',
    tag: '寵物',
    color: 0xef5350,
    accent: '#ff8a80',
  },
  {
    id: 'oil-master',
    title: 'PYRO BARRELS',
    titleZh: '爆破專家',
    descZh: '每關額外多生成 2 個紅油桶，爆炸傷害 +40%',
    tag: '道具',
    color: 0xff7043,
    accent: '#ffab91',
  },
  {
    id: 'gold-rush',
    title: 'GOLD RUSH',
    titleZh: '黃金掠奪',
    descZh: '所有擊殺與寶箱金幣收益 +30%',
    tag: '經濟',
    color: 0xffd54f,
    accent: '#ffe082',
  },
];

/** @param {string} id */
export function perkById(id) {
  return PERK_POOL.find((p) => p.id === id) || null;
}

/**
 * Count how many stacks of `id` the player holds.
 * @param {string[]|null|undefined} owned
 * @param {string} id
 */
export function perkCount(owned, id) {
  if (!Array.isArray(owned) || !id) return 0;
  let n = 0;
  for (const p of owned) if (p === id) n += 1;
  return n;
}

const PET_REQUIRED_PERKS = new Set(['pet-vamp', 'field-repair']);
const SUB_REQUIRED_PERKS = new Set(['sub-overdrive']);
const COMBO_REQUIRED_PERKS = new Set(['combo-amp']);

/**
 * Pick `count` distinct random perks for the post-stage 3-choice modal.
 * Prefers unowned perks that are immediately usable given the player's current
 * loadout (`ctx.ownedWeapons`, `ctx.ownedPets`); falls back cleanly if pool shrinks.
 * @param {string[]|null|undefined} owned
 * @param {number} [count]
 * @param {() => number} [rng]
 * @param {{ ownedWeapons?: string[], ownedPets?: string[] }|null} [ctx]
 */
export function rollPerkChoices(owned, count = 3, rng = Math.random, ctx = null) {
  const have = new Set(Array.isArray(owned) ? owned : []);
  const hasPets = !ctx || (Array.isArray(ctx.ownedPets) && ctx.ownedPets.length > 0);
  const hasSub = !ctx || (Array.isArray(ctx.ownedWeapons) && ctx.ownedWeapons.length > 1);
  const hasCombo = hasSub || hasPets;
  const eligible = (p) => {
    if (PET_REQUIRED_PERKS.has(p.id) && !hasPets) return false;
    if (SUB_REQUIRED_PERKS.has(p.id) && !hasSub) return false;
    if (COMBO_REQUIRED_PERKS.has(p.id) && !hasCombo) return false;
    return true;
  };
  const freshEligible = PERK_POOL.filter((p) => !have.has(p.id) && eligible(p));
  const freshAny = PERK_POOL.filter((p) => !have.has(p.id));
  const pool =
    freshEligible.length >= count
      ? freshEligible.slice()
      : freshAny.length >= count
      ? freshAny.slice()
      : PERK_POOL.slice();
  const picks = [];
  while (picks.length < count && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    picks.push(pool.splice(idx, 1)[0]);
  }
  return picks;
}

/**
 * Aggregate all held perks into O(1) combat modifiers.
 * @param {string[]|null|undefined} owned
 */
export function computePerkModifiers(owned) {
  const c = (id) => perkCount(owned, id);
  const turbo = c('turbo-charge');
  const subOd = c('sub-overdrive');
  const combo = c('combo-amp');
  const crit = c('crit-focus');
  const pop = c('chain-pop');
  const wall = c('heavy-wall');
  const repair = c('field-repair');
  const frost = c('frost-nova');
  const vamp = c('pet-vamp');
  const oil = c('oil-master');
  const gold = c('gold-rush');
  return {
    chargeSpeedMult: 1 + 0.35 * turbo,
    splitWater: c('split-water') > 0,
    subFireRateMult: 1 + 0.35 * subOd,
    comboDmgMult: 1 + 0.35 * combo,
    critBonus: 0.15 * crit,
    critDmgBonus: 0.25 * crit,
    chainPopChance: Math.min(0.65, 0.25 * pop),
    wallBonusHp: 300 * wall,
    fieldRepairHp: 150 * repair,
    frostWallChance: Math.min(0.75, 0.35 * frost),
    petVampHp: 8 * vamp,
    extraBarrels: 2 * oil,
    barrelDmgMult: 1 + 0.4 * oil,
    goldMult: 1 + 0.3 * gold,
  };
}
