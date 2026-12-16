/**
 * Post-clear shopping list & Hero Stat / Pet Shop catalog.
 *
 * - Weapons are buy-only (no per-weapon level-up). Every gun deals a fixed
 *   percentage (`WEAPON_ATK_PCT`) of the Hero's Attack Power (`heroAttackPower`).
 * - Hero Attack Power, Critical Chance, Attack Speed (also speeds up Water
 *   Cannon charge!), Wall Max HP, Pet Max HP, and Wall Repair Shield are all
 *   repeatable shop upgrades.
 * - All 4 Pets (phoenix, panda, lion, dragon) are bought in the Shop and
 *   automatically deploy onto the battlefield once owned.
 */
import { OWNED_WEAPON_ORDER, WEAPON_TRAITS } from '../assets/heroDeploy.js';

export const SHOP_WEAPON_COST = 200;
export const SHOP_UPGRADE_COST = 140;

/** Per-weapon unlock cost (tiered across Stages 1–6). */
export const WEAPON_BUY_COSTS = Object.freeze({
  water: 180,
  sling: 260,
  bubble: 380,
  frost: 550,
  lightning: 780,
  flame: 1100,
});

/**
 * Each weapon's damage expressed as a percentage of Hero Attack Power.
 * Calibrated with HERO_BASE_ATTACK = 20 so ALL 6 weapons start at a unified
 * ~23.5–25.0 single-target DPS baseline before elemental/AoE traits!
 */
export const WEAPON_ATK_PCT = Object.freeze({
  water: 0.82,      // 16 dmg / 680ms = 23.5 DPS
  sling: 0.50,      // 10 dmg / 420ms = 23.8 DPS
  bubble: 1.08,     // 22 dmg / 900ms = 24.4 DPS
  lightning: 0.41,  //  8 dmg / 340ms = 23.5 DPS
  frost: 0.67,      // 13 dmg / 560ms = 23.2 DPS
  flame: 0.24,      //  5 dmg / 200ms = 25.0 DPS
});

/** Hero base attack power before shop ATK upgrades. */
export const HERO_BASE_ATTACK = 20;

/** Shop stat / survival upgrade IDs. */
export const HERO_ATK_ID = 'heroAtk';
export const HERO_CRIT_ID = 'heroCrit';
export const HERO_ASPEED_ID = 'heroAspeed';
export const WALL_HP_ID = 'wallHp';
export const PET_HP_UPGRADE_ID = 'petHp';
export const WALL_REPAIR_ID = 'wallRepair';

export const HERO_ATK_STEP = 0.25; // +25% hero attack power per rank
export const HERO_CRIT_STEP = 0.08; // +8% crit chance per rank
export const HERO_ASPEED_STEP = 0.15; // +15% auto-fire & charge speed per rank
export const WALL_HP_STEP = 300; // +300 barricade max HP per rank
export const PET_HP_UPGRADE_STEP = 50; // +50 pet max HP per rank
export const WALL_REPAIR_STEP = 400; // +400 barricade emergency shield HP per rank

export const UPGRADE_COST_TABLE = Object.freeze([140, 240, 400, 650, 1050]);
export const PET_HP_COST_TABLE = Object.freeze([100, 180, 300, 480, 750]);

export const STAT_COST_TABLES = Object.freeze({
  [HERO_ATK_ID]: [150, 260, 420, 650, 980, 1400],
  [HERO_CRIT_ID]: [140, 240, 380, 580, 860, 1250],
  [HERO_ASPEED_ID]: [150, 260, 420, 650, 980, 1400],
  [WALL_HP_ID]: [120, 210, 340, 520, 760, 1100],
  [PET_HP_UPGRADE_ID]: [130, 230, 370, 560, 820, 1180],
  [WALL_REPAIR_ID]: [110, 190, 300, 460, 680],
});

