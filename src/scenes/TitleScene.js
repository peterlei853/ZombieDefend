import { APP_VERSION, debugPetSkillEnabled, demoEnemyId, demoWeaponId, petHurtDebugRequested, petLowHpDebugRequested } from '../data/GameConfig.js';
import { DISASTER_SEEN_KEY, NARRATION } from '../data/narrationCopy.js';
import { PLAYABLE_STAGE_CAP, STAGE_COUNT, stageFromQuery } from '../data/stageRoster.js';
import { titleStageButtonFrames } from './titleStageButtons.js';
import { SoundManager } from '../systems/SoundManager.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { createLibraryAnims } from '../assets/libraryAssets.js';
import { createNarrationToast } from '../ui/NarrationToast.js';
import {
  FONT_HUD,
  FONT_INK,
  FONT_TINY,
  INK_TINT,
  UI,
  addKitImage,
  addKitText,
  addParchmentButton,
  addTitleBackdrop,
} from '../ui/uiKit.js';

/**
 * Title / start screen.
 * Backdrop is `ui-title-bg-clean` (688×384): hero, pets, and the logo, with
 * no baked NEW/LOAD/SCOREBOARD and no v0.21 footer. `ui-title-bg-clean-hd`
 * is the 1280×720 fallback. Stages 1–5 are parchment buttons. START
 * launches stage 1, or `?stage=N` when that query is a real stage.
 * TITLE_BG_ALIAS (`bg-title-zombie-vs-buddy`) is only the older fallback.
 */
