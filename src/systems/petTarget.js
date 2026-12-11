import { GAME_CONFIG } from '../data/GameConfig.js';
import { barricadeXAtY, grassYMax, grassYMin, layoutPx } from './DepthView.js';

/**
 * Smart Role-Based Pet Target AI (Round 3 Evolution):
 * - Emergency Leak Interception: any zombie crossing mid-field toward the wall
 *   gets top priority so no lane leaks unchallenged.
 * - Role Specializations:
 *   - Panda: Wall Guardian (strongest priority on rightmost / closest-to-wall threats)
 *   - Lion: Boss & High-Threat Elite Hunter (prioritizes Bosses, Brutes, Riot, Nurses, Exploders)
 *   - Phoenix & Dragon: Multi-Lane Breakers (spread across distinct lanes, anti-clumping)
 */

const HIGH_THREAT_SKINS = new Set([
  'lava-balon',
  'steel-balam',
  'brute',
  'mech-giant',
  'building-robot',
  'riot',
  'nurse',
  'exploder',
]);

/** @param {{ x?: number, y?: number }} zombie */
export function threatGap(zombie) {
  return barricadeXAtY(zombie.y) - zombie.x;
}

/**
 * @param {Array<{ alive?: boolean, body?: object, x?: number, y?: number }>|null|undefined} zombies
 */
function living(zombies) {
  const list = Array.isArray(zombies) ? zombies : [];
  const out = [];
  for (const z of list) {
    if (!z?.alive || !z.body) continue;
    if (!Number.isFinite(z.x) || !Number.isFinite(z.y)) continue;
    out.push(z);
  }
  return out;
}

/**
 * True when enough living zombies are already on the posts.
 * @param {Array<{ alive?: boolean, body?: object, x: number, y: number }>|null|undefined} zombies
 */
export function barricadePressureHigh(zombies) {
  const pets = GAME_CONFIG.PETS;
  const gapLimit = layoutPx(pets.PRESSURE_GAP);
  let n = 0;
  for (const z of living(zombies)) {
    if (threatGap(z) <= gapLimit) n += 1;
  }
  return n >= pets.PRESSURE_COUNT;
}

/**
 * @param {Array<{ alive?: boolean, body?: object, x: number, y: number }>} list
 * @param {Set<object>|null} claimed
 */
function nearestWall(list, claimed) {
  const sorted = list.slice().sort((a, b) => threatGap(a) - threatGap(b));
  if (claimed && claimed.size) {
    const free = sorted.find((z) => !claimed.has(z));
    if (free) return free;
  }
  return sorted[0] || null;
}

/**
 * @param {{ x: number, y: number, hp?: number, maxHp?: number, skin?: { id?: string, bossSkills?: any } }} zombie
 * @param {{ heroY: number|null, preferY: number, span: number, tier: number, roleId: string|null }} ctx
 */
function scoreThreat(zombie, ctx) {
  const gap = threatGap(zombie);
  const skinId = zombie.skin?.id || '';
  const isBoss = !!zombie.skin?.bossSkills || skinId === 'lava-balon' || skinId === 'steel-balam';
  const isElite = isBoss || HIGH_THREAT_SKINS.has(skinId);
  let score = 0;

  // 1. Universal Leak Interception: zombies past mid-field (close to fence) get huge urgency!
  const midFieldGap = layoutPx(360);
  if (gap <= midFieldGap) {
    score += 240 + ((midFieldGap - gap) / Math.max(1, midFieldGap)) * 180;
  } else {
    score += Math.max(0, 90 - gap / layoutPx(14));
  }

  // 2. Role Specialization
  if (ctx.roleId === 'panda') {
    // Wall Guardian: favors closest-to-fence threats, plus high urgency on Bosses!
    score += Math.max(0, 220 - gap / layoutPx(5));
    if (isBoss) score += 165;
  } else if (ctx.roleId === 'lion') {
    // Boss & Elite Hunter: locks onto Bosses, Brutes, Nurses, Exploders!
    if (isBoss) score += 320;
    else if (isElite) score += 155;
    score += Math.min(80, (zombie.maxHp || 0) / 15);
  } else if (ctx.roleId === 'dragon' || ctx.roleId === 'phoenix') {
    // Multi-lane artillery: favor assigned lane band so squad spreads across top/mid/bottom!
    const laneDist = Math.abs(zombie.y - ctx.preferY) / ctx.span;
    score += (1 - Math.min(1, laneDist)) * 145;
    if (isBoss) score += 195;
  }

  // 3. Mild tier preference (T2 finisher / T3 boss breaker)
  const hpRatio = zombie.maxHp > 0 ? Math.max(0, (zombie.hp ?? zombie.maxHp) / zombie.maxHp) : 1;
  if (ctx.tier === 2) score += (1 - hpRatio) * 35;
  else if (ctx.tier >= 3 && isElite) score += 45;

  return score;
}

/**
 * @param {Array<{ alive?: boolean, body?: object, x: number, y: number, hp?: number, maxHp?: number }>|null|undefined} zombies
 * @param {{ heroY?: number|null, tier?: number, slot?: number, roleId?: string|null, claimed?: Set<object>|null, pressure?: boolean|null }} [opts]
 */
export function pickPetCombatTarget(zombies, opts = {}) {
  const raw = living(zombies);
  if (!raw.length) return null;
  const minGap = layoutPx(14);
  const faceable = raw.filter((z) => threatGap(z) > minGap);
  const list = faceable.length ? faceable : raw;
  const claimed = opts.claimed instanceof Set ? opts.claimed : null;
  const pressure = opts.pressure == null ? barricadePressureHigh(list) : !!opts.pressure;
  if (pressure) return nearestWall(list, claimed);

  const yMin = grassYMin();
  const yMax = grassYMax();
  const span = Math.max(1, yMax - yMin);
  // Spread the 4 pet slots evenly across top, upper-mid, lower-mid, bottom lanes!
  const slot = Math.abs(opts.slot | 0) % 4;
  const laneFrac = [0.18, 0.72, 0.42, 0.85][slot];
  const preferY = yMin + span * laneFrac;
  const heroY = Number.isFinite(opts.heroY) ? opts.heroY : null;
  const tier = Number.isFinite(opts.tier) ? opts.tier : 1;
  const roleId = typeof opts.roleId === 'string' ? opts.roleId : null;

  let best = null;
  let bestScore = -Infinity;
  for (const z of list) {
    let score = scoreThreat(z, { heroY, preferY, span, tier, roleId });
    // Anti-clump penalty: avoid piling multiple pets on the same zombie when other threats exist!
    if (claimed?.has(z) && list.length > claimed.size) {
      const zSkin = z.skin?.id || '';
      const isBoss = !!z.skin?.bossSkills || zSkin === 'lava-balon' || zSkin === 'steel-balam';
      score -= isBoss ? 30 : 210;
    }
    if (score > bestScore) {
      bestScore = score;
      best = z;
    }
  }
  return best || nearestWall(list, null);
}