/** Repeatable Hero Stats & Survival HP Shop Offers. */
export const STAT_SHOP_OFFERS = Object.freeze([
  {
    id: HERO_ATK_ID,
    titleEn: 'GUN ATK',
    titleZh: '槍支攻擊力',
    descZh: '主角攻擊力 +25%（所有槍按百分比同步提升）',
    color: 0xff7043,
    accent: '#ffab91',
    maxLv: 15,
  },
  {
    id: HERO_CRIT_ID,
    titleEn: 'CRITICAL',
    titleZh: '暴擊機率',
    descZh: '所有槍暴擊率 +8%（觸發 2× 暴擊重傷）',
    color: 0xffd54f,
    accent: '#ffe082',
    maxLv: 9,
  },
  {
    id: HERO_ASPEED_ID,
    titleEn: 'ATK SPEED',
    titleZh: '自動攻速＆集氣',
    descZh: '自動射速 +15%｜水炮集氣速度同步 +15%',
    color: 0x4fc3f7,
    accent: '#80deea',
    maxLv: 10,
  },
  {
    id: WALL_HP_ID,
    titleEn: 'WALL HP',
    titleZh: '城牆最大血量',
    descZh: `永久提升城牆上限 +${WALL_HP_STEP} HP`,
    color: 0x66bb6a,
    accent: '#a5d6a7',
    maxLv: 12,
  },
  {
    id: PET_HP_UPGRADE_ID,
    titleEn: 'PET HP',
    titleZh: '寵物最大血量',
    descZh: `全部戰寵永久 +${PET_HP_UPGRADE_STEP} 最大血量`,
    color: 0x26a69a,
    accent: '#80cbc4',
    maxLv: 12,
  },
  {
    id: WALL_REPAIR_ID,
    titleEn: 'AEGIS SHIELD',
    titleZh: '校門能量護盾',
    descZh: '每關附帶 +260 自動回充藍盾，城牆受擊減傷 +6%/級',
    color: 0x29b6f6,
    accent: '#81d4fa',
    maxLv: 10,
  },
]);

/** Buyable pets in Shop — tiered across Stages 1–8 so pets unlock progressively! */
export const PET_SHOP_OFFERS = Object.freeze([
  { id: 'phoenix', nameZh: '火鳳凰', roleZh: '火・遠程穿透', cost: 450, head: 'ui-pet-phoenix-head', accent: '#ffab91' },
  { id: 'panda', nameZh: '冰熊貓', roleZh: '冰・170血肉盾', cost: 950, head: 'ui-pet-panda-head', accent: '#80deea' },
  { id: 'lion', nameZh: '雷獅子', roleZh: '雷・高暴刺客', cost: 1650, head: 'ui-pet-lion-head', accent: '#ffe082' },
  { id: 'dragon', nameZh: '青龍', roleZh: '龍・重擊霸主', cost: 2600, head: 'ui-pet-dragon-head', accent: '#69f0ae' },
]);

export const PET_SHOP_IDS = Object.freeze(PET_SHOP_OFFERS.map((p) => p.id));

/** @param {string} id @param {number} currentLevel */
export function statUpgradeCost(id, currentLevel) {
  const table = STAT_COST_TABLES[id] || UPGRADE_COST_TABLE;
  const lv = Math.max(0, Math.floor(Number(currentLevel) || 0));
  if (lv < table.length) return table[lv];
  const last = table[table.length - 1];
  return Math.round(last * (1.45 ** (lv - table.length + 1)));
}

/** @param {number} currentLevel */
export function petHpUpgradeCost(currentLevel) {
  return statUpgradeCost(PET_HP_UPGRADE_ID, currentLevel);
}

/** @param {string} id */
export function weaponBuyCost(id) {
  return WEAPON_BUY_COSTS[id] ?? SHOP_WEAPON_COST;
}

/** @param {string} petId */
export function petBuyCost(petId) {
  return PET_SHOP_OFFERS.find((p) => p.id === petId)?.cost ?? 260;
}

/** @param {number} currentLevel */
export function weaponUpgradeCost(currentLevel) {
  const lv = Math.max(0, Math.floor(Number(currentLevel) || 0));
  if (lv < UPGRADE_COST_TABLE.length) return UPGRADE_COST_TABLE[lv];
  const last = UPGRADE_COST_TABLE[UPGRADE_COST_TABLE.length - 1];
  return Math.round(last * (1.6 ** (lv - UPGRADE_COST_TABLE.length + 1)));
}

