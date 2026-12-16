import { APP_VERSION, debugPetSkillEnabled, demoEnemyId, demoWeaponId, petHurtDebugRequested, petLowHpDebugRequested } from '../data/GameConfig.js';
import { DISASTER_SEEN_KEY, NARRATION } from '../data/narrationCopy.js';
import { PLAYABLE_STAGE_CAP, STAGE_COUNT, stageFromQuery } from '../data/stageRoster.js';
import { titleStageButtonFrames } from './titleStageButtons.js';
import { SoundManager } from '../systems/SoundManager.js';
import {
  adjustAudioVolume,
  applyAudioSettingsToScene,
  getAudioSettings,
  toggleAudioMute,
} from '../systems/AudioSettings.js';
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
    this._modalOpen = false;
    this._modalClosedAt = 0;

    // Keep addTitleBackdrop wired for legacy kit checks, then layer our clean
    // Sunrise High School campus backdrop so "ZombieDefend" is the ONLY title!
    addTitleBackdrop(this, width, height);
    if (this.textures.exists('bg-campus-night-full')) {
      this.add
        .image(width / 2, height / 2, 'bg-campus-night-full')
        .setDisplaySize(width, height)
        .setDepth(1);
      this.add.rectangle(width / 2, height / 2, width, height, 0x070d16, 0.36).setDepth(1.2);
    } else {
      this.add.rectangle(width / 2, height / 2, width, height, 0x0f1a28).setDepth(1);
    }

    // Framed Sunrise High School Crest Plaque (no floating mid-air brown pillars!) + single "ZombieDefend" title
    const schoolBannerGfx = this.add.graphics().setDepth(1.6);
    schoolBannerGfx.fillStyle(0x0c1e17, 0.95);
    schoolBannerGfx.fillRect(width / 2 - 266, 151, 532, 36);
    schoolBannerGfx.lineStyle(2.5, 0xffd54f, 0.96);
    schoolBannerGfx.strokeRect(width / 2 - 266, 151, 532, 36);
    schoolBannerGfx.fillStyle(0xffd54f, 0.95);
    for (const [rx, ry] of [
      [width / 2 - 258, 159],
      [width / 2 + 258, 159],
      [width / 2 - 258, 179],
      [width / 2 + 258, 179],
    ]) {
      schoolBannerGfx.fillCircle(rx, ry, 3);
    }

    const mainTitleTxt = this.add
      .text(width / 2, 68, 'ZombieDefend', {
        fontFamily: 'monospace, sans-serif',
        fontSize: '58px',
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#1a0e05',
        strokeThickness: 10,
      })
      .setOrigin(0.5)
      .setDepth(3);

    this.add
      .text(width / 2, 122, '校園喪屍爆發！學生們守住校門城牆，用蓄力水炮擊退喪屍大軍！', {
        fontFamily: 'sans-serif',
        fontSize: '16px',
        color: '#e0f7fa',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(3);

    this.add
      .text(width / 2, 170, '🏫 SUNRISE HIGH SCHOOL · 晨光中學防衛線', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#ffe082',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(3);

    // Compact visual 4-step quick-guide bar on the start screen
    this.add
      .rectangle(width / 2, 214, 760, 30, 0x0b1522, 0.86)
      .setStrokeStyle(1.5, 0x4fc3f7, 0.8)
      .setDepth(2.5);
    this.add
      .text(
        width / 2,
        214,
        '① 搖桿 / W·S / ↑·↓ 移動    ▶    ② 長按 FIRE / Space 蓄力 2-3秒    ▶    ③ 放開發射巨浪    ▶    ④ 守住校牆＆商店升級',
        {
          fontFamily: 'sans-serif',
          fontSize: '12.5px',
          color: '#b3e5fc',
          fontStyle: 'bold',
        }
      )
      .setOrigin(0.5)
      .setDepth(3);

    // Sit the main control card cleanly below the school header
    const cardY = Math.round(height * 0.65);
    addKitImage(this, width / 2, cardY, UI.dialog, { depth: 2 });

    // Dialog header is navy; replace duplicate game title with crisp stage-select header!
    addKitText(this, width / 2, cardY - 72, 'SELECT STAGE', {
      font: FONT_HUD,
      size: 26,
      depth: 4,
    });

    // Live animated Student Hero + all 4 cute baby pets cleanly spaced on the left campus lawn
    // (zero pet-on-head stacking, zero overlap with HOW TO PLAY or BADGES!)
    if (this.textures.exists('player-girl-idle') && this.add?.sprite) {
      const heroShadow = this.add.ellipse(196, 558, 76, 20, 0x000000, 0.42).setDepth(3);
      const heroSpr = this.add
        .sprite(196, 560, 'player-girl-idle', 0)
        .setOrigin(0.5, 1)
        .setScale(2.1)
        .setFlipX(true)
        .setDepth(4.2);
      if (this.anims?.exists?.('player-girl-idle')) heroSpr.play('player-girl-idle');
      this.tweens?.add?.({ targets: heroShadow, scaleX: 0.92, duration: 900, yoyo: true, repeat: -1 });
    }
    const crewSpecs = [
      // Fire Phoenix on far-left with warm flame aura so its Fire element reads unmistakably!
      { key: 'pet-phoenix-baby-idle', x: 66, y: 586, scale: 1.92, tint: 0xffd180, aura: 0xff6d00 },
      // Ice Panda right of Hero, cleanly clear of HOW TO PLAY button (x <= 284 < button left 328)
      { key: 'pet-panda-baby-idle', x: 278, y: 566, scale: 1.95, tint: null, aura: 0x80deea },
      // Thunder Lion front-right on the sidewalk
      { key: 'pet-lion-baby-idle', x: 244, y: 642, scale: 1.92, tint: null, aura: 0xffee58 },
    ];
    for (const c of crewSpecs) {
      if (!this.textures.exists(c.key) || !this.add?.sprite) continue;
      this.add.ellipse(c.x, c.y - 4, 52, 14, 0x000000, 0.36).setDepth(3);
      if (c.aura) {
        this.add.ellipse(c.x, c.y - 6, 58, 18, c.aura, c.key.includes('phoenix') ? 0.28 : 0.14).setDepth(3.1);
      }
      const sp = this.add
        .sprite(c.x, c.y, c.key, 0)
        .setOrigin(0.5, 1)
        .setScale(c.scale)
        .setFlipX(true)
        .setDepth(c.y > 600 ? 4.6 : 4.1);
      if (c.tint) sp.setTint?.(c.tint);
      if (this.anims?.exists?.(c.key)) sp.play(c.key);
      this.tweens?.add?.({
        targets: sp,
        y: c.y - 4,
        duration: 850 + Math.round(Math.random() * 250),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Baby Azure Dragon (小青龍) standing in its own clean front-left spot (never standing on Phoenix's head!)
    const dragonKey = this.textures.exists('pet-dragon-baby-idle') ? 'pet-dragon-baby-idle' : null;
    let titleDragon = null;
    if (dragonKey && this.add?.sprite) {
      const dx = 138;
      const dy = 636;
      const shadow = this.add.ellipse(dx, dy - 4, 60, 16, 0x000000, 0.38).setDepth(3);
      titleDragon = this.add
        .sprite(dx, dy, dragonKey)
        .setOrigin(0.5, 1)
        .setScale(2.05)
        .setFlipX(true)
        .setDepth(4.5);
      if (this.anims?.exists?.(dragonKey)) titleDragon.play(dragonKey);
      this.tweens?.add?.({
        targets: titleDragon,
        y: dy - 5,
        scaleY: 2.12,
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

    // Secret Easter Egg: hidden hit zone on the letter "Z" of the top "ZombieDefend" title!
    // Clicking "Z" 10 times triggers a beast roar and unlocks ALL 4 pets for Stage start!
    let zSecretClicks = 0;
    let zSecretUnlocked = false;
    const zOffsetX = mainTitleTxt?.width ? -mainTitleTxt.width / 2 + 22 : -184;
    const zZone = this.add
      .rectangle(width / 2 + zOffsetX, 68, 56, 62, 0x000000, 0.001)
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
    const modalBlocked = () => this._modalOpen || (this.time?.now || 0) < (this._modalClosedAt || 0);
    // Pets are now recruited in the Shop (no start-menu PetSelect screen).
    // Stage buttons & START launch directly into StageScene.
    const startStage = (stage) => {
      if (left || modalBlocked()) return;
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

    // Ten live stage buttons (1–10), with glowing gold highlight frame around the current progress stage!
    const slots = titleStageButtonFrames(width, height);
    const stageSlotByNum = new Map();
    for (const slot of slots.frames) {
      stageSlotByNum.set(slot.stage, slot);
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
    const activeSlot = stageSlotByNum.get(getDefaultStage()) || slots.frames[0];
    const stageHighlight = activeSlot
      ? this.add
          .rectangle(activeSlot.x, activeSlot.y, 56, 26, 0xffeb3b, 0.14)
          .setStrokeStyle(2.5, 0xffeb3b, 0.98)
          .setDepth(5)
      : null;
    if (stageHighlight && this.tweens?.add) {
      this.tweens.add({
        targets: stageHighlight,
        alpha: { from: 0.65, to: 1 },
        duration: 680,
        yoyo: true,
        repeat: -1,
      });
    }

    const startY = cardY + 96;
    this.add
      .text(width / 2, startY + 46, '電腦：W/S 或 ↑/↓ 移動・長按 Space 蓄力 2-3 秒放開發射', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(4);
    this.add
      .text(width / 2, startY + 66, '手機：左側搖桿移動・長按 FIRE 蓄力發射，守住校門圍牆！', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#b3e5fc',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(4);
    addKitImage(this, width / 2 - 100, startY, UI.ready, { depth: 4 });
    const btn = addParchmentButton(this, width / 2, startY, 'START', () => startStage(getDefaultStage()), {
      scale: 1.9,
      depth: 4,
    });
    // One-page illustrated tutorial button on the left of START
    addParchmentButton(this, width / 2 - 245, startY, 'HOW TO PLAY', () => {
      if (modalBlocked()) return;
      this.audio?.playUiClick();
      this._showTutorialModal();
    }, {
      scale: 1.75,
      fontSize: 12,
      depth: 4,
    });
    addParchmentButton(this, width / 2 + 245, startY, 'ENDLESS', () => {
      if (left || modalBlocked()) return;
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
    const statsLabel = addKitText(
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
      if (modalBlocked()) return;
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
    let resetArmed = false;
    addParchmentButton(this, width - 86, height - 28, 'RESET', () => {
      this.audio?.playUiClick();
      if (!resetArmed) {
        resetArmed = true;
        progressLabel?.setText?.('再按一次 RESET 確認清空全部紀錄');
        this.time?.delayedCall?.(3200, () => {
          if (resetArmed) {
            resetArmed = false;
            const curG = this.registry.get('gold') || 0;
            progressLabel?.setText?.(curG > 0 ? `SAVED GOLD ${curG}` : '');
          }
        });
        return;
      }
      resetArmed = false;
      const save = this.registry.get('saveManager');
      if (typeof save?.resetAllProgress === 'function') save.resetAllProgress();
      else save?.resetRunProgress?.();
      this.registry.set('gold', 0);
      this.registry.set('stage', 1);
      this.registry.set('ownedWeapons', []);
      this.registry.set('ownedPets', []);
      this.registry.set('weaponUpgrades', {});
      this.registry.set('perks', []);
      this.registry.set('shopItems', []);
      progressLabel?.setText?.('ALL DATA RESET');
      statsLabel?.setText?.(`🏆 0/${ACHIEVEMENTS.length}   ENDLESS 0s   COMBO 0`);
      const s1 = stageSlotByNum.get(1);
      if (s1 && stageHighlight) stageHighlight.setPosition(s1.x, s1.y);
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
    applyAudioSettingsToScene(this, { resumeContext: false });
    this.audio.startTitleBgm();

    // Visible Start Screen Audio Control Bar (SOUND ON / MUTED + Volume - / % / +) + M hotkey
    this._installTitleAudioControls(width);
    const onMuteKey = () => {
      toggleAudioMute(this);
      this._syncTitleAudioControls();
    };
    this.input.keyboard?.on('keydown-M', onMuteKey);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off?.('keydown-M', onMuteKey);
    });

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

    this.input.keyboard?.on('keydown-ENTER', () => startStage(getDefaultStage()));
    this.input.keyboard?.on('keydown-SPACE', () => startStage(getDefaultStage()));
    const digitCodes = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'ZERO'];
    digitCodes.forEach((code, index) => {
      this.input.keyboard?.on(`keydown-${code}`, () => {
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
   * Top-right visible Audio Control Bar on the Start Screen:
   * shows SOUND ON / MUTED status + instant volume -/+ controls without entering a stage.
   */
  _installTitleAudioControls(width) {
    if (!this.add?.rectangle || !this.add?.text) return;
    const barW = 326;
    const barH = 38;
    const cx = width - 20 - barW / 2;
    const cy = 32;
    const d = 18;

    this.add
      .rectangle(cx, cy, barW, barH, 0x0b1522, 0.92)
      .setStrokeStyle(1.8, 0x4fc3f7, 0.88)
      .setScrollFactor(0)
      .setDepth(d);

    const muteBtnW = 148;
    const muteBtnX = cx - barW / 2 + 8 + muteBtnW / 2;
    this._titleMuteBg = this.add
      .rectangle(muteBtnX, cy, muteBtnW, 28, 0x162b3a, 0.96)
      .setStrokeStyle(1.5, 0xffd54f, 0.95)
      .setScrollFactor(0)
      .setDepth(d + 1)
      .setInteractive({ useHandCursor: true });
    this._titleMuteTxt = this.add
      .text(muteBtnX, cy, '', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#ffe082',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 2);
    this._titleMuteBg.on('pointerdown', () => {
      toggleAudioMute(this);
      this._syncTitleAudioControls();
    });

    const volDownX = cx + 26;
    const volPctX = cx + 78;
    const volUpX = cx + 130;

    const volDownBg = this.add
      .rectangle(volDownX, cy, 32, 26, 0x182534, 0.96)
      .setStrokeStyle(1.5, 0x80deea, 0.95)
      .setScrollFactor(0)
      .setDepth(d + 1)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(volDownX, cy, '−', {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        color: '#80deea',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 2);
    volDownBg.on('pointerdown', () => {
      adjustAudioVolume(this, -0.1);
      this._syncTitleAudioControls();
    });

    this._titleVolTxt = this.add
      .text(volPctX, cy, '', {
        fontFamily: 'monospace, sans-serif',
        fontSize: '13px',
        color: '#e0f2f1',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 2);

    const volUpBg = this.add
      .rectangle(volUpX, cy, 32, 26, 0x182534, 0.96)
      .setStrokeStyle(1.5, 0x80deea, 0.95)
      .setScrollFactor(0)
      .setDepth(d + 1)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(volUpX, cy, '+', {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        color: '#80deea',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 2);
    volUpBg.on('pointerdown', () => {
      adjustAudioVolume(this, 0.1);
      this._syncTitleAudioControls();
    });

    this._syncTitleAudioControls();
  }

  _syncTitleAudioControls() {
    const { muted, volumePct } = getAudioSettings();
    this._titleMuteTxt?.setText?.(muted ? '🔇 MUTED [M]' : '🔊 SOUND ON [M]');
    this._titleMuteTxt?.setColor?.(muted ? '#ff8a80' : '#a5d6a7');
    this._titleMuteBg?.setStrokeStyle?.(1.5, muted ? 0xff8a80 : 0x69f0ae, 0.95);
    this._titleVolTxt?.setText?.(`${volumePct}%`);
  }

  /**
   * Add subtle living motion & elemental sparkles around the Hero and all 4 pets
   * on the Title screen so the whole squad feels alive.
   */
  _installTitleCrewMotion(titleDragon) {
    if (!this.add?.circle || !this.time?.addEvent || !this.tweens?.add) return;
    const spots = [
      // Hero subtle breathing aura + floating motes
      { x: 196, y: 490, r: 4, colors: [0x80deea, 0xffffff, 0xffe082], spreadX: 38, riseY: 28, dur: 1100 },
      // Phoenix warm flame crest embers (far-left)
      { x: 66, y: 548, r: 4.5, colors: [0xff5722, 0xff9800, 0xffeb3b], spreadX: 26, riseY: 36, dur: 720 },
      // Panda icy frost shimmer (right of Hero)
      { x: 278, y: 526, r: 3.5, colors: [0x80deea, 0xe0f7fa, 0xb2ebf2], spreadX: 24, riseY: 22, dur: 950 },
      // Lion electric sparks (front-right of Hero)
      { x: 244, y: 604, r: 3.5, colors: [0xffee58, 0xffca28, 0xffffff], spreadX: 26, riseY: 20, dur: 650 },
      // Baby Azure Dragon emerald/cyan wisps (front-left)
      { x: titleDragon?.x ?? 138, y: (titleDragon?.y ?? 636) - 42, r: 3.5, colors: [0x69f0ae, 0x4dd0e1, 0xb9f6ca], spreadX: 24, riseY: 26, dur: 860 },
    ];

    // Gentle breathing highlight halo behind Hero
    const heroGlow = this.add.ellipse(196, 515, 118, 170, 0x4fc3f7, 0.08).setDepth(2);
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

  /** P1: One-page illustrated tutorial modal for both desktop & mobile players. */
  _showTutorialModal() {
    if (this._modalOpen) return;
    this._modalOpen = true;
    const { width, height } = this.scale;
    const nodes = [];
    const d = 44;

    const bg = this.add.rectangle(width / 2, height / 2, width, height, 0x050910, 0.88)
      .setScrollFactor(0).setDepth(d).setInteractive();
    const panel = this.add.rectangle(width / 2, height / 2, 980, 560, 0x0e1824, 0.97)
      .setStrokeStyle(3, 0xffd54f, 1).setScrollFactor(0).setDepth(d + 1);
    const heading = this.add.text(width / 2, 122, '📖 HOW TO PLAY · 校園防衛戰玩法教學', {
      fontFamily: 'sans-serif', fontSize: '28px', color: '#ffe082', fontStyle: 'bold',
      stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 2);
    const sub = this.add.text(width / 2, 160, '守住晨光中學圍牆 90 秒並清光殘敵，過關即可選天賦＋逛商店變強！', {
      fontFamily: 'sans-serif', fontSize: '15px', color: '#80deea', fontStyle: 'bold',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 2);
    nodes.push(bg, panel, heading, sub);

    const cards = [
      {
        step: 'STEP 1 · 移動站位',
        icon: '🕹️  W / S   ↑ / ↓',
        color: 0x4fc3f7,
        accent: '#80deea',
        lines: '電腦：按 W / S 或 ↑ / ↓ 上下移動\n手機：拖曳左下角虛擬搖桿\n對準怪物走道，也能幫友方神獸補血！',
      },
      {
        step: 'STEP 2 · 按住蓄力 2–3 秒',
        icon: '⚡  HOLD FIRE / SPACE',
        color: 0xffd54f,
        accent: '#ffe082',
        lines: '電腦：按住 Space 鍵蓄力 2–3 秒\n手機：按住右下角 FIRE 按鈕蓄力\n觀察 FIRE 上方蓄力條：藍 → 金 → 紅滿格！',
      },
      {
        step: 'STEP 3 · 放開轟出巨浪',
        icon: '🌊  RELEASE TO SHOOT',
        color: 0xff7043,
        accent: '#ffab91',
        lines: '短按連射水彈，蓄滿放開射出穿透巨浪\n可震碎防暴護盾、引爆場中紅油桶炸飛怪群\n水砲射過友方神獸還會補血＋加速 35%！',
      },
      {
        step: 'STEP 4 · 守牆・選天賦・逛商店',
        icon: '🏫  DEFEND & UPGRADE',
        color: 0x69f0ae,
        accent: '#a5d6a7',
        lines: '左上角 ❤ 紅心血條＝校門城牆血量\n按 P 或 Esc 可隨時暫停／調整音量\n過關三選一戰術天賦，進商店買槍、修牆、招神獸！',
      },
    ];

    const cardW = 440;
    const cardH = 162;
    const gapX = 28;
    const gapY = 22;
    const startX = width / 2 - (cardW + gapX) / 2;
    const startY = 278;

    cards.forEach((c, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = startX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const box = this.add.rectangle(cx, cy, cardW, cardH, 0x132233, 0.96)
        .setStrokeStyle(2.5, c.color, 0.95).setScrollFactor(0).setDepth(d + 2);
      const pill = this.add.rectangle(cx, cy - 52, cardW - 28, 30, 0x09131d, 0.92)
        .setStrokeStyle(1.5, c.color, 0.8).setScrollFactor(0).setDepth(d + 3);
      const tStep = this.add.text(cx - cardW / 2 + 24, cy - 52, c.step, {
        fontFamily: 'sans-serif', fontSize: '15px', color: c.accent, fontStyle: 'bold',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(d + 4);
      const tIcon = this.add.text(cx + cardW / 2 - 24, cy - 52, c.icon, {
        fontFamily: 'monospace, sans-serif', fontSize: '13px', color: '#ffffff', fontStyle: 'bold',
      }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(d + 4);
      const tBody = this.add.text(cx - cardW / 2 + 24, cy + 16, c.lines, {
        fontFamily: 'sans-serif', fontSize: '14px', color: '#e0f2f1', lineSpacing: 7,
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(d + 4);
      nodes.push(box, pill, tStep, tIcon, tBody);
    });

    const closeBtn = addParchmentButton(this, width / 2, height - 114, 'GOT IT!', () => {
      this.audio?.playUiClick();
      for (const n of nodes) {
        try { n?.destroy?.(); } catch (_) {}
      }
      closeBtn?.destroy?.();
      this._modalOpen = false;
      this._modalClosedAt = (this.time?.now || 0) + 180;
    }, { scale: 1.85, depth: d + 5 });
  }

  /** P2 Achievements & Personal Records modal on TitleScene. */
  _showAchievementsModal() {
    if (this._modalOpen) return;
    this._modalOpen = true;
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
      this._modalOpen = false;
      this._modalClosedAt = (this.time?.now || 0) + 180;
    }, { scale: 1.8, depth: d + 3 });
  }
}
