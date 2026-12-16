/**
 * P2 Achievements & Stage Clear Ranking helpers.
 * Persisted in SaveManager so 13-year-old players have brag-worthy badges
 * and small permanent starter-gold bonuses!
 */

export const ACHIEVEMENTS = [
  {
    id: 'pyro-king',
    icon: '🧨',
    titleZh: '縱火狂魔',
    descZh: '單個紅油桶同時炸死 3 隻以上喪屍',
    bonusGold: 30,
  },
  {
    id: 'clown-hunter',
    icon: '🤡',
    titleZh: '小丑剋星',
    descZh: '成功擊殺亂入嘅寶箱小丑怪',
    bonusGold: 30,
  },
  {
    id: 'combo-master',
    icon: '🔥',
    titleZh: '連殺狂人',
    descZh: '單關達成 15 連殺（UNSTOPPABLE!）',
    bonusGold: 30,
  },
  {
    id: 'fever-star',
    icon: '⚡',
    titleZh: '無雙覺醒',
    descZh: '儲滿能量條觸發 FEVER TIME 無雙模式',
    bonusGold: 30,
  },
  {
    id: 'best-buddies',
    icon: '🤝',
    titleZh: '最佳拍檔',
    descZh: '用水炮幫寵物回血或觸發人寵元素合擊',
    bonusGold: 30,
  },
  {
    id: 'perfect-wall',
    icon: '👑',
    titleZh: '完美守衛',
    descZh: '城牆剩餘 90% 以上血量過關',
    bonusGold: 40,
  },
  {
    id: 'boss-slayer',
    icon: '⚔️',
    titleZh: '屠王勇者',
    descZh: '擊敗鋼鐵巴蘭或熔岩巴蘭 Boss',
    bonusGold: 50,
  },
  {
    id: 'endless-survivor',
    icon: '♾️',
    titleZh: '無盡傳說',
    descZh: '無盡生存模式撐過 60 秒以上',
    bonusGold: 50,
  },
];

/** @param {string} id */
export function achievementById(id) {
  return ACHIEVEMENTS.find((a) => a.id === id) || null;
}

/**
 * Compute Stage Clear S / A / B rank and stage-scaled bonus gold (Top 8).
 * @param {{ wallRatio: number, maxCombo: number, stage?: number }} stats
 * @returns {{ rank: 'S'|'A'|'B', bonusGold: number, color: string, titleZh: string }}
 */
export function computeStageRank({ wallRatio = 0, maxCombo = 0, stage = 1 } = {}) {
  const r = Math.max(0, Math.min(1, Number(wallRatio) || 0));
  const c = Math.max(0, Math.floor(Number(maxCombo) || 0));
  const st = Math.max(1, Math.floor(Number(stage) || 1));
  if (r >= 0.8 && c >= 8) {
    return {
      rank: 'S',
      bonusGold: 80 + (st - 1) * 95,
      color: '#ffe066',
      titleZh: '完美防禦！超神發揮！',
    };
  }
  if (r >= 0.5) {
    return {
      rank: 'A',
      bonusGold: 35 + (st - 1) * 45,
      color: '#80deea',
      titleZh: '守城成功！表現出色！',
    };
  }
  return {
    rank: 'B',
    bonusGold: 15 + (st - 1) * 20,
    color: '#cfd8dc',
    titleZh: '驚險過關！記得升級裝備！',
  };
}