/** Current Hero Attack Power based on `heroAtk` upgrade level. */
export function heroAttackPower(upgrades = {}) {
  const lv = Math.max(0, Math.floor(Number(upgrades?.[HERO_ATK_ID]) || 0));
  return Math.round(HERO_BASE_ATTACK * (1 + HERO_ATK_STEP * lv));
}

/** Current Hero Attack Multiplier (1.0 at Lv0, 1.25 at Lv1, ...). */
export function heroAttackMult(upgrades = {}) {
  const lv = Math.max(0, Math.floor(Number(upgrades?.[HERO_ATK_ID]) || 0));
  return 1 + HERO_ATK_STEP * lv;
}

/** Current Hero bonus Critical Chance from Shop (`0.08 * lv`, capped at 0.72). */
export function heroCritBonus(upgrades = {}) {
  const lv = Math.max(0, Math.floor(Number(upgrades?.[HERO_CRIT_ID]) || 0));
  return Math.min(0.72, lv * HERO_CRIT_STEP);
}

/** Current Hero Attack Speed & Charge Speed multiplier from Shop (`1 + 0.15 * lv`). */
export function heroAttackSpeedMult(upgrades = {}) {
  const lv = Math.max(0, Math.floor(Number(upgrades?.[HERO_ASPEED_ID]) || 0));
  return 1 + lv * HERO_ASPEED_STEP;
}

/** Total bonus Barricade Max HP from Shop `wallHp` item (`+300` per rank). */
export function shopBonusWallHp(upgrades = {}) {
  const wallLv = Math.max(0, Math.floor(Number(upgrades?.[WALL_HP_ID]) || 0));
  return wallLv * WALL_HP_STEP;
}

/** Regenerating Aegis Energy Shield capacity from Shop `wallRepair` (`+260` per rank). */
export function shopAegisShieldMax(upgrades = {}) {
  const repLv = Math.max(0, Math.floor(Number(upgrades?.[WALL_REPAIR_ID]) || 0));
  return repLv * 260;
}

/** Aegis Shield passive recharge rate per second (`12 * lv` shield/s after 3.5s out of combat). */
export function shopAegisRegenPerSec(upgrades = {}) {
  const repLv = Math.max(0, Math.floor(Number(upgrades?.[WALL_REPAIR_ID]) || 0));
  return repLv * 12;
}

/** Barricade incoming damage multiplier from Aegis Shield armor plating (`-6%` per rank, up to `-45%`). */
export function shopWallDamageMult(upgrades = {}) {
  const repLv = Math.max(0, Math.floor(Number(upgrades?.[WALL_REPAIR_ID]) || 0));
  return Math.max(0.55, 1 - repLv * 0.06);
}

/** Weapon damage computed strictly as a % of Hero Attack Power. */
export function weaponDamageFromHero(weaponId, upgrades = {}) {
  const pct = WEAPON_ATK_PCT[weaponId] ?? 1.0;
  return Math.max(1, Math.round(heroAttackPower(upgrades) * pct));
}

/** Each legacy rank adds this fraction (kept for backward compatibility in tests). */
export const UPGRADE_DAMAGE_STEP = 0.2;

/**
 * @typedef {{ id: string, label: string, icon: string, atkPct: number }} ShopOffer
 */

/** @type {ShopOffer[]} */
export const SHOP_OFFERS = OWNED_WEAPON_ORDER.map((id) => ({
  id,
  label: WEAPON_TRAITS[id]?.label || id,
  icon: `icon-${id}`,
  atkPct: Math.round((WEAPON_ATK_PCT[id] ?? 1) * 100),
}));

/**
 * @param {number} base
 * @param {number} level
 * @returns {number}
 */
export function upgradedDamage(base, level) {
  const n = Number(base);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const lv = Math.max(0, Math.floor(Number(level) || 0));
  return Math.max(1, Math.round(n * (1 + UPGRADE_DAMAGE_STEP * lv)));
}

