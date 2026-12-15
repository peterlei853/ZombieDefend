import { GAME_HEIGHT, GAME_WIDTH } from '../data/waves.js';
import { PIXELLAB_KEYS } from '../assets/pixellabImported.js';
import { HUD_DEPTH } from './DepthView.js';
import { playBossAlarmSiren, playComboChime, playFeverFanfare } from './ArcadeSynthSfx.js';

/**
 * Trigger a safe, punchy camera shake without throwing in headless tests.
 * @param {Phaser.Scene} scene
 * @param {number} [durationMs]
 * @param {number} [intensity]
 */
export function shakeCamera(scene, durationMs = 120, intensity = 0.008) {
  try {
    scene?.cameras?.main?.shake?.(durationMs, intensity);
  } catch (_) {
    /* headless */
  }
}

const BOSS_NAMES = {
  'steel-balam': 'STEEL BALAM  鋼鐵巴蘭',
  'lava-balon': 'LAVA BALON  熔岩巴蘭',
};

/**
 * P0 Arcade Juice HUD:
 * 1. Kill Combo Counter (3.2s window, escalating hype callouts)
 * 2. FEVER Overdrive Bar (fills to 100% -> 8s FEVER TIME! 2x charge, 100% crit, 1.5x gold)
 * 3. Top-Center Boss Health & Armor Shield Bar (auto-appears when a Boss is alive)
 */
export class ComboFeverHud {
  /** @param {Phaser.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    this.combo = 0;
    this.maxCombo = 0;
    this._comboTimerMs = 0;
    this.feverCharge = 0; // 0..100
    this.feverLeftMs = 0; // > 0 when FEVER TIME is active
    this.totalKills = 0;
    this.totalSynergies = 0;

    const d = HUD_DEPTH + 18;

    // 1. Combo Counter (positioned cleanly to the left of the 4-pet party HUD stack — zero overlap!)
    this._comboBg = null;
    if (scene.textures?.exists?.(PIXELLAB_KEYS.uiCombo) && scene.add?.image) {
      this._comboBg = scene.add
        .image(GAME_WIDTH - 368, 148, PIXELLAB_KEYS.uiCombo)
        .setOrigin(0.5, 0.5)
        .setDisplaySize(172, 92)
        .setScrollFactor(0)
        .setDepth(d - 1)
        .setVisible(false);
    }
    this._comboText = scene.add
      .text(GAME_WIDTH - 294, 138, '', {
        fontFamily: 'sans-serif',
        fontSize: '25px',
        color: '#ffe066',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 5,
      })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(d)
      .setVisible(false);

    this._comboSub = scene.add
      .text(GAME_WIDTH - 294, 164, '', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#ffab91',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setScrollFactor(0)
      .setDepth(d)
      .setVisible(false);

    // 2. FEVER Bar (top-center-right beside Water Charge bar so it never overlaps mobile thumb zones)
    const fx = 590;
    const fy = 22;
    const fw = 152;
    this._feverW = fw;
    this._feverBg = scene.add
      .rectangle(fx + fw / 2, fy, fw, 12, 0x101824, 0.9)
      .setStrokeStyle(1.5, 0xffd54f, 0.85)
      .setScrollFactor(0)
      .setDepth(d);
    this._feverFg = scene.add
      .rectangle(fx + 2, fy, fw - 4, 8, 0xffca28, 1)
      .setOrigin(0, 0.5)
      .setScale(0.001, 1)
      .setScrollFactor(0)
      .setDepth(d + 1);
    this._feverLabel = scene.add
      .text(fx + fw + 8, fy, 'FEVER 0%', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(d + 1);

    // Neon screen border flash during FEVER TIME
    this._feverBorder = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 8, GAME_HEIGHT - 8, 0x000000, 0)
      .setStrokeStyle(6, 0xffd54f, 0.75)
      .setScrollFactor(0)
      .setDepth(d - 2)
      .setVisible(false);

    // 3. Top-Center Boss Health + Armor Shield Bar (dedicated slot cleanly below top HUD strip)
    const bw = 420;
    const bx = GAME_WIDTH / 2;
    const by = 104;
    this._bossW = bw;
    this._bossRoot = scene.add.container(bx, by).setScrollFactor(0).setDepth(d + 2).setVisible(false);
    const bossPanel =
      scene.textures?.exists?.(PIXELLAB_KEYS.uiBossBar) && scene.add?.image
        ? scene.add.image(0, -4, PIXELLAB_KEYS.uiBossBar).setDisplaySize(bw + 76, 84)
        : scene.add.rectangle(0, 0, bw + 20, 42, 0x12080a, 0.88).setStrokeStyle(2, 0xff5252, 0.95);
    this._bossName = scene.add
      .text(-bw / 2, -12, 'BOSS', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#ffab91',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);
    this._bossHpTxt = scene.add
      .text(bw / 2, -12, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5);
    const bossBarBg = scene.add.rectangle(0, 6, bw, 12, 0x2a1014, 1);
    this._bossHpFg = scene.add.rectangle(-bw / 2, 6, bw, 12, 0xff1744, 1).setOrigin(0, 0.5);
    this._bossArmorFg = scene.add.rectangle(-bw / 2, 14, bw, 4, 0x40c4ff, 1).setOrigin(0, 0.5);
    this._bossRoot.add([bossPanel, this._bossName, this._bossHpTxt, bossBarBg, this._bossHpFg, this._bossArmorFg]);
  }

  /** True while 8s FEVER TIME is active. */
  get feverActive() {
    return this.feverLeftMs > 0;
  }