export default class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  init(data) {
    this._nightClose = data?.nightClose === true;
  }

  create() {
    createLibraryAnims(this);
    const { width, height } = this.scale;

    if (!addTitleBackdrop(this, width, height)) {
      if (this.textures.exists('bg-campus-night-full')) {
        this.add.image(0, 0, 'bg-campus-night-full').setOrigin(0, 0);
        this.add.rectangle(width / 2, height / 2, width, height, 0x070b10, 0.5);
      } else {
        this.add.rectangle(width / 2, height / 2, width, height, 0x0b0f14);
      }
    }

    // Sit the card over the painted button row so the splash logo stays visible.
    const cardY = Math.round(height * 0.66);
    addKitImage(this, width / 2, cardY, UI.dialog, { depth: 2 });

    // Dialog header is navy; the body is parchment. Outlined/cream on the
    // header, ink on the body, parchment button in the lower band.
    const titleLogo = addKitText(this, width / 2, cardY - 72, 'ZombieDefend', {
      font: FONT_HUD,
      size: 32,
      depth: 4,
    });

    // Add cute Baby Azure Dragon (小青龍) standing beside the Hero at the same scale as the other 3 baby pets!
    const dragonKey = this.textures.exists('pet-dragon-baby-idle') ? 'pet-dragon-baby-idle' : null;
    let titleDragon = null;
    if (dragonKey && this.add?.sprite) {
      const dx = 118;
      const dy = 556;
      const shadow = this.add.ellipse(dx, dy - 4, 62, 18, 0x000000, 0.38).setDepth(3);
      titleDragon = this.add
        .sprite(dx, dy, dragonKey)
        .setOrigin(0.5, 1)
        .setScale(2.15)
        .setFlipX(true)
        .setDepth(4);
      if (this.anims?.exists?.(dragonKey)) titleDragon.play(dragonKey);
      this.tweens?.add?.({
        targets: titleDragon,
        y: dy - 5,
        scaleY: 2.22,
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens?.add?.({
        targets: shadow,
        scaleX: 0.88,
        alpha: 0.26,
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Subtle animated life & elemental motion on the Hero and all 4 pets around her
    this._installTitleCrewMotion(titleDragon);

    // Secret Easter Egg: hidden hit zone on the letter "Z" of "ZombieDefend".
    // Clicking "Z" 10 times triggers a beast roar and unlocks ALL 4 pets for Stage start!
    let zSecretClicks = 0;
    let zSecretUnlocked = false;
    const zOffsetX = titleLogo?.width ? -titleLogo.width / 2 + 16 : -116;
    const zZone = this.add
      .rectangle(width / 2 + zOffsetX, cardY - 72, 42, 46, 0x000000, 0.001)
      .setDepth(12)
      .setInteractive();
    zZone.on('pointerdown', () => {
      if (zSecretUnlocked) return;
      zSecretClicks += 1;
      if (zSecretClicks < 10) return;
      zSecretUnlocked = true;
      const allPets = ['phoenix', 'panda', 'lion', 'dragon'];
      this.registry.set('ownedPets', allPets);
      const save = this.registry.get('saveManager');
      save?.saveRunProgress?.({ ownedPets: allPets });
      this.audio?.playSecretRoar?.();
      this.cameras?.main?.shake?.(260, 0.014);
      if (titleDragon && this.tweens?.add) {
        titleDragon.setTint?.(0x80deea);
        this.tweens.add({
          targets: titleDragon,
          scaleX: 2.6,
          scaleY: 2.6,
          duration: 240,
          yoyo: true,
          onComplete: () => titleDragon?.clearTint?.(),
        });
      }
      const banner = this.add.text(width / 2, cardY - 158, '🐉 龍吟覺醒！開始遊戲全 4 隻神獸自動齊出戰！', {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 5,
      }).setOrigin(0.5).setDepth(20);
      this.tweens?.add?.({
        targets: banner,
        y: banner.y - 26,
        alpha: 0,
        delay: 2400,
        duration: 600,
        onComplete: () => {
          if (banner.active) banner.destroy();
        },
      });
    });
    addKitText(this, width / 2, cardY - 36, `v${APP_VERSION}`, {
      font: FONT_TINY,
      size: 16,
      depth: 4,
    });
    addKitText(this, width / 2, cardY - 12, 'STAGE', {
      font: FONT_INK,
      size: 14,
      tint: INK_TINT,
      color: '#2a2118',
      depth: 4,
    });

    const getDefaultStage = () =>
      stageFromQuery() || Math.min(STAGE_COUNT, Math.max(1, this.registry.get('stage') || 1));
    let left = false;
    this._keepMenuBgm = false;
    const payloadFor = (stage) => {
      const n = Math.min(STAGE_COUNT, Math.max(1, Math.floor(Number(stage) || getDefaultStage())));
      const ownedWeapons = this.registry.get('ownedWeapons');
      const ownedPets = this.registry.get('ownedPets');
      const upgrades = this.registry.get('weaponUpgrades');
      return {
        stage: n,
        gold: this.registry.get('gold') || 0,
        characterId: this.registry.get('characterId') || 'default',
        selectedPetId: (Array.isArray(ownedPets) && ownedPets[0]) || this.registry.get('selectedPetId') || null,
        ownedWeapons: Array.isArray(ownedWeapons) && ownedWeapons.length ? ownedWeapons.slice() : undefined,
        ownedPets: Array.isArray(ownedPets) ? ownedPets.slice() : [],
        upgrades: upgrades && typeof upgrades === 'object' ? { ...upgrades } : undefined,
      };
    };
    // Pets are now recruited in the Shop (no start-menu PetSelect screen).
    // Stage buttons & START launch directly into StageScene.
    const startStage = (stage) => {
      if (left) return;
      left = true;
      this.audio?.playUiClick();
      const payload = payloadFor(stage);
      this.registry.set('stage', payload.stage);
      this.scene.start('StageScene', payload);
    };
    // Feel-booth queries still enter the stage. They do not pick a pet.
    const enterStage = (stage) => {
      if (left) return;
      left = true;
      const payload = payloadFor(stage);
      this.registry.set('stage', payload.stage);
      this.scene.start('StageScene', payload);
    };

    // Five live buttons, fitted to the dialog's inner parchment.
    // Full-size 73px buttons ran past that inset, so stage 5 sat on the
    // stone frame and read as the old SOON gate.
    const slots = titleStageButtonFrames(width, height);
    for (const slot of slots.frames) {
      const button = addParchmentButton(this, slot.x, slot.y, String(slot.stage), () => {
        if (slot.gated) return;
        startStage(slot.stage);
      }, {
        scale: slot.scale,
        fontSize: 12,
        depth: 4,
      });
      if (slot.gated) {
        button.bg?.setAlpha?.(0.4);
        addKitText(this, slot.x, slot.y + 22, 'SOON', {
          font: FONT_TINY,
          size: 11,
          color: '#f6e7c2',
          depth: 5,
        });
      }
    }

    const startY = cardY + 96;
    addKitText(this, width / 2, startY + 46, 'HOLD SPACE OR FIRE', {
      font: FONT_TINY,
      size: 13,
      color: '#f6e7c2',
      depth: 4,
    });
    addKitText(this, width / 2, startY + 64, '點按 L1 · 按住蓄力發射', {
      system: true,
      size: 13,
      color: '#f6e7c2',
      depth: 4,
    });
    addKitImage(this, width / 2 - 100, startY, UI.ready, { depth: 4 });
    const btn = addParchmentButton(this, width / 2, startY, 'START', () => startStage(getDefaultStage()), {
      scale: 1.9,
      depth: 4,
    });
    addParchmentButton(this, width / 2 + 240, startY, 'ENDLESS', () => {
      if (left) return;
      left = true;
      this.audio?.playUiClick();
      const ownedPets = this.registry.get('ownedPets') || [];
      this.scene.start('StageScene', {
        stage: 3,
        endless: true,
        gold: this.registry.get('gold') || 0,
        selectedPetId: ownedPets[0] || null,
        ownedWeapons: this.registry.get('ownedWeapons') || [],
        ownedPets: Array.isArray(ownedPets) ? ownedPets.slice() : [],
        upgrades: this.registry.get('weaponUpgrades') || {},
        perks: this.registry.get('perks') || [],
      });
    }, {
      scale: 1.75,
      fontSize: 14,
      depth: 4,
    });

    const saveMgr = this.registry.get('saveManager');
    const arcadeStats = saveMgr?.getArcadeStats?.() || { bestEndlessSec: 0, bestCombo: 0 };
    const unlockedIds = saveMgr?.getAchievements?.() || [];
    addKitText(
      this,
      24,
      height - 56,
      `🏆 ${unlockedIds.length}/${ACHIEVEMENTS.length}   ENDLESS ${arcadeStats.bestEndlessSec}s   COMBO ${arcadeStats.bestCombo}`,
      {
        system: true,
        size: 13,
        originX: 0,
        color: '#ffe082',
        depth: 4,
      }
    );
    addParchmentButton(this, 108, height - 28, 'BADGES', () => {
      this.audio?.playUiClick();
      this._showAchievementsModal();
    }, {
      scale: 1.35,
      fontSize: 12,
      depth: 4,
    });

    const savedGold = this.registry.get('gold') || 0;
    const savedUpgrades = this.registry.get('weaponUpgrades') || {};
    const hasProgress = savedGold > 0 || Object.keys(savedUpgrades).length > 0;
    const progressLabel = addKitText(
      this,
      width - 24,
      height - 56,
      hasProgress ? `SAVED GOLD ${savedGold}` : '',
      {
        font: FONT_TINY,
        size: 14,
        originX: 1,
        color: '#ffd27a',
        depth: 4,
      }
    );
    addParchmentButton(this, width - 86, height - 28, 'RESET', () => {
      this.audio?.playUiClick();
      const save = this.registry.get('saveManager');
      save?.resetRunProgress?.();
      this.registry.set('gold', 0);
      this.registry.set('stage', 1);
      this.registry.set('ownedWeapons', []);
      this.registry.set('ownedPets', []);
      this.registry.set('weaponUpgrades', {});
      this.registry.set('perks', []);
      this.registry.set('shopItems', []);
      progressLabel?.setText?.('SAVE RESET');
    }, {
      scale: 1.25,
      fontSize: 12,
      depth: 4,
    });

    this.audio = new SoundManager(this);
    this.events.once('shutdown', () => {
      this.audio?.dispose({ keepBgm: this._keepMenuBgm });
      this.audio = null;
    });
    this.audio.startTitleBgm();

    // Disaster once per page load. After the last playable stage the shop
    // sends nightClose, so the return home does not repeat the opening line.
    // Neither toast takes a hit target, so START still clicks through.
    this._narration = createNarrationToast(this, { y: 150, style: 'banner' });
    if (this._nightClose) {
      this._narration.say('night', NARRATION.nightClose);
    } else if (!this.registry.get(DISASTER_SEEN_KEY)) {
      this.registry.set(DISASTER_SEEN_KEY, true);
      this._narration.say('disaster', NARRATION.disaster);
    }

    this.input.keyboard?.once('keydown-ENTER', () => startStage(getDefaultStage()));
    this.input.keyboard?.once('keydown-SPACE', () => startStage(getDefaultStage()));
    const digitCodes = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'];
    digitCodes.forEach((code, index) => {
      this.input.keyboard?.once(`keydown-${code}`, () => {
        const stage = index + 1;
        if (stage > PLAYABLE_STAGE_CAP) return;
        startStage(stage);
      });
    });
    if (petHurtDebugRequested() || petLowHpDebugRequested() || demoWeaponId() || debugPetSkillEnabled() || demoEnemyId()) {
      this.time.delayedCall(0, () => enterStage(getDefaultStage()));
    }

    void btn;
  }

  /**
   * Add subtle living motion & elemental sparkles around the Hero and all 4 pets
   * on the Title screen so the whole squad feels alive.
   */
  _installTitleCrewMotion(titleDragon) {
    if (!this.add?.circle || !this.time?.addEvent || !this.tweens?.add) return;
    const spots = [
      // Hero subtle breathing aura + floating motes
      { x: 215, y: 490, r: 4, colors: [0x80deea, 0xffffff, 0xffe082], spreadX: 38, riseY: 28, dur: 1100 },
      // Phoenix flame crest embers (bottom-left)
      { x: 82, y: 562, r: 4, colors: [0xff7043, 0xffd54f, 0xffab40], spreadX: 22, riseY: 32, dur: 780 },
      // Panda icy frost shimmer (right of Hero)
      { x: 350, y: 530, r: 3.5, colors: [0x80deea, 0xe0f7fa, 0xb2ebf2], spreadX: 26, riseY: 22, dur: 950 },
      // Lion electric sparks (front of Hero)
      { x: 294, y: 625, r: 3.5, colors: [0xffee58, 0xffca28, 0xffffff], spreadX: 28, riseY: 20, dur: 650 },
      // Baby Azure Dragon emerald/cyan wisps (left of Hero)
      { x: titleDragon?.x ?? 118, y: (titleDragon?.y ?? 556) - 42, r: 3.5, colors: [0x69f0ae, 0x4dd0e1, 0xb9f6ca], spreadX: 24, riseY: 26, dur: 860 },
    ];

    // Gentle breathing highlight halo behind Hero
    const heroGlow = this.add.ellipse(215, 515, 118, 170, 0x4fc3f7, 0.08).setDepth(2);
    this.tweens.add({
      targets: heroGlow,
      alpha: { from: 0.04, to: 0.14 },
      scaleX: { from: 0.96, to: 1.04 },
      scaleY: { from: 0.97, to: 1.03 },
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const timer = this.time.addEvent({
      delay: 320,
      loop: true,
      callback: () => {
        const s = spots[Math.floor(Math.random() * spots.length)];
        const px = s.x + (Math.random() - 0.5) * s.spreadX;
        const py = s.y + (Math.random() - 0.5) * 16;
        const color = s.colors[Math.floor(Math.random() * s.colors.length)];
        const dot = this.add.circle(px, py, s.r, color, 0.85).setDepth(5);
        this.tweens.add({
          targets: dot,
          y: py - s.riseY,
          x: px + (Math.random() - 0.5) * 14,
          alpha: 0,
          scale: 0.25,
          duration: s.dur,
          ease: 'Sine.easeOut',
          onComplete: () => {
            if (dot.active) dot.destroy();
          },
        });
      },
    });
    this.events.once('shutdown', () => timer?.remove?.(false));
  }

  /** P2 Achievements & Personal Records modal on TitleScene. */
  _showAchievementsModal() {
    const { width, height } = this.scale;
    const save = this.registry.get('saveManager');
    const unlocked = new Set(save?.getAchievements?.() || []);
    const stats = save?.getArcadeStats?.() || { bestEndlessSec: 0, bestCombo: 0 };
    const nodes = [];
    const d = 40;
    const bg = this.add.rectangle(width / 2, height / 2, width, height, 0x05090f, 0.86)
      .setScrollFactor(0).setDepth(d).setInteractive();
    const title = this.add.text(width / 2, 76, `🏆 成就徽章 (${unlocked.size}/${ACHIEVEMENTS.length})`, {
      fontFamily: 'sans-serif', fontSize: '28px', color: '#ffe082', fontStyle: 'bold',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 1);
    const sub = this.add.text(width / 2, 114, `無盡最佳存活：${stats.bestEndlessSec} 秒   |   最高連殺紀錄：${stats.bestCombo} COMBO`, {
      fontFamily: 'sans-serif', fontSize: '15px', color: '#80deea', fontStyle: 'bold',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 1);
    nodes.push(bg, title, sub);

    const cols = 2;
    const cardW = 460;
    const cardH = 88;
    const gapX = 28;
    const gapY = 18;
    const startX = width / 2 - (cardW + gapX) / 2;
    const startY = 196;
    ACHIEVEMENTS.forEach((a, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = startX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const got = unlocked.has(a.id);
      const card = this.add.rectangle(cx, cy, cardW, cardH, got ? 0x1d2614 : 0x121922, 0.95)
        .setStrokeStyle(2.5, got ? 0xffd54f : 0x455a64, 1)
        .setScrollFactor(0).setDepth(d + 1);
      const t1 = this.add.text(cx - cardW / 2 + 18, cy - 16, `${a.icon} ${a.titleZh}  ${got ? '✅ 已解鎖' : '🔒 未解鎖'}`, {
        fontFamily: 'sans-serif', fontSize: '17px', color: got ? '#ffe082' : '#90a4ae', fontStyle: 'bold',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(d + 2);
      const t2 = this.add.text(cx - cardW / 2 + 18, cy + 16, `${a.descZh}（+${a.bonusGold}G）`, {
        fontFamily: 'sans-serif', fontSize: '13px', color: got ? '#e0f2f1' : '#78909c',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(d + 2);
      nodes.push(card, t1, t2);
    });

    const closeBtn = addParchmentButton(this, width / 2, height - 62, 'CLOSE', () => {
      this.audio?.playUiClick();
      for (const n of nodes) {
        try { n?.destroy?.(); } catch (_) {}
      }
      closeBtn?.destroy?.();
    }, { scale: 1.8, depth: d + 3 });
  }
}