const STAT_IDS = new Set(STAT_SHOP_OFFERS.map((s) => s.id));

/**
 * Execute a shop purchase:
 * - `kind === 'buy'`: unlock a weapon (`OWNED_WEAPON_ORDER`)
 * - `kind === 'buyPet'`: buy a pet (`PET_SHOP_IDS`) -> auto-deploys in battle
 * - `kind === 'upgrade'`: upgrade a hero stat / HP item (`STAT_SHOP_OFFERS`)
 *
 * @param {{ ownedWeapons?: string[], ownedPets?: string[], upgrades?: Record<string, number>, gold?: number }} state
 * @param {'buy'|'buyPet'|'upgrade'} kind
 * @param {string} id
 * @param {(cost: number) => { ok: boolean, reason?: string, gold?: number }} spendGold
 */
export function tryShopAction(state, kind, id, spendGold) {
  const owned = Array.isArray(state?.ownedWeapons) ? state.ownedWeapons.slice() : [];
  const ownedPets = Array.isArray(state?.ownedPets) ? state.ownedPets.slice() : [];
  const upgrades = { ...(state?.upgrades || {}) };
  const gold = Number.isFinite(state?.gold) ? state.gold : 0;

  if (kind === 'buyPet') {
    if (!PET_SHOP_IDS.includes(id)) {
      return { ok: false, reason: 'missing', gold, ownedWeapons: owned, ownedPets, upgrades };
    }
    if (ownedPets.includes(id)) {
      return { ok: false, reason: 'owned', gold, ownedWeapons: owned, ownedPets, upgrades };
    }
    const cost = petBuyCost(id);
    const spent = spendGold(cost);
    if (!spent?.ok) {
      return { ok: false, reason: spent?.reason || 'gold', gold: spent?.gold ?? gold, ownedWeapons: owned, ownedPets, upgrades };
    }
    ownedPets.push(id);
    return {
      ok: true,
      gold: spent.gold,
      ownedWeapons: owned,
      ownedPets,
      upgrades,
      purchase: `pet:${id}`,
    };
  }

  if (kind === 'upgrade' && STAT_IDS.has(id)) {
    const def = STAT_SHOP_OFFERS.find((s) => s.id === id);
    const curLv = upgrades[id] || 0;
    if (def?.maxLv && curLv >= def.maxLv) {
      return { ok: false, reason: 'max', gold, ownedWeapons: owned, ownedPets, upgrades };
    }
    const cost = statUpgradeCost(id, curLv);
    const spent = spendGold(cost);
    if (!spent?.ok) {
      return { ok: false, reason: spent?.reason || 'gold', gold: spent?.gold ?? gold, ownedWeapons: owned, ownedPets, upgrades };
    }
    const level = curLv + 1;
    upgrades[id] = level;
    return {
      ok: true,
      gold: spent.gold,
      ownedWeapons: owned,
      ownedPets,
      upgrades,
      level,
      purchase: `upgrade:${id}:${level}`,
    };
  }

  if (!id || !OWNED_WEAPON_ORDER.includes(id)) {
    return { ok: false, reason: 'missing', gold, ownedWeapons: owned, ownedPets, upgrades };
  }

  if (kind === 'buy') {
    if (owned.includes(id)) {
      return { ok: false, reason: 'owned', gold, ownedWeapons: owned, ownedPets, upgrades };
    }
    const cost = weaponBuyCost(id);
    const spent = spendGold(cost);
    if (!spent?.ok) {
      return { ok: false, reason: spent?.reason || 'gold', gold: spent?.gold ?? gold, ownedWeapons: owned, ownedPets, upgrades };
    }
    owned.push(id);
    return {
      ok: true,
      gold: spent.gold,
      ownedWeapons: owned,
      ownedPets,
      upgrades,
      purchase: `weapon:${id}`,
    };
  }

  return { ok: false, reason: 'missing', gold, ownedWeapons: owned, ownedPets, upgrades };
}