  /** True while top Boss HP bar is currently shown. */
  get bossVisible() {
    return !!this._bossRoot?.visible;
  }

  /**
   * Record kills for Combo Counter and FEVER bar.
   * @param {number} count
   */
  recordKills(count = 1) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (n <= 0) return;
    const prevBand = Math.floor(this.combo / 5);
    this.totalKills += n;
    this.combo += n;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    this._comboTimerMs = 3200;
    this.addFever(n * 7);
    if (Math.floor(this.combo / 5) > prevBand) {
      playComboChime(this.scene, this.combo);
    }
    if (this.combo >= 15) {
      this.scene?.unlockAchievement?.('combo-master');
    }
    this._renderCombo(true);
  }

  /**
   * Add FEVER energy (e.g. from elemental combos, barrel blasts, pet SYNC).
   * @param {number} amount
   */
  addFever(amount) {
    if (this.feverLeftMs > 0) return;
    const gain = Math.max(0, Number(amount) || 0);
    if (!(gain > 0)) return;
    this.feverCharge = Math.min(100, this.feverCharge + gain);
    if (this.feverCharge >= 100) {
      this.feverCharge = 0;
      this.feverLeftMs = 8000;
      shakeCamera(this.scene, 200, 0.012);
      this.scene?.audio?.playUiWave?.();
      playFeverFanfare(this.scene);
      this.scene?.unlockAchievement?.('fever-star');
      this._showNeonFeverToast();
    }
  }

  /** Sleek top-center neon FEVER callout that automatically clears the Boss bar and NEVER blocks combat lanes. */
  _showNeonFeverToast() {
    const scene = this.scene;
    if (!scene?.add?.text || !scene.tweens?.add) return;
    this._feverToastActive = true;
    const d = HUD_DEPTH + 40;
    const cx = GAME_WIDTH / 2;
    const baseY = this.bossVisible ? 150 : 94;
    const title = scene.add
      .text(cx, baseY, '🔥 FEVER TIME!! 無雙 8s 🔥', {
        fontFamily: 'sans-serif',
        fontSize: '25px',
        color: '#ffeb3b',
        fontStyle: 'bold',
        stroke: '#880e4f',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d)
      .setScale(0.6);
    const sub = scene.add
      .text(cx, baseY + 26, '雙倍蓄力・100% 暴擊・1.5× 金幣！', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#ff80ab',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d);
    scene.tweens.add({
      targets: title,
      scale: 1.12,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => {
        scene.tweens.add({
          targets: [title, sub],
          alpha: 0,
          y: '-=16',
          delay: 950,
          duration: 320,
          onComplete: () => {
            this._feverToastActive = false;
            if (title.active) title.destroy();
            if (sub.active) sub.destroy();
          },
        });
      },
    });
  }

  /** Dramatic non-blocking crimson screen-edge pulse when a Boss enters! */
  triggerBossAlarm() {
    const scene = this.scene;
    if (!scene?.add?.rectangle || !scene.tweens?.add) return;
    shakeCamera(scene, 240, 0.013);
    playBossAlarmSiren(scene);
    const border = scene.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH - 6, GAME_HEIGHT - 6, 0xff1744, 0.08)
      .setStrokeStyle(8, 0xff1744, 0.9)
      .setScrollFactor(0)
      .setDepth(HUD_DEPTH + 35);
    scene.tweens.add({
      targets: border,
      alpha: { from: 0.95, to: 0.1 },
      duration: 280,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        if (border.active) border.destroy();
      },
    });
  }

  /**
   * @param {number} deltaMs
   * @param {import('../entities/Zombie.js').Zombie[]} zombies
   */
  update(deltaMs, zombies) {
    const dt = Math.max(0, Number(deltaMs) || 0);
    if (this._comboTimerMs > 0) {
      this._comboTimerMs -= dt;
      if (this._comboTimerMs <= 0) {
        this.combo = 0;
        this._comboBg?.setVisible?.(false);
        this._comboText?.setVisible?.(false);
        this._comboSub?.setVisible?.(false);
      }
    }

    if (this.feverLeftMs > 0) {
      this.feverLeftMs = Math.max(0, this.feverLeftMs - dt);
      const ratio = this.feverLeftMs / 8000;
      this._feverFg?.setScale?.(Math.max(0.001, ratio), 1);
      this._feverFg?.setFillStyle?.(0xff4081, 1);
      this._feverLabel?.setText?.(`FEVER!! ${(this.feverLeftMs / 1000).toFixed(1)}s`).setColor('#ff80ab');
      const pulse = 0.45 + 0.4 * Math.abs(Math.sin(this.feverLeftMs / 130));
      this._feverBorder?.setVisible?.(true)?.setAlpha?.(pulse);
    } else {
      const ratio = Math.max(0.001, this.feverCharge / 100);
      this._feverFg?.setScale?.(ratio, 1);
      this._feverFg?.setFillStyle?.(0xffca28, 1);
      this._feverLabel?.setText?.(`FEVER ${Math.floor(this.feverCharge)}%`).setColor('#ffe082');
      this._feverBorder?.setVisible?.(false);
    }

    // Update Top-Center Boss Health & Armor Shield Bar
    const boss = Array.isArray(zombies)
      ? zombies.find((z) => z?.alive && (z.skin?.id === 'lava-balon' || z.skin?.id === 'steel-balam'))
      : null;
    if (boss) {
      this._bossRoot?.setVisible?.(true);
      const label = BOSS_NAMES[boss.skin?.id] || 'BOSS';
      this._bossName?.setText?.(label);
      const hpRatio = boss.maxHp > 0 ? Math.max(0, Math.min(1, boss.hp / boss.maxHp)) : 0;
      const armorRatio = boss.maxArmorHp > 0 ? Math.max(0, Math.min(1, (boss.armorHp || 0) / boss.maxArmorHp)) : 0;
      this._bossHpFg?.setScale?.(Math.max(0.001, hpRatio), 1);
      this._bossArmorFg?.setVisible?.(armorRatio > 0)?.setScale?.(Math.max(0.001, armorRatio), 1);
      const armorStr = (boss.armorHp || 0) > 0 ? `  [盾 ${Math.ceil(boss.armorHp)}]` : '';
      this._bossHpTxt?.setText?.(`${Math.ceil(boss.hp)}/${Math.ceil(boss.maxHp)}${armorStr}`);
    } else {
      this._bossRoot?.setVisible?.(false);
    }
  }

  _renderCombo(pop = false) {
    if (this.combo < 2) return;
    let hype = '';
    let color = '#ffe066';
    if (this.combo >= 30) {
      hype = 'GODLIKE!! 稱霸全場';
      color = '#ff4081';
    } else if (this.combo >= 15) {
      hype = 'UNSTOPPABLE! 勢不可擋';
      color = '#ff7043';
    } else if (this.combo >= 8) {
      hype = 'KILLING SPREE! 連殺狂潮';
      color = '#ffca28';
    } else if (this.combo >= 4) {
      hype = 'NICE COMBO!';
      color = '#80deea';
    }
    this._comboBg?.setVisible?.(true);
    this._comboText?.setText?.(`${this.combo} COMBO!`)?.setColor?.(color)?.setVisible?.(true);
    this._comboSub?.setText?.(hype)?.setVisible?.(!!hype);
    if (pop && this._comboText && this.scene?.tweens?.add) {
      this._comboText.setScale(1.3);
      this.scene.tweens.add({
        targets: this._comboText,
        scale: 1,
        duration: 130,
        ease: 'Back.easeOut',
      });
    }
  }

  destroy() {
    this._comboBg?.destroy?.();
    this._comboText?.destroy?.();
    this._comboSub?.destroy?.();
    this._feverBg?.destroy?.();
    this._feverFg?.destroy?.();
    this._feverLabel?.destroy?.();
    this._feverBorder?.destroy?.();
    this._bossRoot?.destroy?.(true);
  }
}
