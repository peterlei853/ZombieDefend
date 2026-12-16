import { WaveManager } from '../systems/WaveManager.js';
import { Barricade } from '../entities/Barricade.js';
import { applyHpBarDensity, Zombie } from '../entities/Zombie.js';
import { DefenderGroup } from '../entities/Defender.js';
import {
  BARRICADE_MAX_HP,
  GAME_WIDTH,
  GAME_HEIGHT,
  STAGE_DURATION,
  WAVE_DEFS,
} from '../data/waves.js';
import { APP_VERSION, debugPetSkillEnabled, demoEnemyId, demoWeaponId, enemyFeelEnabled, forceDeathMode, forceHurtEnabled, forceTireEnabled, petHurtDebugRequested, petLowHpDebugRequested, showZombieHpEnabled } from '../data/GameConfig.js';
import { playerCombatHudLabel, playerCombatStats } from '../data/playerCombat.js';
import {
  NARRATION,
  nurseWaveFromDefs,
  wallInDanger,
  waveCallout,
} from '../data/narrationCopy.js';
import { clampStage, PLAYABLE_STAGE_CAP } from '../data/stageRoster.js';
import { readSelectedPetId, readSelectedPetSpriteKey } from '../data/SaveManager.js';
import { PET_SELECT_ROSTER, isOpeningPetId, spriteKeyForPet } from '../data/petSelectRoster.js';
import { holdBareHandsRest } from '../assets/heroDeploy.js';
import {
  BRUTE_SHOCK_KEY,
  bruteShockHandPoint,
  bruteShockOrigin,
  enemySkillStrips,
  feelAttackHitFrame,
  feelHitDamage,
  feelSkillSelection,
  phaserIndexForCatalogFrame,
} from '../data/enemyShowcase.js';
import { FEEL_HIT_FLASH_MS, feelImpactDirX, playFeelImpact, playFeelWaveFx } from '../systems/feelImpact.js';
import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  HORIZON_Y,
  HUD_DEPTH,
  depthBands,
  cameraScrollX,
  zombieSpawnWorldX,
  laneCenters,
  takeEvenLaneY,
  grassYMin,
  grassYMax,
  barricadeXAtY,
  groundEdgesAtY,
  layoutPx,
} from '../systems/DepthView.js';
import { DAMAGE_COLORS, showDamageText } from '../ui/damageText.js';
import { createNarrationToast } from '../ui/NarrationToast.js';
import { VirtualControls } from '../ui/VirtualControls.js';
import {
  FONT_GOLD,
  FONT_HUD,
  FONT_INK,
  FONT_TINY,
  INK_TINT,
  RUKU_UI,
  UI,
  KitHpBar,
  addKitImage,
  addKitText,
  addParchmentButton,
  showKitBanner,
} from '../ui/uiKit.js';
import { preloadPlayerAssets, registerPlayerAnims } from '../assets/playerSprites.js';
import { preloadZombieAssets, registerZombieAnims } from '../assets/zombieSprites.js';
import { createLibraryAnims, preloadLibrary, stageLibraryCategories } from '../assets/libraryAssets.js';
import { drawCampusFill } from '../assets/campusFill.js';
import { drawCampusBackdrop, drawExtraM2Sky, drawPixellabSky, drawSchoolCampusDetails } from '../assets/stageBackdrop.js';
import { PIXELLAB_KEYS } from '../assets/pixellabImported.js';
import { tickHitlag } from '../systems/combatJuice.js';
import { preloadGameAudio, SoundManager } from '../systems/SoundManager.js';
import { libraryAsset, playLibraryFx } from '../assets/libraryAssets.js';
import { spritesTouchAnyFrame } from '../systems/pixelTouch.js';
import { pickPetTarget } from '../systems/ZombieAggro.js';
import { ExpOrbManager } from '../systems/ExpOrbManager.js';
import { LootDropManager } from '../systems/LootDropManager.js';
import { BreakablePropManager } from '../systems/BreakablePropManager.js';
import { PetEvolve, T2_COST, T3_COST } from '../systems/PetEvolve.js';
import { PetDeployButton } from '../ui/PetDeployButton.js';
import { WeaponHotbar } from '../ui/WeaponHotbar.js';
import { ComboFeverHud } from '../systems/ComboFeverHud.js';
import { BossHazardSystem } from '../systems/BossHazardSystem.js';
import { playPauseToggle, playShopDeny, playShopPurchase } from '../systems/ArcadeSynthSfx.js';
import {
  adjustAudioVolume,
  applyAudioSettingsToScene,
  getAudioSettings,
  toggleAudioMute,
} from '../systems/AudioSettings.js';
import { achievementById, computeStageRank } from '../data/achievements.js';
import {
  heroAttackPower,
  heroAttackSpeedMult,
  heroCritBonus,
  shopAegisRegenPerSec,
  shopAegisShieldMax,
  shopBonusWallHp,
  shopWallDamageMult,
} from '../data/shopList.js';
import { separateFootprints } from '../systems/footprints.js';
import { VocalAmbience } from '../systems/vocalAmbience.js';
import { debugBgmEnabled } from '../debugBgm.js';
import { debugExpEnabled, grantDebugExp } from '../debugExp.js';
import { OWNED_WEAPON_ORDER, WEAPON_TRAITS, resolveOwnedWeapons } from '../assets/heroDeploy.js';
import { applyZombieRoleToSpawn } from '../data/zombieRoles.js';
import { computePerkModifiers } from '../data/roguelikePerks.js';

/**
 * Stage combat vertical slice — 2.5D side strip.
 *
 * Camera scrolls X only; Y is the depth/lane axis (DepthView).
 * Barricade follows the slanted grass right edge; player Y-moves in safe zone.
 *
 * Win:  timer ≥ 90s AND no zombies remain → ShopScene
 * Lose: barricade HP ≤ 0 → Game Over overlay (retry)
 *
 * `?debugBgm=1` (or `?debug=1`): V or the DEBUG CLEAR chip calls the same win path.
 * `?debugExp=1`: E or the DEBUG EXP chip grants tier 2, then tier 3. U or the
 * DEBUG ULT chip tops a field pet up to tier 3 and plays the letterbox now.
 * Off, E and U do nothing.
 * `?petHurt=1` or H still plays one hurt sequence. `?petLowHp=1` or L drops
 * every field pet under 30% HP so the bar pulses and Recall! floats once.
 * `?debugPetSkill=1`: keys 0/1/2, or the BABY / YOUNG / ANCIENT chips, force
 * the current pet's form skill. The hint reads "0/1/2 = force skill".
 * The flags are independent.
 * `?weapon=<id>` (water, sling, bubble, lightning, frost, flame) boots
 * this run with only that gun. SPACE stays on it. The list is registry
 * memory for the page load, not a save write. `?weapon=water` and
 * `?weapon=sling` keep the single-gun fence immerse. Without that
 * query the stage places six mounts, one weapon each, top to bottom.
 * `?enemy=<id>` spawns only that catalog enemy in front of the fence
 * and skips the wave queue. `?feel=1` with that id arms keys 1/2/3/4/R
 * (and the matching chips) for ranged hit, hurt, skill, melee, and reset.
 * Key 1 and key 4 share a 40ms hitstop, white flash, and a 2px X
 * knockback. Brute (`noHurtKnockback`) skips that shove and stays planted.
 * Key 4 also sprays impact sparks, plays the hurt sheet, and
 * plays `fx-slash-ninja` at the body center and `sfx-slash-ninja`.
 * Key 1 does not spray sparks and does not play the hurt sheet (its
 * first frame bakes a yellow crescent on the right of the body).
 * Keys 5–9 only preview this wave's catalog sheets (`fx-slash-enemy-red`,
 * `fx-slash-ally-white`, `fx-slash-dot`, `fx-hit-fire`, `fx-hit-water`)
 * at the chest. Ally-white and the DoT use NORMAL blend.
 * Keys 8 and 9 play the 4×24 bullet hits as drawn (left → right, 8 fps).
 * Those previews do not deal damage. Key 5 plays `sfx-slash-enemy`,
 * key 6 plays `sfx-slash-ally`, key 7 plays the cataloged `sfx-slash-dot`
 * default, key 8 plays `sfx-hit-fire`, and key 9 plays `sfx-hit-water`.
 * Those cues are feel-booth previews only.
 * Key 2 plays the attack strip in place, then `player-girl-hurt` and the
 * hurt cue about 80% through that strip. Feel without a known enemy does nothing.
 * Gold, saves, barricade HP, and the wave tables stay put. The camera
 * does not shake.
 */

/**
 * Demo-only `?pet=phoenix|panda|lion|dragon`. Does not write SaveManager.
 * A saved pick still wins.
 * @returns {string|null}
 */
function demoPetQuery() {
  try {
    const id = new URLSearchParams(globalThis.location?.search || '').get('pet');
    return isOpeningPetId(id) ? id : null;
  } catch (_) {
    return null;
  }
}

export default class StageScene extends Phaser.Scene {
  constructor() {
    super('StageScene');
  }

  init(data) {
    this.stage = clampStage(data?.stage ?? this.registry.get('stage') ?? 1);
    this.endless = !!data?.endless;
    this.playerCombat = playerCombatStats();
    // Purse for this attempt. Boot and Shop pass the gold the run starts
    // with. Kills add on top. Retry restores this value so a failed attempt
    // cannot farm gold. Stage does not call setSelectedPetId. A missing
    // pick fields phoenix for this run only.
    this.runStartGold = data?.gold ?? this.registry.get('gold') ?? 0;
    this.gold = this.runStartGold;
    this.characterId = data?.characterId ?? this.registry.get('characterId') ?? 'default';
    const save = this.registry.get('saveManager');
    const passedPet = isOpeningPetId(data?.selectedPetId) ? data.selectedPetId : null;
    const savedPet = readSelectedPetId(this.registry);
    const queryPet = demoPetQuery();
    this.selectedPetId = passedPet || savedPet || queryPet || 'phoenix';
    const managerId = typeof save?.getSelectedPetId === 'function' ? save.getSelectedPetId() : save?.selectedPetId;
    const managerSprite = this.selectedPetId === managerId && typeof save?.getSelectedPetSpriteKey === 'function'
      ? save.getSelectedPetSpriteKey()
      : null;
    const registrySprite = this.selectedPetId === this.registry.get('selectedPetId')
      ? readSelectedPetSpriteKey(this.registry)
      : null;
    this.selectedPetSpriteKey = managerSprite || registrySprite || spriteKeyForPet(this.selectedPetId);

    const carried = Array.isArray(data?.ownedWeapons)
      ? data.ownedWeapons.slice()
      : this.registry.get('ownedWeapons') || [];
    // Stage 1 playtest deploys all six guns unless ?weapon=<id> is set.
    // That id is this run only. It is not written to MockDB or localStorage.
    this.weaponImmerse = demoWeaponId();
    this.demoEnemyId = demoEnemyId();
    this.enemyFeel = enemyFeelEnabled();
    this.showZombieHp = showZombieHpEnabled();
    this._showcase = null;
    this._feelSkillCursor = 0;
    this.ownedWeapons = resolveOwnedWeapons(this.stage, carried, this.weaponImmerse);
    const seedPets = Array.isArray(data?.ownedPets)
      ? data.ownedPets
      : this.registry.get('ownedPets');
    this.ownedPets = Array.isArray(seedPets) ? [...new Set(seedPets)] : [];
    this.weaponUpgrades = { ...(data?.upgrades || this.registry.get('weaponUpgrades') || {}) };
    this.perks = Array.isArray(data?.perks)
      ? data.perks.slice()
      : (this.registry.get('perks') || []).slice();
    this.perkMods = computePerkModifiers(this.perks);
    this.hyperBuffMs = 0;

    if (!this.endless) this.registry.set('stage', this.stage);
    this.registry.set('gold', this.gold);
    this.registry.set('characterId', this.characterId);
    if (passedPet || savedPet || queryPet) {
      this.registry.set('selectedPetId', this.selectedPetId);
      this.registry.set('selectedPetSpriteKey', this.selectedPetSpriteKey);
    }
    this.registry.set('ownedWeapons', this.ownedWeapons);
    this.registry.set('ownedPets', this.ownedPets);
    this.registry.set('weaponUpgrades', this.weaponUpgrades);
    this.registry.set('perks', this.perks);

    this.ended = false;
    this._paused = false;
    this._pauseNodes = [];
    this._stage2DeferredSpawns = [];
    this._wallCrackPlayed = false;
    /** Opening tip swallows pathing until it is dismissed or the hold ends. */
    this._tipLocksMove = false;
    this._moveSuppressUntil = 0;
    /** @type {Zombie[]} */
    this.zombies = [];
    /** Shuffled lane cycle so spawns spread across every guide before repeating. */
    this._laneCycle = { order: [] };
    this._roleKillGold = 0;
    this._clownSpawned = false;
    this._clownTriggerSec = !this.demoEnemyId && this.stage >= 2 ? 36 + ((this.stage * 5) % 14) : null;
    // Stage 3 & 4 unstoppable Brute elites + Stage 3 Steel-Balam mid-boss!
    this._bruteTriggers = !this.demoEnemyId && (this.stage === 3 || this.stage === 4) ? [30, 66] : [];
    this._steelBossState = !this.demoEnemyId && this.stage === 3 ? 'pending' : 'done';
    // Stage 5 Boss reinforcement waves while Lava-Balon is alive (makes Stage 5 a true final wall!)
    this._stage5ReinforceTriggers = !this.demoEnemyId && !this.endless && this.stage === 5 ? [38, 58, 78] : [];
    // Endless Survival mode state (infinite escalating waves + boss every 55s + weapon airdrop every 25s)
    this._endlessElapsed = 0;
    this._endlessSpawnAcc = 0;
    this._endlessNextBossSec = 55;
    this._endlessNextAirdropSec = 25;
    this._endlessBgIndex = 0;
    this._endlessNextBgSec = 45;
    this._endlessRepairCost = 380;
    this._endlessUpgradeCost = 520;
    this._endlessUpgradeCount = 0;
    this._pixellabSkyImg = null;
    this._finalStandAnnounced = false;
  }

  preload() {
    // BootScene loads these first; this covers a direct Stage start / retry
    // after a cache miss without re-queueing keys that already exist.
    // Stage 5 needs Balun's sheets. A normal stage still skips bosses.
    const categories = stageLibraryCategories();
    if ((this.stage >= 3 || this.endless) && !categories.includes('bosses')) categories.push('bosses');
    preloadLibrary(this, { categories });
    preloadPlayerAssets(this);
    preloadZombieAssets(this);
    // Ear-preview charge cues ride this queue with the rest of the stage beds.
    preloadGameAudio(this);
  }

  create() {
    this.audio = new SoundManager(this);
    this.events.once('shutdown', () => {
      this.audio?.dispose();
      this.audio = null;
    });

    createLibraryAnims(this);
    registerPlayerAnims(this);
    registerZombieAnims(this);
    this._drawWorld();

    // Frame camera on slanted barricade at mid-grass Y (shared DepthView helpers)
    const midY = (grassYMin() + grassYMax()) / 2;
    const barricadeFocusX = barricadeXAtY(midY);
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    cam.setScroll(cameraScrollX(barricadeFocusX), 0);

    this.barricade = new Barricade(this, {
      maxHp: BARRICADE_MAX_HP + (this.perkMods?.wallBonusHp || 0) + shopBonusWallHp(this.weaponUpgrades),
      hideHudBar: true,
    });
    // Top 4: Regenerating Aegis Energy Shield from Shop (`wallRepair`)
    this.aegisShieldMax = shopAegisShieldMax(this.weaponUpgrades);
    this.aegisShield = this.aegisShieldMax;
    this.aegisOutCombatSec = 0;
    // Only the water gun floats in front of the girl. No racks, cradles, or other guns.
    this.fenceMounts = null;
    this.waterMounts = null;
    this.slingMounts = null;

    this.defenders = new DefenderGroup(this, {
      ownedWeapons: this.ownedWeapons,
      upgrades: this.weaponUpgrades,
      waterMounts: this.waterMounts,
      slingMounts: this.slingMounts,
      fenceMounts: this.fenceMounts,
    });
    this.petEvolve = new PetEvolve(this);
    this.expOrbs = new ExpOrbManager(this, this.petEvolve);
    this.lootDrops = new LootDropManager(this);
    this.breakableProps = new BreakablePropManager(this);
    if (!this.demoEnemyId) {
      this.breakableProps.spawnForStage(this.stage, {
        extraBarrels: this.perkMods?.extraBarrels || 0,
        barrelDmgMult: this.perkMods?.barrelDmgMult || 1,
      });
    }
    this.defenders.petCombat?.setEvolve?.(this.petEvolve);

    // Solo arena keeps the wave tables on disk and simply does not queue them.
    this.waveManager = this.demoEnemyId
      ? new WaveManager({ stage: this.stage, waveDefs: [] })
      : new WaveManager({ stage: this.stage });

    this._buildHud();

    // SPACE and SWAP shoot. Each release before 1.8s fires one L1.
    // Holding charges L2 at 1.8s and L3 at 4s. A gap under 120ms keeps
    // the charge only after L2 is already reached.
    // Q still cycles the highlighted gun when the stage is not locked to water.
    const keyboard = this.input.keyboard;
    if (keyboard) {
      const boundKeys = [];
      this._spaceKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      keyboard.addCapture(Phaser.Input.Keyboard.KeyCodes.SPACE);
      // A click or SPACE that rises before update still counts as a press.
      this._spaceDownEdge = false;
      const onSpaceDown = () => {
        this._spaceDownEdge = true;
      };
      this._spaceKey.on('down', onSpaceDown);
      boundKeys.push([this._spaceKey, onSpaceDown]);

      this._cycleKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
      const onCycleDown = () => {
        if (!this._paused) this._toggleWeapon();
      };
      this._cycleKey.on('down', onCycleDown);
      boundKeys.push([this._cycleKey, onCycleDown]);

      // P0: P and Esc keys toggle Pause Menu cleanly; M toggles Mute everywhere (active & paused!)
      const pauseKeyP = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.P);
      const pauseKeyEsc = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      const onPauseToggle = () => this._togglePause();
      pauseKeyP.on('down', onPauseToggle);
      pauseKeyEsc.on('down', onPauseToggle);
      boundKeys.push([pauseKeyP, onPauseToggle], [pauseKeyEsc, onPauseToggle]);

      const muteKeyM = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.M);
      const onMuteKey = () => this._toggleMute();
      muteKeyM.on('down', onMuteKey);
      boundKeys.push([muteKeyM, onMuteKey]);

      // Top 8: Endless Mode tactical field supply hotkeys ([R] Repair/Shield, [B] Firepower Airdrop)
      if (this.endless && !this.enemyFeel) {
        const keyR = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);
        const onSupplyR = () => {
          if (!this._paused && !this.ended) this._buyEndlessRepair();
        };
        keyR.on('down', onSupplyR);
        boundKeys.push([keyR, onSupplyR]);

        const keyB = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.B);
        const onSupplyB = () => {
          if (!this._paused && !this.ended) this._buyEndlessUpgrade();
        };
        keyB.on('down', onSupplyB);
        boundKeys.push([keyB, onSupplyB]);
      }

      // Number keys 1–6 select each weapon slot directly on the horizontal hotbar
      const numCodes = [
        Phaser.Input.Keyboard.KeyCodes.ONE,
        Phaser.Input.Keyboard.KeyCodes.TWO,
        Phaser.Input.Keyboard.KeyCodes.THREE,
        Phaser.Input.Keyboard.KeyCodes.FOUR,
        Phaser.Input.Keyboard.KeyCodes.FIVE,
        Phaser.Input.Keyboard.KeyCodes.SIX,
      ];
      numCodes.forEach((code, idx) => {
        if (code == null) return;
        const k = keyboard.addKey(code);
        const onNum = () => this._selectWeaponSlot(idx);
        k.on('down', onNum);
        boundKeys.push([k, onNum]);
      });

      // Debug-only keys: strictly gated behind URL query flags so live play cannot misfire.
      if (petHurtDebugRequested()) {
        this._hurtKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.H);
        const onHurtDown = () => this._debugPetHurt();
        this._hurtKey.on('down', onHurtDown);
        boundKeys.push([this._hurtKey, onHurtDown]);
      }
      if (petLowHpDebugRequested()) {
        this._lowHpKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.L);
        const onLowHpDown = () => this._debugPetLowHp();
        this._lowHpKey.on('down', onLowHpDown);
        boundKeys.push([this._lowHpKey, onLowHpDown]);
      }
      this.events.once('shutdown', () => {
        for (const [k, fn] of boundKeys) k?.off?.('down', fn);
      });
    }
    if (petHurtDebugRequested()) {
      this.time.delayedCall(400, () => this._debugPetHurt());
    }
    if (petLowHpDebugRequested()) {
      this.time.delayedCall(400, () => this._debugPetLowHp());
    }
    if (debugBgmEnabled()) {
      this._installDebugClear();
    }
    if (debugExpEnabled()) {
      this._installDebugExp();
      this._installDebugUlt();
    }
    if (debugPetSkillEnabled()) {
      this._installDebugPetSkill();
    }
    if (this.demoEnemyId) {
      this._spawnShowcaseEnemy();
    }
    if (this.enemyFeel) {
      this._installEnemyFeel();
      this._armFeelPreview();
    }

    this.touchControls = new VirtualControls(this);
    this.defenders.touchControls = this.touchControls;
    this.vocals = new VocalAmbience();
    this.petHud = this.ownedPets.length > 0
      ? new PetDeployButton(this, {
          petId: this.ownedPets[0],
          petIds: this.ownedPets,
          views: () => this.defenders.petCombat?.portraitViews() || [],
          onToggle: () => {},
        })
      : null;
    this.weaponHotbar = new WeaponHotbar(this, {
      ownedWeapons: this.ownedWeapons,
      upgrades: this.weaponUpgrades,
      activeSubId: this.defenders?.subWeaponId || null,
      onSelect: (_id, idx) => this._selectWeaponSlot(idx),
    });
    this.comboHud = new ComboFeverHud(this);
    this.bossHazards = new BossHazardSystem(this);
    // Auto-deploy ALL pets purchased in the Shop (or unlocked via Z secret) right at stage start!
    if (!this.demoEnemyId && !this.enemyFeel && this.ownedPets.length > 0) {
      for (const petId of this.ownedPets) {
        this.defenders?.summonPetById?.(petId, this.zombies);
      }
    }
    this.events.once('shutdown', () => {
      this._setPaused(false, { silent: true });
      this.petHud?.destroy();
      this.petHud = null;
      this.weaponHotbar?.destroy();
      this.weaponHotbar = null;
      this.comboHud?.destroy();
      this.comboHud = null;
      this.bossHazards?.destroy();
      this.bossHazards = null;
      this.expOrbs?.clearAll();
      this.lootDrops?.clearAll();
      this.breakableProps?.clearAll();
      this.petEvolve?.resetStage();
      this.defenders?.destroy();
      this.defenders = null;
    });
    applyAudioSettingsToScene(this, { resumeContext: false });
    this.audio.startStageBgm();

    // Story barks stay off the feel booth and the solo enemy arena.
    // The strip does not take a hit target and does not lock the lane.
    this._narrationLive = !this.demoEnemyId && !this.enemyFeel;
    this._narration = this._narrationLive ? createNarrationToast(this) : null;
    this._nurseWave = this._narrationLive ? nurseWaveFromDefs(this.waveManager?.waveDefs) : null;
    if (this._narration) this._narration.once('open', NARRATION.stageOpen);
  }

  /**
   * Same clear as a real win: stop `bgm-stage`, play `bgm-victory`, hold ~1.5s,
   * then ShopScene starts `bgm-shop`. Gold, saves, and the 90s timer stay put.
   */
  _installDebugClear() {
    const fire = () => this._onWin();
    const keyboard = this.input.keyboard;
    if (keyboard) {
      const onDown = () => fire();
      this._debugClearKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.V);
      this._debugClearKey.on('down', onDown);
      this.events.once('shutdown', () => {
        this._debugClearKey?.off('down', onDown);
      });
    }

    const x = GAME_WIDTH / 2;
    const y = GAME_HEIGHT - 150;
    const depth = HUD_DEPTH + 50;
    const hit = this.add
      .rectangle(x, y, 168, 28, 0x1a1208, 0.82)
      .setScrollFactor(0)
      .setDepth(depth)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerup', fire);
    addKitText(this, x, y, 'V  DEBUG CLEAR', {
      system: true,
      size: 13,
      color: '#ffd27a',
      depth: depth + 1,
    });
  }

  /**
   * ?debugExp=1 only. E grants enough EXP for tier 2, then tier 3, on field
   * pets (or every pet when none are out). Orb yield is unchanged.
   */
  _installDebugExp() {
    const fire = () => {
      if (this.ended || !debugExpEnabled()) return;
      const field = this.defenders?.petCombat?.fieldPets?.() || [];
      const ids = field.map((pet) => pet.id).filter(Boolean);
      grantDebugExp(this.petEvolve, ids);
    };
    const keyboard = this.input.keyboard;
    if (keyboard) {
      const onDown = () => fire();
      this._debugExpKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      this._debugExpKey.on('down', onDown);
      this.events.once('shutdown', () => {
        this._debugExpKey?.off('down', onDown);
      });
    }

    const x = GAME_WIDTH / 2;
    const y = GAME_HEIGHT - (debugBgmEnabled() ? 186 : 150);
    const depth = HUD_DEPTH + 50;
    const hit = this.add
      .rectangle(x, y, 168, 28, 0x1a1208, 0.82)
      .setScrollFactor(0)
      .setDepth(depth)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerup', fire);
    addKitText(this, x, y, 'E  DEBUG EXP', {
      system: true,
      size: 13,
      color: '#9aecff',
      depth: depth + 1,
    });
  }

  /**
   * ?debugExp=1 only. U summons a pet if the lane is empty, grants the
   * rest of the 120 EXP the ult needs, and plays the letterbox immediately.
   * E still only grants the next tier. The ult also auto-casts once S3 is
   * ready; U skips that wait.
   */
  _installDebugUlt() {
    const fire = () => this._debugUlt();
    const keyboard = this.input.keyboard;
    if (keyboard) {
      const onDown = () => fire();
      this._debugUltKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.U);
      this._debugUltKey.on('down', onDown);
      this.events.once('shutdown', () => {
        this._debugUltKey?.off('down', onDown);
      });
    }

    const x = GAME_WIDTH / 2;
    const y = GAME_HEIGHT - (debugBgmEnabled() ? 222 : 186);
    const depth = HUD_DEPTH + 50;
    const hit = this.add
      .rectangle(x, y, 168, 28, 0x1a1208, 0.82)
      .setScrollFactor(0)
      .setDepth(depth)
      .setInteractive({ useHandCursor: true });
    hit.on('pointerup', fire);
    addKitText(this, x, y, 'U  DEBUG ULT', {
      system: true,
      size: 13,
      color: '#ffd2a8',
      depth: depth + 1,
    });
  }

  /**
   * `?debugPetSkill=1` only. 0 / 1 / 2 force the current pet's baby, young,
   * and ancient cast. The chips do the same thing.
   */
  _installDebugPetSkill() {
    const combat = this.defenders?.petCombat;
    if (combat) combat.debugSkills = true;
    const fire = (orb) => {
      if (this.ended || !debugPetSkillEnabled()) return;
      const player = this.defenders?.player;
      const anchor = player ? { x: player.x, y: player.y } : null;
      const ok = this.defenders?.petCombat?.forceSkill?.(orb, anchor);
      if (!ok || !this._debugSkillHint?.setText) return;
      const last = this.defenders?.petCombat?.lastForcedSkill;
      this._debugSkillHint.setText(last ? `0/1/2 = force skill  ${last}` : '0/1/2 = force skill');
    };
    const keyboard = this.input.keyboard;
    if (keyboard) {
      const codes = [
        [Phaser.Input.Keyboard.KeyCodes.ZERO, Phaser.Input.Keyboard.KeyCodes.NUMPAD_ZERO, 0],
        [Phaser.Input.Keyboard.KeyCodes.ONE, Phaser.Input.Keyboard.KeyCodes.NUMPAD_ONE, 1],
        [Phaser.Input.Keyboard.KeyCodes.TWO, Phaser.Input.Keyboard.KeyCodes.NUMPAD_TWO, 2],
      ];
      const bound = [];
      for (const [code, pad, orb] of codes) {
        const onDown = () => fire(orb);
        const key = keyboard.addKey(code);
        const num = keyboard.addKey(pad);
        key.on('down', onDown);
        num.on('down', onDown);
        bound.push([key, onDown], [num, onDown]);
      }
      this.events.once('shutdown', () => {
        for (const [key, onDown] of bound) key.off('down', onDown);
      });
    }

    const depth = HUD_DEPTH + 50;
    const hintY = GAME_HEIGHT - 72;
    this._debugSkillHint = addKitText(this, GAME_WIDTH / 2, hintY, '0/1/2 = force skill', {
      system: true,
      size: 14,
      color: '#ffe7a0',
      depth: depth + 1,
    });
    const labels = ['0 BABY', '1 YOUNG', '2 ANCIENT'];
    const gap = 136;
    const origin = GAME_WIDTH / 2 - gap;
    const y = GAME_HEIGHT - 38;
    labels.forEach((label, orb) => {
      const x = origin + orb * gap;
      const hit = this.add
        .rectangle(x, y, 124, 28, 0x1a1208, 0.82)
        .setScrollFactor(0)
        .setDepth(depth)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerup', () => fire(orb));
      addKitText(this, x, y, label, {
        system: true,
        size: 13,
        color: '#ffe7a0',
        depth: depth + 1,
      });
    });
  }

  /**
   * `?feel=1` with a known `?enemy=`. 1 is a ranged hit, 2 plays their
   * attack and the hero hurt on the attack hit frame, 3 plays the skill
   * strip (brute skill 1 is only the ground smash), 4 is a melee hit that plays `fx-slash-ninja` at the body center with `sfx-slash-ninja`, R respawns.
   * Keys 5–9 preview catalog FX only (no damage). Key 5 plays
   * `sfx-slash-enemy`, key 6 plays `sfx-slash-ally`, key 7 plays
   * `sfx-slash-dot`, key 8 plays `sfx-hit-fire`, and key 9 plays
   * `sfx-hit-water`. Weapons stay quiet
   * so the booth is the only thing that lands a blow.
   */
  _installEnemyFeel() {
    const fire = (action) => {
      if (this.ended || !this.enemyFeel) return;
      if (action === 'hit') this._feelHit();
      else if (action === 'hurt') this._feelHurt();
      else if (action === 'skill') this._feelSkill();
      else if (action === 'melee') this._feelMelee();
      else if (action === 'reset') this._feelReset();
      else if (action === 'tire') this._feelTire();
      else if (action === 'hurtgate') this._feelHurtGate();
      else if (action === 'crit') this._feelCritKill();
      else if (action === 'l3') this._feelL3Kill();
      else if (action === 'deathwalk' || action === 'normal01' || action === 'normal02') {
        this._feelDeathSample(action);
      }
      else if (action.startsWith('wave:')) this._feelWave(action.slice(5));
    };
    const keyboard = this.input.keyboard;
    if (keyboard) {
      const codes = [
        [Phaser.Input.Keyboard.KeyCodes.ONE, Phaser.Input.Keyboard.KeyCodes.NUMPAD_ONE, 'hit'],
        [Phaser.Input.Keyboard.KeyCodes.TWO, Phaser.Input.Keyboard.KeyCodes.NUMPAD_TWO, 'hurt'],
        [Phaser.Input.Keyboard.KeyCodes.THREE, Phaser.Input.Keyboard.KeyCodes.NUMPAD_THREE, 'skill'],
        [Phaser.Input.Keyboard.KeyCodes.FOUR, Phaser.Input.Keyboard.KeyCodes.NUMPAD_FOUR, 'melee'],
        [Phaser.Input.Keyboard.KeyCodes.FIVE, Phaser.Input.Keyboard.KeyCodes.NUMPAD_FIVE, 'wave:enemy-red'],
        [Phaser.Input.Keyboard.KeyCodes.SIX, Phaser.Input.Keyboard.KeyCodes.NUMPAD_SIX, 'wave:ally-white'],
        [Phaser.Input.Keyboard.KeyCodes.SEVEN, Phaser.Input.Keyboard.KeyCodes.NUMPAD_SEVEN, 'wave:dot'],
        [Phaser.Input.Keyboard.KeyCodes.EIGHT, Phaser.Input.Keyboard.KeyCodes.NUMPAD_EIGHT, 'wave:fire'],
        [Phaser.Input.Keyboard.KeyCodes.NINE, Phaser.Input.Keyboard.KeyCodes.NUMPAD_NINE, 'wave:water'],
        [Phaser.Input.Keyboard.KeyCodes.R, null, 'reset'],
        [Phaser.Input.Keyboard.KeyCodes.T, null, 'tire'],
        [Phaser.Input.Keyboard.KeyCodes.Y, null, 'hurtgate'],
        [Phaser.Input.Keyboard.KeyCodes.C, null, 'crit'],
        [Phaser.Input.Keyboard.KeyCodes.V, null, 'l3'],
        [Phaser.Input.Keyboard.KeyCodes.F1, null, 'deathwalk'],
        [Phaser.Input.Keyboard.KeyCodes.F2, null, 'normal01'],
        [Phaser.Input.Keyboard.KeyCodes.F3, null, 'normal02'],
      ];
      const bound = [];
      for (const [code, pad, action] of codes) {
        const onDown = () => fire(action);
        const key = keyboard.addKey(code);
        key.on('down', onDown);
        bound.push([key, onDown]);
        if (pad != null) {
          const num = keyboard.addKey(pad);
          num.on('down', onDown);
          bound.push([num, onDown]);
        }
      }
      this.events.once('shutdown', () => {
        for (const [key, onDown] of bound) key.off('down', onDown);
      });
    }

    const depth = HUD_DEPTH + 50;
    const id = this.demoEnemyId || '';
    this._feelHint = addKitText(this, GAME_WIDTH / 2, GAME_HEIGHT - 184, `${id}  1 hit  2 hurt  3 skill  4 melee  R reset    5 red  6 white  7 dot  8 fire  9 water`, {
      system: true,
      size: 14,
      color: '#ffe7a0',
      depth: depth + 1,
    });
    const rows = [
      {
        y: GAME_HEIGHT - 148,
        gap: 108,
        width: 100,
        labels: [
          ['T TIRE', 'tire'],
          ['Y HURT', 'hurtgate'],
          ['C CRIT', 'crit'],
          ['V L3', 'l3'],
          ['F1 DW', 'deathwalk'],
          ['F2 N1', 'normal01'],
          ['F3 N2', 'normal02'],
        ],
      },
      {
        y: GAME_HEIGHT - 72,
        gap: 118,
        width: 108,
        labels: [
          ['5 RED', 'wave:enemy-red'],
          ['6 WHITE', 'wave:ally-white'],
          ['7 DOT', 'wave:dot'],
          ['8 FIRE', 'wave:fire'],
          ['9 WATER', 'wave:water'],
        ],
      },
      {
        y: GAME_HEIGHT - 36,
        gap: 140,
        width: 124,
        labels: [
          ['1 HIT', 'hit'],
          ['2 HURT', 'hurt'],
          ['3 SKILL', 'skill'],
          ['4 MELEE', 'melee'],
          ['R RESET', 'reset'],
        ],
      },
    ];
    for (const row of rows) {
      const origin = GAME_WIDTH / 2 - (row.gap * (row.labels.length - 1)) / 2;
      row.labels.forEach(([label, action], index) => {
        const x = origin + index * row.gap;
        const hit = this.add
          .rectangle(x, row.y, row.width, 28, 0x1a1208, 0.82)
          .setScrollFactor(0)
          .setDepth(depth)
          .setInteractive({ useHandCursor: true });
        hit.on('pointerup', () => fire(action));
        addKitText(this, x, row.y, label, {
          system: true,
          size: 13,
          color: '#ffe7a0',
          depth: depth + 1,
        });
      });
    }
  }

  /** @param {string} note */
  _setFeelHint(note) {
    const id = this.demoEnemyId || '';
    this._feelHint?.setText?.(`${id}  ${note}`);
  }

  /**
   * Query samples for the booth. `forceTire` and `forceHurt` are
   * separate. A death query plays after a short beat so the walk is
   * visible first. Live 10/45/45 rolls are not changed.
   * @returns {boolean} true when a sample owns the hint
   */
  _armFeelPreview() {
    const z = this._livingShowcase();
    if (!z || !this.enemyFeel) return false;
    this._feelDeathTimer?.remove?.();
    this._feelDeathTimer = null;
    const tire = forceTireEnabled();
    const hurt = forceHurtEnabled();
    let armed = false;
    if (tire && !hurt) {
      z.applyFeelTire();
      this._setFeelHint(`tire ×0.3  HP ${Math.ceil(z.hp)}  walk-tiremove`);
      armed = true;
    } else if (hurt) {
      z.applyFeelHurt();
      this._setFeelHint(`hurt ×0.5  HP ${Math.ceil(z.hp)}  hurt-normal`);
      armed = true;
    }
    const death = forceDeathMode();
    if (!death) return armed;
    this._feelDeathTimer = this.time?.delayedCall?.(450, () => {
      const live = this._livingShowcase();
      if (!live) return;
      live.feelKill(death);
      this._noteFeelKill(live, death);
    });
    return true;
  }

  /**
   * @param {import('../entities/Zombie.js').Zombie|null} z
   * @param {string} label
   */
  _noteFeelKill(z, label) {
    const key = z?.body?.anims?.currentAnim?.key || 'none';
    const hp = Math.ceil(z?.hp || 0);
    this._setFeelHint(`${label}  HP ${hp}  ${key}`);
  }

  _feelTire() {
    const z = this._livingShowcase();
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    z.applyFeelTire();
    this._setFeelHint(`tire ×0.3  HP ${Math.ceil(z.hp)}  walk-tiremove`);
  }

  _feelHurtGate() {
    const z = this._livingShowcase();
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    z.applyFeelHurt();
    this._setFeelHint(`hurt ×0.5  HP ${Math.ceil(z.hp)}  hurt-normal`);
  }

  _feelCritKill() {
    const z = this._livingShowcase();
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    z.feelKill('crit');
    this._noteFeelKill(z, 'pet crit');
  }

  _feelL3Kill() {
    const z = this._livingShowcase();
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    z.feelKill('disappear');
    this._noteFeelKill(z, 'L3 disappear');
  }

  /** @param {'deathwalk'|'normal01'|'normal02'} mode */
  _feelDeathSample(mode) {
    const z = this._livingShowcase();
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    const played = z.feelKill(mode);
    this._noteFeelKill(z, played ? mode : `${mode} missing`);
  }

  _livingShowcase() {
    const z = this._showcase;
    if (!z?.alive) return null;
    return z;
  }

  _feelHit() {
    this._feelStrike(false);
  }

  _feelMelee() {
    this._feelStrike(true);
  }

  /**
   * Ranged (key 1) or melee (key 4). Same hitstop, flash, and 2px X
   * knockback. Brute (`noHurtKnockback`) skips that shove. Melee also
   * sprays sparks, plays the hurt sheet, and plays
   * `fx-slash-ninja` at the body center and `sfx-slash-ninja`.
   * Key 1 does not spray sparks and does not play the hurt sheet.
   * @param {boolean} melee
   */
  _feelStrike(melee) {
    const z = this._livingShowcase();
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    this._playHeroFeel('attack');
    const player = this.defenders?.player;
    const dirX = feelImpactDirX(player?.x, z.body?.x ?? z.x);
    playFeelImpact(this, z, { melee, dirX, playerX: player?.x });
    z.takeDamage(feelHitDamage(z.maxHp), {
      feel: true,
      kind: 'feel',
      flashMs: FEEL_HIT_FLASH_MS,
      hurtStrip: melee === true,
    });
    const tag = melee ? '4 melee' : '1 hit';
    this._setFeelHint(z.alive ? tag : `${melee ? '4' : '1'} die — R reset`);
  }

  _feelHurt() {
    const z = this._livingShowcase();
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    const hitFrame = feelAttackHitFrame(this.demoEnemyId);
    const played = z.playShowcaseAttack(hitFrame, () => this._onFeelAttackHit());
    this._setFeelHint(played ? '2 hurt' : '2 hurt (no attack strip)');
  }

  /**
   * Hero flinch and the booth hurt cue. The attack contact calls this
   * on the hit frame, so the pose starts with the strike.
   */
  _onFeelAttackHit() {
    this._playHeroFeel('hurt');
    this.audio?.playEnemyCue?.(this.demoEnemyId, 'hurt');
  }

  _feelSkill() {
    const z = this._livingShowcase();
    const strips = enemySkillStrips(this.demoEnemyId);
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    const pick = feelSkillSelection(this.demoEnemyId, strips, this._feelSkillCursor);
    this._feelSkillCursor = pick.cursor;
    const row = pick.row;
    if (!row) {
      this._setFeelHint('3 no skill');
      return;
    }
    const played = z.playShowcaseStrip(row.anim);
    if (row.cue) this.audio?.playEnemyCue?.(this.demoEnemyId, row.cue);
    if (played) this._presentSkill(z, row.anim);
    const label = row.cue || 'skill-ground_smash';
    this._setFeelHint(played ? `3 ${label}` : `3 ${label} (strip missing)`);
  }

  /**
   * Skills with a catalog `gameplayHitFrame` wait for that cell.
   * The brute smash spawns `fx-brute-skill-shock` on the smash hand at
   * `impactFrame` and, on the gameplay frame, hurts a hero, pet, or
   * barricade post whose pixels overlap that shock. Other strips keep
   * the immediate chest puff. Wave combat has no skill-cast AI.
   * @param {Zombie} z
   * @param {string} animKey
   */
  _presentSkill(z, animKey) {
    const timing = libraryAsset(this, animKey)?.timing;
    const hitCell = timing?.gameplayHitFrame;
    if (!Number.isInteger(hitCell)) {
      this._playSkillFx(z, animKey);
      return;
    }
    /** @type {{ index: number, fn: () => void }[]} */
    const marks = [];
    if (Number.isInteger(timing.impactFrame)) {
      const impact = phaserIndexForCatalogFrame(timing.impactFrame);
      if (impact != null) {
        marks.push({
          index: impact,
          fn: () => this._playSkillFxAtFeet(z, animKey),
        });
      }
    }
    const hit = phaserIndexForCatalogFrame(hitCell);
    if (hit != null) {
      marks.push({
        index: hit,
        fn: () => this._onFeelSmashAoe(z),
      });
    }
    z.armShowcaseMarks(animKey, marks);
  }

  /**
   * Catalog gameplay frame. Hero flinch, one contact-DPS hit on each
   * overlapping pet, and one contact-DPS hit on the barricade when a
   * post overlaps the shock. The test uses every cell of the shock
   * strip at this pose: the cell on screen at catalog frame 13 is
   * often before the widest lobe. Gold and the save stay put. The
   * shock sprite is the one spawned at impact frame 8.
   *
   * The 225×131 lobe's furthest opaque pixel is 157px forward of the
   * anchor (44px of east pad on the old 181 cell). That reaches the
   * default booth girl. The anchor stays on the fist; spawn is not nudged.
   * @param {Zombie} z
   */
  _onFeelSmashAoe(z) {
    const shock = this._bruteShock;
    if (!shock?.active || shock.getData('shockResolved')) return;
    shock.setData('shockResolved', true);
    const player = this.defenders?.player;
    if (player?.active && spritesTouchAnyFrame(shock, player)) this._onFeelAttackHit();
    const amount = Number(z?.dps) > 0 ? z.dps : 0;
    for (const pet of this.defenders?.fieldPets?.() || []) {
      const sprite = pet?.sprite;
      if (!sprite?.active || !spritesTouchAnyFrame(shock, sprite)) continue;
      if (amount > 0 && typeof pet.takeDamage === 'function') pet.takeDamage(amount);
    }
    const posts = this.barricade?.posts || [];
    /** @type {Phaser.GameObjects.Image|null} */
    let fencePost = null;
    for (const post of posts) {
      if (!post?.active || !spritesTouchAnyFrame(shock, post)) continue;
      if (!fencePost) fencePost = post;
      this.barricade?._flashPost?.(post);
    }
    if (fencePost && amount > 0) {
      this.barricade.applyDamage(amount);
      showDamageText(
        this,
        fencePost.x,
        fencePost.y - layoutPx(18),
        amount,
        DAMAGE_COLORS.barricade,
      );
    }
  }

  /**
   * First attached FX sheet, at the body center, when the catalog lists one
   * and the strip has no gameplay hit frame. Timing anchors stay on the strip.
   * @param {Zombie} z
   * @param {string} animKey
   */
  _playSkillFx(z, animKey) {
    const fx = libraryAsset(this, animKey)?.fx;
    if (!Array.isArray(fx) || !fx.length || !z?.body) return;
    const y = Number.isFinite(z.bodyCenterY) ? z.bodyCenterY : z.y;
    playLibraryFx(this, z.body.x, y, fx[0], {
      depth: (z.body.depth || 0) + 2,
      scale: Math.abs(z.body.scaleX || 1),
    });
  }

  /**
   * Shock on the smash hand. The burst anchor is pixel (62, 80) of the
   * 225×131 cell, placed +46px forward and 8px up from the feet (east),
   * with X mirrored when the body is flipped. Other strips still use
   * `anchors.impactPoint` from the sole. Depth sits above the sprite.
   * The sheet is not scaled and the spawn is not nudged: the wider cell
   * is the longer east lobe.
   * @param {Zombie} z
   * @param {string} animKey
   */
  _playSkillFxAtFeet(z, animKey) {
    const asset = libraryAsset(this, animKey);
    const fx = asset?.fx;
    if (!Array.isArray(fx) || !fx.length || !z?.body) return;
    const scale = Math.abs(z.body.scaleX || 1);
    const shock = fx[0] === BRUTE_SHOCK_KEY;
    const flipX = !!z.body.flipX;
    let x = z.body.x;
    let y = z.body.y;
    /** @type {[number, number]|undefined} */
    let origin;
    if (shock) {
      const fxAsset = libraryAsset(this, fx[0]);
      const attach = fxAsset?.anchors?.attach?.offsetFromCharacterOrigin;
      const hand = bruteShockHandPoint(z.body.x, z.body.y, scale, flipX, attach);
      x = hand.x;
      y = hand.y;
      origin = Array.isArray(fxAsset?.origin) ? fxAsset.origin : bruteShockOrigin();
    } else {
      const anchor = asset?.anchors?.impactPoint;
      const ox = Array.isArray(anchor) ? Number(anchor[0]) || 0 : 0;
      const oy = Array.isArray(anchor) ? Number(anchor[1]) || 0 : 0;
      x = z.body.x + ox * scale;
      y = z.body.y + oy * scale;
    }
    const sprite = playLibraryFx(this, x, y, fx[0], {
      depth: (z.body.depth || 0) + 2,
      scale,
      flipX: shock ? flipX : false,
      origin,
    });
    if (shock) this._keepBruteShock(sprite);
    return sprite;
  }

  /**
   * The smash hit frame reads this sprite. A new smash replaces the previous one.
   * @param {Phaser.GameObjects.Sprite|null} sprite
   */
  _keepBruteShock(sprite) {
    const prev = this._bruteShock;
    this._bruteShock = sprite || null;
    if (prev && prev !== sprite && prev.active) prev.destroy();
  }

  _feelReset() {
    this._feelSkillCursor = 0;
    this._keepBruteShock(null);
    this._feelDeathTimer?.remove?.();
    this._feelDeathTimer = null;
    this._spawnShowcaseEnemy();
    if (!this._armFeelPreview()) this._setFeelHint('R reset');
  }

  /**
   * Visual preview of one cataloged wave FX. No HP, gold, save, or barricade.
   * @param {string} id
   */
  _feelWave(id) {
    const z = this._livingShowcase();
    if (!z) {
      this._setFeelHint('down — R reset');
      return;
    }
    const shown = playFeelWaveFx(this, z, id);
    this._setFeelHint(shown ? `demo ${id}` : `demo ${id} (sheet missing)`);
  }

  /**
   * @param {'attack'|'hurt'} kind
   */
  _playHeroFeel(kind) {
    const player = this.defenders?.player;
    if (!player) return;
    if (kind === 'hurt') {
      this._playHeroFeelAnim('player-girl-hurt', 0);
      return;
    }
    if (this._playHeroFeelAnim('player-girl-tower-fire-strip', 500)) return;
    this._playHeroFeelAnim('player-girl-deploy', 0);
  }

  /**
   * @param {string} key
   * @param {number} holdMs looping strips need a hold; 0 waits for complete
   */
  _playHeroFeelAnim(key, holdMs) {
    const player = this.defenders?.player;
    if (!player || typeof player.play !== 'function') return false;
    if (!this.anims?.exists?.(key)) return false;
    const token = (this._heroFeelToken || 0) + 1;
    this._heroFeelToken = token;
    try {
      player.play(key);
    } catch (_) {
      return false;
    }
    const restore = () => {
      if (this._heroFeelToken !== token || !player.active) return;
      const memory = this.defenders?._bareRest || { rested: true };
      memory.rested = true;
      if (holdBareHandsRest(player, this, memory)) return;
      const idle = this.anims.exists('player-girl-idle') ? 'player-girl-idle' : 'player-idle';
      if (!this.anims.exists(idle)) return;
      try {
        player.play(idle);
      } catch (_) {
        /* leave the pose */
      }
    };
    if (holdMs > 0) this.time.delayedCall(holdMs, restore);
    else player.once?.(`animationcomplete-${key}`, restore);
    return true;
  }

  _clearShowcaseEnemy() {
    const z = this._showcase;
    this._showcase = null;
    if (z) {
      z.showcaseHold = false;
      z.alive = false;
      z.destroyVisuals();
    }
    this.zombies = this.zombies.filter((item) => item !== z && item.alive && item.body);
  }

  /**
   * One body of the query id, just west of the fence, on the hero's lane.
   * Stats are the wave-1 walker row so gold-by-HP does not gain a new band.
   */
  _spawnShowcaseEnemy() {
    if (!this.demoEnemyId) return null;
    this._clearShowcaseEnemy();
    const row = WAVE_DEFS[0].archetypes[0];
    const player = this.defenders?.player;
    const y = player?.y ?? (grassYMin() + grassYMax()) / 2;
    const z = new Zombie(this, {
      x: 0,
      y,
      hp: row.hp,
      speed: row.speed,
      dps: row.dps,
      wave: 1,
      variant: row.variant,
      skin: this.demoEnemyId,
    });
    const halt = this.barricade.contactXAt(y) - z.displayHalf;
    z.placeAt(halt - layoutPx(72));
    if (this.enemyFeel) z.showcaseHold = true;
    this.zombies.push(z);
    this._showcase = z;
    return z;
  }

  _debugUlt() {
    if (this.ended || !debugExpEnabled()) return;
    const combat = this.defenders?.petCombat;
    if (!combat) return;
    let field = combat.fieldPets?.() || [];
    if (!field.length) {
      this.defenders?.summonPet?.(0, this.zombies);
      field = combat.fieldPets?.() || [];
    }
    const pet = field[0];
    if (!pet?.id) return;
    const need = T2_COST + T3_COST;
    const have = this.petEvolve?.getExp?.(pet.id) ?? 0;
    if (have < need) this.petEvolve?.addExp?.(pet.id, need - have);
    combat.forceUlt(pet.id);
  }

  /**
   * ?petHurt=1 on the page URL, or the H key. Plays the hurt sequence once.
   * A bite already in progress is left alone.
   */
  _debugPetHurt() {
    const player = this.defenders?.player;
    const anchor = player ? { x: player.x, y: player.y } : null;
    this.defenders?.petCombat?.debugHurtOnce?.(anchor);
  }

  /**
   * ?petLowHp=1 on the page URL, or the L key. Drops field pets under 30%
   * HP and floats Recall! once. Does not play the hurt strip.
   */
  _debugPetLowHp() {
    const player = this.defenders?.player;
    const anchor = player ? { x: player.x, y: player.y } : null;
    this.defenders?.petCombat?.debugLowHp?.(anchor);
  }

  /** Select weapon slot 0–5 (keys 1–6 or horizontal hotbar click). */
  _selectWeaponSlot(slotIndex) {
    const id = OWNED_WEAPON_ORDER[slotIndex];
    if (!id || !this.defenders) return;
    const res = this.defenders.selectSubWeapon(id);
    const p = this.defenders.player;
    if (!res.ok) {
      if (p) showDamageText(this, p.x, p.y - layoutPx(54), 'LOCKED', '#90a4ae');
      return;
    }
    this.hudWeapon?.setText(this._weaponName());
    this._reflowHud();
    this.weaponHotbar?.refresh(this.defenders.subWeaponId);
    this.audio?.playWeaponSwap();
    const label = (WEAPON_TRAITS[id]?.label || id).toUpperCase();
    if (p) {
      const msg = id === 'water' ? 'MAIN: WATER CANNON' : `SUB: ${label}`;
      showDamageText(this, p.x, p.y - layoutPx(54), msg, id === 'water' ? '#81d4fa' : '#ffe066');
    }
  }

  /** Cycle support sub-weapon (dual loadout) or toggle legacy handgun ↔ shotgun. */
  _toggleWeapon() {
    if (this.defenders?.dualLoadout) {
      const nextSub = this.defenders.cycleSubWeapon();
      if (nextSub) {
        this.hudWeapon?.setText(this._weaponName());
        this._reflowHud();
        this.weaponHotbar?.refresh(nextSub);
        this.audio?.playWeaponSwap();
        const label = WEAPON_TRAITS[nextSub]?.label || nextSub;
        const p = this.defenders.player;
        if (p) {
          showDamageText(this, p.x, p.y - layoutPx(54), `SUB: ${label.toUpperCase()}`, '#80deea');
        }
      }
      return;
    }
    if (this.defenders?.waterLocked) return;
    this.defenders.weapons.toggleWeapon();
    this.hudWeapon?.setText(this._weaponName());
    this._reflowHud();
    this.audio?.playWeaponSwap();
  }

  /** Short weapon name. In dual mode shows Water Cannon + active Support Sub-Weapon. */
  _weaponName() {
    if (this.defenders?.dualLoadout) {
      const subId = this.defenders.subWeaponId;
      if (subId) {
        const subLabel = (WEAPON_TRAITS[subId]?.label || subId).toUpperCase();
        return `WATER + ${subLabel} [Q]`;
      }
      return 'WATER CANNON';
    }
    const skin = this.defenders?.weapons?.getSkin?.();
    if (skin?.label) return skin.label;
    return this.defenders?.weapons?.weapon || '';
  }

  _drawWorld() {
    // Sky / atmosphere above the horizon
    this.add.rectangle(WORLD_WIDTH / 2, HORIZON_Y / 2, WORLD_WIDTH, HORIZON_Y, 0x152238);
    // Soft horizon glow
    this.add
      .rectangle(WORLD_WIDTH / 2, HORIZON_Y, WORLD_WIDTH, layoutPx(6), 0x3a5a78, 0.55)
      .setDepth(0);

    // Backdrop under the ground plane (fills side wedges outside trapezoids)
    this.add
      .rectangle(
        WORLD_WIDTH / 2,
        HORIZON_Y + (WORLD_HEIGHT - HORIZON_Y) / 2,
        WORLD_WIDTH,
        WORLD_HEIGHT - HORIZON_Y,
        0x1a2a20
      )
      .setDepth(0);

    // Perspective depth bands (far = higher / narrower)
    const g = this.add.graphics().setDepth(1);
    for (const band of depthBands()) {
      g.fillStyle(band.color, 1);
      g.beginPath();
      g.moveTo(band.e0.left, band.y0);
      g.lineTo(band.e0.right, band.y0);
      g.lineTo(band.e1.right, band.y1);
      g.lineTo(band.e1.left, band.y1);
      g.closePath();
      g.fillPath();
    }

    // Dark lane guides — one per lane center, clipped to the grass trapezoid.
    const guides = this.add.graphics().setDepth(2);
    guides.lineStyle(layoutPx(2), 0x070d0a, 0.88);
    for (const y of laneCenters()) {
      const edge = groundEdgesAtY(y);
      const xEnd = Math.min(edge.right, barricadeXAtY(y));
      if (xEnd <= edge.left) continue;
      guides.beginPath();
      guides.moveTo(edge.left, y);
      guides.lineTo(xEnd, y);
      guides.strokePath();
    }

    drawCampusBackdrop(this);
    // Keep Stages 1 & 2 authentically school-themed (school gate & campus playground)!
    if (!this.endless && this.stage <= 2) {
      drawSchoolCampusDetails(this, this.stage);
    } else {
      // PIXELLAB_HOOK: extra bg-m2-* sky. Campus ground layers stay.
      drawExtraM2Sky(this, this.stage);
      // Curated PixelLab apocalyptic backdrops for Stages 3+ and Endless Survival
      const idx = this.endless ? 0 : this.stage - 3;
      const res = drawPixellabSky(this, idx);
      this._pixellabSkyImg = res?.img || null;
    }
    // PIXELLAB_HOOK: recommended campus paths, façades, and street props.
    // Decorative. No collision, gold, or save behavior.
    drawCampusFill(this);
  }

  _buildHud() {
    const d = HUD_DEPTH;
    const barY = 22;
    // Sleek full-width dark translucent HUD strip so top stats stay razor-sharp over bright neon skies!
    this.add
      .rectangle(GAME_WIDTH / 2, 31, GAME_WIDTH, 62, 0x070c14, 0.76)
      .setScrollFactor(0)
      .setDepth(d);
    this.add
      .rectangle(GAME_WIDTH / 2, 62, GAME_WIDTH, 2, 0x4fc3f7, 0.45)
      .setScrollFactor(0)
      .setDepth(d + 1);
    // Phase 4 HUD: top-left HP bar tracks real Barricade (Wall) HP + Water Charge tier gauge.
    addKitImage(this, 26, barY, UI.heart, { depth: d + 4, scrollFactor: 0 });
    this.playerHp = new KitHpBar(this, 'player', 174, barY, {
      scrollFactor: 0,
      depth: d + 2,
      ratio: 1,
    });
    // Clear label explaining the top-left red heart bar is School Wall HP + cyan Aegis Shield sub-bar
    this.add
      .text(174, 8, '❤ WALL HP 城牆血量', {
        fontFamily: 'sans-serif',
        fontSize: '10px',
        color: '#ffebee',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(d + 5);
    this._aegisBarBg = this.add
      .rectangle(174, 38, 224, 5, 0x091826, 0.85)
      .setStrokeStyle(1, 0x29b6f6, 0.65)
      .setScrollFactor(0)
      .setDepth(d + 4)
      .setVisible(this.aegisShieldMax > 0);
    this._aegisBarFg = this.add
      .rectangle(174 - 111, 38, 222, 3.5, 0x40e0ff, 1)
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(d + 5)
      .setVisible(this.aegisShieldMax > 0);

    // P0: Visible PAUSE button & quick MUTE icon button right inside top HUD bar
    const pauseBg = this.add
      .rectangle(886, barY, 88, 26, 0x162436, 0.94)
      .setStrokeStyle(1.8, 0xffd54f, 0.95)
      .setScrollFactor(0)
      .setDepth(d + 20)
      .setInteractive({ useHandCursor: true });
    const pauseTxt = this.add
      .text(886, barY, '⏸ PAUSE', {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 21);
    pauseBg.on('pointerdown', () => this._togglePause());
    this._pauseBtnBg = pauseBg;
    this._pauseBtnTxt = pauseTxt;

    const muteBg = this.add
      .rectangle(1244, barY + 2, 34, 26, 0x162436, 0.92)
      .setStrokeStyle(1.5, 0x80deea, 0.9)
      .setScrollFactor(0)
      .setDepth(d + 145)
      .setInteractive({ useHandCursor: true });
    const initialMuted = getAudioSettings().muted;
    this._hudMuteTxt = this.add
      .text(1244, barY + 2, initialMuted ? '🔇' : '🔊', {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 146);
    muteBg.on('pointerdown', () => this._toggleMute());

    // Water Cannon Charge Gauge (L1 / L2 / L3) beside Wall HP bar
    const chargeX = 338;
    const chargeW = 132;
    this._chargeBg = this.add
      .rectangle(chargeX + chargeW / 2, barY, chargeW, 12, 0x0d1924, 0.88)
      .setStrokeStyle(1.5, 0x4fc3f7, 0.85)
      .setScrollFactor(0)
      .setDepth(d + 2);
    this._chargeFg = this.add
      .rectangle(chargeX + 2, barY, chargeW - 4, 8, 0x4fc3f7, 1)
      .setOrigin(0, 0.5)
      .setScale(0.001, 1)
      .setScrollFactor(0)
      .setDepth(d + 3);
    this._chargeLabel = this.add
      .text(chargeX + chargeW + 8, barY, 'WATER L1', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#81d4fa',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(d + 3);

    const rowY = 58;
    const textOpts = { size: 16, originX: 0, originY: 0.5, depth: d + 3 };
    this.hudTime = addKitText(this, 16, rowY, 'TIME 0s', textOpts);
    this.hudWave = addKitText(this, 16, rowY, 'WAVE 1', textOpts);
    this.hudEnemies = addKitText(this, 16, rowY, 'ENEMIES 0', textOpts);
    this.hudGold = addKitText(this, 16, rowY, `GOLD ${this.gold}`, {
      ...textOpts,
      font: FONT_GOLD,
    });
    this.hudWeapon = addKitText(this, 16, rowY, this._weaponName(), textOpts);
    this.hudWeapon?.setInteractive?.({ useHandCursor: true })?.on?.('pointerdown', () => this._toggleWeapon());
    this.hudBarricade = addKitText(this, 16, rowY, `WALL ${BARRICADE_MAX_HP}`, textOpts);
    const liveAtk = heroAttackPower(this.weaponUpgrades);
    const liveCrit = Math.round((0.05 + heroCritBonus(this.weaponUpgrades)) * 100);
    const liveSpd = Math.round(heroAttackSpeedMult(this.weaponUpgrades) * 100);
    this.add
      .rectangle(16 + 132, rowY + 24, 264, 20, 0x0b1018, 0.78)
      .setScrollFactor(0)
      .setDepth(d + 2);
    this.hudCrit = this.add
      .text(22, rowY + 24, `ATK ${liveAtk}  |  CRIT ${liveCrit}%  |  SPD ${liveSpd}%`, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(d + 3);

    // Top 8: Clickable Endless Field Supply buttons so gold earned in Endless has an addictive tactical sink!
    if (this.endless) {
      const makeSupplyPill = (px, strokeCol, onClick) => {
        const bg = this.add
          .rectangle(px, rowY + 24, 196, 22, 0x0e1d2c, 0.92)
          .setStrokeStyle(1.5, strokeCol, 0.95)
          .setScrollFactor(0)
          .setDepth(d + 18)
          .setInteractive({ useHandCursor: true });
        const txt = this.add
          .text(px, rowY + 24, '', {
            fontFamily: 'sans-serif',
            fontSize: '11px',
            color: '#ffffff',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(d + 19);
        bg.on('pointerdown', onClick);
        return { bg, txt };
      };
      this._endlessRepairPill = makeSupplyPill(390, 0x4fc3f7, () => this._buyEndlessRepair());
      this._endlessUpgradePill = makeSupplyPill(596, 0xffd54f, () => this._buyEndlessUpgrade());
    }
    const stageBadgeText = this.endless ? `v${APP_VERSION} ENDLESS` : `v${APP_VERSION} STAGE ${this.stage}`;
    this.hudStage = addKitText(this, GAME_WIDTH - 28, rowY, stageBadgeText, {
      font: FONT_TINY,
      size: 15,
      originX: 1,
      originY: 0.5,
      depth: d + 3,
    });

    const weaponIconKey = this.defenders.weapons.getSkin?.()?.icon;
    if (weaponIconKey && this.textures.exists(weaponIconKey)) {
      this.hudWeaponIcon = this.add
        .image(0, rowY, weaponIconKey)
        .setOrigin(0, 0.5)
        .setScale(0.5)
        .setScrollFactor(0)
        .setDepth(d + 3);
    }

    this._hudRow = [this.hudTime, this.hudWave, this.hudEnemies, this.hudGold];
    if (this.hudWeaponIcon) this._hudRow.push(this.hudWeaponIcon);
    this._hudRow.push(this.hudWeapon, this.hudBarricade);
    this._reflowHud();

    // v0.36.24: the shoot tip lives on the title. Stage start does not
    // cover the field or lock the lane.
    this._announcedWave = null;
    this._tipLocksMove = false;
    this.events.once('shutdown', () => this._clearBanner());
  }

  _reflowHud() {
    let x = 16;
    const y = 58;
    const gap = 14;
    const versionLeft = (this.hudStage?.x ?? GAME_WIDTH - 28) - (this.hudStage?.displayWidth || this.hudStage?.width || 160) - 16;
    for (const go of this._hudRow || []) {
      if (!go?.setPosition) continue;
      go.setPosition(x, y);
      const w = go.displayWidth || go.width || 0;
      x += w + gap;
      if (x > versionLeft) break;
    }
  }

  /** Toggle audio mute cleanly in ONE action via canonical AudioSettings store. */
  _toggleMute() {
    toggleAudioMute(this, { paused: this._paused });
    this._syncAudioButtons();
  }

  /** Adjust master volume in 10% increments (0..1) in BOTH muted and unmuted states; + auto-unmutes! */
  _adjustVolume(delta) {
    adjustAudioVolume(this, delta, { paused: this._paused });
    this._syncAudioButtons();
  }

  _syncAudioButtons() {
    const { muted, volumePct } = getAudioSettings();
    this._hudMuteTxt?.setText?.(muted ? '🔇' : '🔊');
    this._pauseMuteTxt?.setText?.(muted ? '🔇 MUTED（已靜音） [M]' : '🔊 SOUND ON（音效開啟） [M]');
    this._pauseMuteTxt?.setColor?.(muted ? '#ff8a80' : '#a5d6a7');
    this._pauseVolTxt?.setText?.(`音量 VOLUME：${volumePct}%`);
  }

  _togglePause() {
    if (this.ended) return;
    this._setPaused(!this._paused);
  }

  /**
   * Freeze or resume ALL gameplay systems (enemies, timer, spawns, wall damage, tweens, anims).
   * @param {boolean} flag
   * @param {{ silent?: boolean }} [opts]
   */
  _setPaused(flag, opts = {}) {
    const next = !!flag;
    if (next === this._paused) return;
    this._paused = next;
    if (next) {
      if (!opts.silent) {
        this.audio?.playUiClick?.();
        playPauseToggle(this, true);
      }
      this.tweens?.pauseAll?.();
      this.anims?.pauseAll?.();
      if (this.time) this.time.paused = true;
      try {
        this.audio?._bgm?.pause?.();
      } catch (_) {}
      if (this.defenders) {
        this.defenders.triggerHeld = false;
        this.defenders.waterHeld = false;
      }
      this._pauseBtnTxt?.setText?.('▶ RESUME');
      this._showPauseMenu();
    } else {
      this._destroyPauseMenu();
      this.tweens?.resumeAll?.();
      this.anims?.resumeAll?.();
      if (this.time) this.time.paused = false;
      try {
        this.audio?._bgm?.resume?.();
      } catch (_) {}
      this._pauseBtnTxt?.setText?.('⏸ PAUSE');
      applyAudioSettingsToScene(this, { paused: false });
      this._syncAudioButtons();
      if (!opts.silent) {
        this.audio?.playUiClick?.();
        playPauseToggle(this, false);
      }
    }
  }

  _destroyPauseMenu() {
    for (const n of this._pauseNodes || []) {
      try {
        n?.destroy?.();
      } catch (_) {}
    }
    this._pauseNodes = [];
    this._pauseMuteTxt = null;
    this._pauseVolTxt = null;
  }

  _showPauseMenu() {
    this._destroyPauseMenu();
    const d = HUD_DEPTH + 140;
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const nodes = [];

    const blocker = this.add
      .rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x050910, 0.74)
      .setScrollFactor(0)
      .setDepth(d)
      .setInteractive();
    const panel = this.add
      .rectangle(cx, cy, 430, 404, 0x0f1a26, 0.96)
      .setStrokeStyle(3, 0xffd54f, 1)
      .setScrollFactor(0)
      .setDepth(d + 1);
    const title = this.add
      .text(cx, cy - 160, '⏸  PAUSED  遊戲暫停', {
        fontFamily: 'sans-serif',
        fontSize: '26px',
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 2);
    const hint = this.add
      .text(cx, cy - 126, '按 P 或 Esc 可快速恢復遊戲', {
        fontFamily: 'sans-serif',
        fontSize: '13px',
        color: '#90a4ae',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 2);
    nodes.push(blocker, panel, title, hint);

    const makeBtn = (y, label, fillCol, strokeCol, onClick) => {
      const bg = this.add
        .rectangle(cx, y, 310, 44, fillCol, 0.96)
        .setStrokeStyle(2, strokeCol, 1)
        .setScrollFactor(0)
        .setDepth(d + 2)
        .setInteractive({ useHandCursor: true });
      const txt = this.add
        .text(cx, y, label, {
          fontFamily: 'sans-serif',
          fontSize: '17px',
          color: '#ffffff',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(d + 3);
      bg.on('pointerdown', onClick);
      nodes.push(bg, txt);
      return { bg, txt };
    };

    makeBtn(cy - 76, '▶  RESUME  繼續遊戲', 0x1b4332, 0x69f0ae, () => this._setPaused(false));
    makeBtn(cy - 20, '↻  RESTART STAGE  重新開始本關', 0x1c2f45, 0x4fc3f7, () => {
      this._setPaused(false, { silent: true });
      this.scene.restart({
        stage: this.stage,
        endless: this.endless,
        gold: this.runStartGold,
        characterId: this.characterId,
        selectedPetId: this.selectedPetId,
        ownedWeapons: this.ownedWeapons,
        ownedPets: this.ownedPets,
        upgrades: this.weaponUpgrades,
        perks: this.perks,
      });
    });
    makeBtn(cy + 36, '🏠  MAIN MENU  返回主畫面', 0x3b1f2b, 0xff8a80, () => {
      this._setPaused(false, { silent: true });
      this.scene.start('TitleScene');
    });

    // Mute toggle button
    const muteBtn = makeBtn(cy + 98, '', 0x1e2736, 0xffd54f, () => this._toggleMute());
    this._pauseMuteTxt = muteBtn.txt;

    // Volume control row: [ - ]   音量 VOLUME: 100%   [ + ]
    const volY = cy + 154;
    const volDown = this.add
      .rectangle(cx - 122, volY, 52, 36, 0x182534, 0.96)
      .setStrokeStyle(1.8, 0x80deea, 1)
      .setScrollFactor(0)
      .setDepth(d + 2)
      .setInteractive({ useHandCursor: true });
    const volDownTxt = this.add
      .text(cx - 122, volY, '−', { fontFamily: 'sans-serif', fontSize: '22px', color: '#80deea', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 3);
    volDown.on('pointerdown', () => this._adjustVolume(-0.1));

    const volUp = this.add
      .rectangle(cx + 122, volY, 52, 36, 0x182534, 0.96)
      .setStrokeStyle(1.8, 0x80deea, 1)
      .setScrollFactor(0)
      .setDepth(d + 2)
      .setInteractive({ useHandCursor: true });
    const volUpTxt = this.add
      .text(cx + 122, volY, '+', { fontFamily: 'sans-serif', fontSize: '22px', color: '#80deea', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 3);
    volUp.on('pointerdown', () => this._adjustVolume(0.1));

    this._pauseVolTxt = this.add
      .text(cx, volY, '', {
        fontFamily: 'sans-serif',
        fontSize: '15px',
        color: '#e0f2f1',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 3);

    nodes.push(volDown, volDownTxt, volUp, volUpTxt, this._pauseVolTxt);
    this._pauseNodes = nodes;
    this._syncAudioButtons();
  }

  /**
   * True while the opening tip is up, and for a short beat after a click
   * dismisses it, so that pointer cannot also path the hero.
   */
  movementLocked() {
    if (this._tipLocksMove && this._banner && !this._banner.dead) return true;
    return this.time.now < (this._moveSuppressUntil || 0);
  }

  /** Click / tap on the opening tip. The pointer must not become a move order. */
  _dismissTip() {
    this._moveSuppressUntil = this.time.now + 150;
    this._clearBanner();
  }

  /**
   * @param {{ icon?: string, title?: string, sub?: string, zh?: string, hold?: number, holdMs?: number, y?: number, panel?: string, onParchment?: boolean, titleSize?: number, lockMove?: boolean, ribbon?: boolean, accent?: number }} opts
   */
  _showBanner(opts) {
    this._clearBanner();
    const lockMove = !!opts.lockMove;
    this._tipLocksMove = lockMove;
    const hold = opts.hold ?? opts.holdMs ?? 0;

    if (opts.ribbon) {
      const bossAlive =
        !!this.comboHud?.bossVisible ||
        this.zombies?.some?.((z) => z?.alive && (z.skin?.id === 'steel-balam' || z.skin?.id === 'lava-balon'));
      const feverUp = !!this.comboHud?._feverToastActive;
      const baseRibbonY = bossAlive ? 156 : 114;
      const ry = opts.y ?? (feverUp ? baseRibbonY + 56 : baseRibbonY);
      const accent = opts.accent ?? 0xffd54f;
      const w = 440;
      const h = opts.zh ? 46 : 34;
      const d = HUD_DEPTH + 40;
      const bg = this.add
        .rectangle(GAME_WIDTH / 2, ry, w, h, 0x0a101a, 0.84)
        .setStrokeStyle(2, accent, 0.95)
        .setScrollFactor(0)
        .setDepth(d);
      const titleNode = this.add
        .text(GAME_WIDTH / 2, opts.zh ? ry - 9 : ry, opts.title || '', {
          fontFamily: 'sans-serif',
          fontSize: '18px',
          color: accent === 0xff5252 ? '#ff8a80' : accent === 0x4fc3f7 ? '#81d4fa' : '#ffe082',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(d + 1);
      const objects = [bg, titleNode];
      if (opts.zh) {
        const subNode = this.add
          .text(GAME_WIDTH / 2, ry + 11, opts.zh, {
            fontFamily: 'sans-serif',
            fontSize: '13px',
            color: '#f5f5f5',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(d + 1);
        objects.push(subNode);
      }
      const ribbonBanner = {
        dead: false,
        objects,
        destroy() {
          if (this.dead) return;
          this.dead = true;
          for (const obj of objects) obj?.destroy?.();
        },
      };
      this._banner = ribbonBanner;
      bg.setScale(0.86, 1);
      this.tweens?.add?.({ targets: bg, scaleX: 1, duration: 140, ease: 'Back.easeOut' });
    } else {
      this._banner = showKitBanner(this, {
        x: GAME_WIDTH / 2,
        y: opts.y ?? 230,
        depth: HUD_DEPTH + 40,
        ...opts,
        onDismiss: lockMove ? () => this._dismissTip() : undefined,
      });
    }

    if (hold > 0) {
      this._bannerTimer = this.time.delayedCall(hold, () => {
        const banner = this._banner;
        if (!banner || banner.dead) return;
        this.tweens.add({
          targets: banner.objects,
          alpha: 0,
          duration: 240,
          onComplete: () => {
            if (this._banner === banner) this._clearBanner();
            else banner.destroy();
          },
        });
      });
    }
  }

  _clearBanner() {
    this._bannerTimer?.remove?.();
    this._bannerTimer = null;
    this._banner?.destroy?.();
    this._banner = null;
    this._tipLocksMove = false;
  }

  _refreshHud() {
    const rawSec = Math.floor(this.waveManager.getElapsed());
    const alive = this.zombies.filter((z) => z.alive).length;
    const wave = this.waveManager.getCurrentWave();

    if (this.endless) {
      this.hudTime.setText(`TIME ${Math.floor(this._endlessElapsed || rawSec)}s`);
    } else if (rawSec >= STAGE_DURATION) {
      // Keep counting past 90s during Final Stand and show remaining enemies clearly!
      this.hudTime.setText(`FINAL ${rawSec}s (LEFT ${alive})`);
    } else {
      // Show 90-second wave countdown context clearly
      this.hudTime.setText(`TIME ${rawSec}s/${STAGE_DURATION}s`);
    }
    this.hudWave.setText(this.endless ? 'ENDLESS' : `WAVE ${wave}`);
    // On-field only. Adding the unspawned budget showed 118 at stage start.
    this.hudEnemies.setText(`ENEMIES ${alive}`);
    const shieldNow = Math.max(0, Math.round(this.aegisShield || 0));
    this.hudBarricade.setText(
      shieldNow > 0 ? `WALL ${Math.ceil(this.barricade.hp)} +SHIELD ${shieldNow}` : `WALL ${Math.ceil(this.barricade.hp)}`
    );
    this.hudGold.setText(`GOLD ${this.gold}`);
    this.hudWeapon.setText(this._weaponName());
    const maxWall = this.barricade?.maxHp > 0 ? this.barricade.maxHp : BARRICADE_MAX_HP;
    const wallRatio = maxWall > 0 ? Math.max(0, Math.min(1, this.barricade.hp / maxWall)) : 0;
    this.playerHp?.setRatio(wallRatio);
    this.playerHp?.setWave(wave);
    this.barricade?.setHudWave(wave);
    if (this._aegisBarBg && this._aegisBarFg) {
      const showShield = (this.aegisShieldMax || 0) > 0;
      this._aegisBarBg.setVisible(showShield);
      this._aegisBarFg.setVisible(showShield && shieldNow > 0);
      if (showShield) {
        const sRatio = Math.max(0.001, Math.min(1, (this.aegisShield || 0) / Math.max(1, this.aegisShieldMax)));
        this._aegisBarFg.setScale(sRatio, 1);
      }
    }
    if (this.endless) {
      if (this._endlessRepairPill?.txt) {
        const canRep = this.gold >= this._endlessRepairCost;
        this._endlessRepairPill.txt.setText(`[R] 修牆+護盾 ${this._endlessRepairCost}G`);
        this._endlessRepairPill.txt.setColor(canRep ? '#80d8ff' : '#78909c');
        this._endlessRepairPill.bg.setStrokeStyle(1.5, canRep ? 0x4fc3f7 : 0x455a64, 0.95);
      }
      if (this._endlessUpgradePill?.txt) {
        const canUp = this.gold >= this._endlessUpgradeCost;
        this._endlessUpgradePill.txt.setText(`[B] 火力空投 ${this._endlessUpgradeCost}G`);
        this._endlessUpgradePill.txt.setColor(canUp ? '#ffe082' : '#78909c');
        this._endlessUpgradePill.bg.setStrokeStyle(1.5, canUp ? 0xffd54f : 0x455a64, 0.95);
      }
    }

    // Update live Water Cannon charge bar (L1 cyan -> L2 gold -> L3 red)
    const charge = this.defenders?.weapons?.getWaterChargeInfo?.();
    if (charge && this._chargeFg && this._chargeLabel) {
      const fillRatio = charge.active ? Math.max(0.06, charge.ratio) : 0.001;
      const tierCol = charge.tier >= 3 ? 0xff5252 : charge.tier === 2 ? 0xffd54f : 0x4fc3f7;
      const textCol = charge.tier >= 3 ? '#ff8a80' : charge.tier === 2 ? '#ffe082' : '#81d4fa';
      const label = charge.active
        ? (charge.tier >= 3 ? 'WATER L3 MAX!' : `WATER L${charge.tier}`)
        : 'WATER READY';
      this._chargeFg.setScale(fillRatio, 1);
      this._chargeFg.setFillStyle(tierCol, 1);
      this._chargeBg?.setStrokeStyle?.(1.5, tierCol, charge.active ? 1 : 0.6);
      if (this._chargeLabel.text !== label) this._chargeLabel.setText(label);
      this._chargeLabel.setColor(textCol);
      this.touchControls?.updateCharge?.(charge);
    }
    const subId = this.defenders?.dualLoadout ? this.defenders.subWeaponId : null;
    const iconKey = subId ? `icon-${subId}` : this.defenders.weapons.getSkin?.()?.icon;
    if (this.hudWeaponIcon && iconKey && this.textures.exists(iconKey)) {
      this.hudWeaponIcon.setTexture(iconKey);
    }
    this._reflowHud();

    if (this._announcedWave == null) {
      this._announcedWave = wave;
      this.audio?.playUiWave?.();
    } else if (wave !== this._announcedWave) {
      this._announcedWave = wave;
      this.audio?.playUiWave?.();
      const bossCall = this.stage === 5 && wave === 2 && this.textures.exists(RUKU_UI.bossIntro);
      this._showBanner({
        icon: UI.wave,
        title: `WAVE ${wave}`,
        zh: this._narrationLive ? waveCallout(wave) : `第${wave}波`,
        hold: 1500,
        ribbon: !bossCall,
        accent: wave >= 3 ? 0xffab40 : 0xffd54f,
        y: bossCall ? 230 : undefined,
        // PIXELLAB_HOOK: ui-banner-boss-intro on the stage 5 boss wave.
        // ui-banner-boss-warning stays cataloged. Other waves use sleek arcade ribbon.
        panel: bossCall ? RUKU_UI.bossIntro : undefined,
      });
      if (this._nurseWave != null && wave === this._nurseWave) {
        this._narration?.once('nurse', NARRATION.nurse);
      }
    }
  }

  update(_time, delta) {
    // Freeze ALL gameplay (enemies, timer, spawns, wall damage) while paused!
    if (this.ended || this._paused) return;
    // Restores tween / anim timescale when the overkill hitch ends.
    const hitlag = tickHitlag(this);

    // Enforce X-only scroll (no Y drift)
    const cam = this.cameras.main;
    if (cam.scrollY !== 0) cam.setScroll(cam.scrollX, 0);

    const rawMs = Math.min(delta, 50);
    if (this.enemyFeel) {
      this._refreshHud();
      this.petHud?.update(rawMs);
      this.defenders?.petCombat?.tickContactHurts?.(rawMs);
      const showcase = this._showcase;
      if (showcase && this.barricade) {
        showcase.update(rawMs / 1000, this.barricade.contactXAt(showcase.y), null);
      }
      return;
    }
    this.petEvolve?.notifyStageProgress(this.waveManager.getElapsed() / STAGE_DURATION);
    if (this.defenders.combatFrozen?.()) {
      const petGain = this.defenders.tickCombatFreeze(rawMs);
      if (petGain?.gold > 0) {
        this.gold += petGain.gold;
        this.registry.set('gold', this.gold);
        this.audio?.playCoin();
      }
      this._refreshHud();
      this.petHud?.update(rawMs);
      return;
    }

    const deltaMs = rawMs * hitlag;
    const deltaSec = deltaMs / 1000;

    // Spawns — strictly halted during FINAL STAND (after 90s wave limit) so no new enemies enter!
    const inFinalStand = !this.demoEnemyId && !this.endless && this.waveManager.isTimeUp();
    if (inFinalStand) {
      this._stage2DeferredSpawns.length = 0;
      if (this.waveManager.getRemainingToSpawn() > 0) {
        this.waveManager.clearPendingSpawns?.();
      }
      // Still advance elapsed clock so FINAL timer keeps counting past 90s
      this.waveManager.update(deltaSec);
    } else {
      const due = this.waveManager.update(deltaSec);
      // P0 Stage 2 balance: cap simultaneous enemies in Wave 3 (max 4) and Wave 4 (max 6)
      const curWave = this.waveManager.getCurrentWave();
      const s2Cap = !this.endless && this.stage === 2
        ? (curWave === 3 ? 4 : curWave === 4 ? 6 : Infinity)
        : Infinity;
      if (Number.isFinite(s2Cap)) {
        for (const intent of due) this._stage2DeferredSpawns.push(intent);
        let liveNow = this.zombies.reduce((acc, z) => acc + (z?.alive ? 1 : 0), 0);
        while (this._stage2DeferredSpawns.length > 0 && liveNow < s2Cap) {
          this._spawnZombie(this._stage2DeferredSpawns.shift());
          liveNow += 1;
        }
      } else {
        for (const intent of due) {
          this._spawnZombie(intent);
        }
      }

      if (
        !this._clownSpawned &&
        this._clownTriggerSec != null &&
        this.waveManager.getElapsed() >= this._clownTriggerSec
      ) {
        this._clownSpawned = true;
        this._spawnTreasureClown();
      }
      // Stage 3 & 4 Brute unstoppable juggernaut elites
      const elapsedNow = this.waveManager.getElapsed();
      while (this._bruteTriggers.length > 0 && elapsedNow >= this._bruteTriggers[0]) {
        this._bruteTriggers.shift();
        this._spawnBruteElite();
      }
      // Stage 3 Mid-Boss: Steel-Balam warning at 46s -> spawns 1.8s later at 47.8s!
      if (this._steelBossState === 'pending' && elapsedNow >= 46) {
        this._steelBossState = 'warned';
        this._clearBanner();
        this.audio?.playUiWave?.();
        this.comboHud?.triggerBossAlarm?.();
        this._showBanner({
          icon: UI.wave,
          title: 'MID-BOSS: STEEL BALAM',
          zh: '⚠ 鋼鐵巴蘭重裝進場！善用蓄力 L3 破盾！',
          hold: 1800,
          ribbon: true,
          accent: 0xff5252,
        });
      } else if (this._steelBossState === 'warned' && elapsedNow >= 47.8) {
        this._steelBossState = 'spawned';
        this._spawnSteelBalamBoss();
      }
      // Stage 5 Boss reinforcement waves (every 20s while Lava-Balon is alive)
      while (this._stage5ReinforceTriggers.length > 0 && elapsedNow >= this._stage5ReinforceTriggers[0]) {
        this._stage5ReinforceTriggers.shift();
        const bossAlive = this.zombies.some((z) => z?.alive && z.skin?.id === 'lava-balon');
        if (bossAlive) this._spawnStage5Reinforcements();
      }
    }

    // Zombies move / contact DPS — per-zombie contactXAt(y) matches slanted posts.
    // A pet in front of the fence is bitten instead. The halt itself is unchanged.
    // Damage totals still apply every frame; floating numbers pop on the ~1s bite.
    let barricadeDmg = 0;
    let statusGold = 0;
    /** @type {Zombie[]} */
    const attackBeats = [];
    const fieldPets = this.defenders.fieldPets();
    for (const z of this.zombies) {
      if (!z.alive) continue;
      const pet = pickPetTarget(z, fieldPets);
      z.update(deltaSec, this.barricade.contactXAt(z.y), pet);
      const status = z.tickStatus(deltaMs);
      statusGold += status?.gold || 0;
      const petDmg = z.petContactDamage(deltaSec);
      if (petDmg > 0 && z.petBiteTarget) {
        z.petBiteTarget.takeDamage(petDmg);
      } else {
        // P0 Stage 2 balance: reduce enemy wall damage by 20% in Stage 2
        const stageWallDmgMul = !this.endless && this.stage === 2 ? 0.8 : 1;
        const dealt = z.contactDamage(deltaSec) * stageWallDmgMul;
        barricadeDmg += dealt;
        z.addBarricadeDmg(dealt);
      }
      const beat = z.consumeAttackBeat();
      if (beat && !z.petBiteTarget) attackBeats.push(z);
    }
    let destroyed = false;
    if (barricadeDmg > 0) {
      this.applyWallDamageWithShield(barricadeDmg);
      destroyed = this.barricade.hp <= 0;
    } else if ((this.aegisShieldMax || 0) > 0 && (this.aegisShield || 0) < this.aegisShieldMax) {
      this.aegisOutCombatSec = (this.aegisOutCombatSec || 0) + deltaSec;
      if (this.aegisOutCombatSec >= 3.5) {
        const regen = Math.max(8, shopAegisRegenPerSec(this.weaponUpgrades)) * deltaSec;
        this.aegisShield = Math.min(this.aegisShieldMax, (this.aegisShield || 0) + regen);
      }
    }
    for (const z of attackBeats) {
      this._onBarricadeAttack(z);
    }
    if (destroyed) {
      this._onLose();
      return;
    }
    this._noteWallDanger();

    // Defenders fire + hits. Pet gold includes baby-pet kills; burn gold is statusGold.
    if (this.defenders) {
      const space = this._spaceKey;
      const spaceHeld = !!space?.isDown;
      const spacePulse = this._spaceDownEdge === true;
      this._spaceDownEdge = false;
      const swapHeld = !!this.touchControls?.weaponHeld;
      const swapPulse = !!this.touchControls?.consumeShotPulse?.();
      const shoot = spaceHeld || swapHeld;
      this.defenders.triggerHeld = shoot;
      this.defenders.triggerPulsed = spacePulse || swapPulse;
      this.defenders.waterHeld = shoot;
    }
    const petGain = this.defenders.update(deltaMs, this.zombies);
    const hitGain = this.defenders.resolveHits(
      this.zombies,
      this.breakableProps?.livingProps() || []
    );
    const lootGold = this.lootDrops?.update(deltaMs, this.defenders?.player) || 0;
    const propGold = this.breakableProps?.consumePendingGold?.() || 0;
    const chainGold = this._roleKillGold || 0;
    this._roleKillGold = 0;
    const rawGold = statusGold + (petGain?.gold || 0) + (hitGain?.gold || 0) + lootGold + propGold + chainGold;
    const feverGoldMul = this.comboHud?.feverActive ? 1.5 : 1;
    const gold = rawGold > 0 ? Math.max(1, Math.round(rawGold * (this.perkMods?.goldMult || 1) * feverGoldMul)) : 0;
    const frameKills = (petGain?.kills || 0) + (hitGain?.kills || 0);
    if (frameKills > 0) this.comboHud?.recordKills?.(frameKills);
    if (this.hyperBuffMs > 0) this.hyperBuffMs = Math.max(0, this.hyperBuffMs - deltaMs);
    if (gold > 0) {
      this.gold += gold;
      this.registry.set('gold', this.gold);
      this.audio?.playCoin();
    }
    this.expOrbs?.update(deltaMs, this.defenders.fieldPets(), this.defenders?.player);
    this._separateFeet();
    this.vocals?.update(this, this.zombies, this.time?.now ?? 0);

    // Prune dead refs occasionally
    if (this.zombies.length > 40) {
      this.zombies = this.zombies.filter((z) => z.alive);
    }

    this._refreshHud();
    this.petHud?.update(deltaMs);
    this.comboHud?.update(deltaMs, this.zombies);
    this.bossHazards?.update(deltaMs, this.zombies);
    if (this.ended) return;
    if (!this.demoEnemyId) this.breakableProps?.update?.(deltaSec);
    if (this.endless) this._tickEndless(deltaSec);
    applyHpBarDensity(this.zombies);
    this._syncControlFade();

    // Win check (disabled in Endless Survival mode — survive as long as you can!).
    if (!this.demoEnemyId && !this.endless && this.waveManager.isTimeUp()) {
      const anyAlive = this.zombies.some((z) => z.alive);
      const anyQueued = this.waveManager.getRemainingToSpawn() > 0;
      if (!anyAlive && !anyQueued) {
        this._onWin();
      } else if (anyAlive && !this._finalStandAnnounced) {
        this._finalStandAnnounced = true;
        this._showBanner({
          icon: UI.wave,
          title: 'FINAL STAND',
          zh: '最後防線・清剿殘敵！',
          hold: 1650,
          ribbon: true,
          accent: 0x4fc3f7,
        });
      }
    }
  }

  /**
   * One bite: punch already played on the zombie. Flash the wall, claw mark,
   * and a red integer for the HP chewed since the previous bite.
   * @param {Zombie} z
   */
  _onBarricadeAttack(z) {
    if (!z) return;
    this.audio?.playBarricadeHit();
    const y = z.y;
    const x = this.barricade.contactXAt(y);
    this.barricade.flashAtY(y);
    this.barricade.spawnImpact(x, y);
    const shown = z.popBarricadeDmgInt();
    if (shown >= 1) {
      showDamageText(this, x - layoutPx(10), y - layoutPx(18), shown, DAMAGE_COLORS.barricade);
    }
    // Perk: Frost Thorns — chance to freeze attacker when wall is struck
    if ((this.perkMods?.frostWallChance || 0) > 0 && Math.random() < this.perkMods.frostWallChance) {
      z.applyRoot?.(1200);
      showDamageText(this, z.x, (z.visualTop ?? z.y) - layoutPx(14), 'FROST!', '#b3e5fc');
    }
  }

  /** GO! / Back! for the Architect-selected pet. Other party slots stay in bed. */
  _toggleSelectedPet() {
    const index = Math.max(0, PET_SELECT_ROSTER.findIndex((pet) => pet.id === this.selectedPetId));
    const idle = this.selectedPetSpriteKey || spriteKeyForPet(this.selectedPetId);
    this.defenders?.petCombat?.setBabyIdleKey?.(index, idle);
    // Perk: Field Repair — recalling a wounded pet (<50% HP) repairs the wall!
    const preView = this.defenders?.petCombat?.portraitViews?.()?.find((v) => v.id === this.selectedPetId);
    const result = this.defenders?.summonPet(index, this.zombies);
    if (
      result?.action === 'recall' &&
      preView &&
      preView.hp < 0.5 &&
      (this.perkMods?.fieldRepairHp || 0) > 0 &&
      this.barricade
    ) {
      const heal = this.perkMods.fieldRepairHp;
      this.barricade.hp = Math.min(this.barricade.maxHp, this.barricade.hp + heal);
      const p = this.defenders?.player;
      if (p) showDamageText(this, p.x, p.y - layoutPx(52), `+${heal} WALL`, '#69f0ae');
    }
    this._notePetOrder(result);
  }

  /**
   * First GO! this stage, and each Back!. Combat is unchanged.
   * @param {{ ok?: boolean, reason?: string }|null|undefined} result
   */
  _notePetOrder(result) {
    if (!this._narrationLive || !result?.ok) return;
    if (result.reason === 'recall') {
      this._narration?.say('back', NARRATION.back, { refresh: true });
      return;
    }
    if (result.reason === 'ok') this._narration?.once('go', NARRATION.go);
  }

  /** Once, when the wall crosses the red fill and is still standing. */
  _noteWallDanger() {
    if (!this._narrationLive || !this.barricade) return;
    if (!wallInDanger(this.barricade.hp, this.barricade.maxHp)) return;
    if (!this._wallCrackPlayed) {
      this._wallCrackPlayed = true;
      this.audio?.playFenceCrack?.();
    }
    this._narration?.once('wall', NARRATION.wall);
  }

  /**
   * Push overlapping zombie and pet soles apart. Arcade physics is not on.
   * The barricade halt is re-applied so a push cannot cross the posts.
   */
  _separateFeet() {
    /** @type {object[]} */
    const bodies = [];
    for (const zombie of this.zombies) {
      if (!zombie?.alive || !zombie.body) continue;
      bodies.push(zombie);
    }
    const pets = this.defenders?.petCombat?.occupiedPets?.() || [];
    for (const pet of pets) bodies.push(pet);
    const barricade = this.barricade;
    separateFootprints(bodies, {
      clamp: (body) => {
        if (typeof body.clampFoot === 'function') body.clampFoot(barricade);
      },
    });
  }

  /**
   * Top 4: Apply wall damage through Aegis Shield damage reduction & regenerating blue shield buffer first!
   * @param {number} rawDmg
   * @returns {number} actual HP damage taken by the wall after shield absorption
   */
  applyWallDamageWithShield(rawDmg) {
    const raw = Number(rawDmg) || 0;
    if (!(raw > 0) || !this.barricade) return 0;
    this.aegisOutCombatSec = 0;
    let mitigated = raw * shopWallDamageMult(this.weaponUpgrades);
    if ((this.aegisShield || 0) > 0) {
      const absorbed = Math.min(this.aegisShield, mitigated);
      this.aegisShield -= absorbed;
      mitigated -= absorbed;
    }
    if (mitigated > 0) {
      this.barricade.applyDamage(mitigated);
    }
    return mitigated;
  }

  /**
   * Top 8: Endless Mode field supply #1 — spend gold to repair +420 Wall HP & charge +260 Aegis Shield!
   */
  _buyEndlessRepair() {
    if (!this.endless || this.ended) return false;
    const cost = this._endlessRepairCost || 380;
    if (this.gold < cost) {
      playShopDeny(this);
      const p = this.defenders?.player;
      if (p) showDamageText(this, p.x, p.y - layoutPx(54), `金幣不足 (${cost}G)`, '#ff8a80');
      return false;
    }
    this.gold -= cost;
    this.registry?.set?.('gold', this.gold);
    this._endlessRepairCost = Math.round(cost + 140);
    if (this.barricade) {
      this.barricade.hp = Math.min(this.barricade.maxHp, this.barricade.hp + 420);
    }
    this.aegisShieldMax = Math.max(this.aegisShieldMax || 0, 260);
    this.aegisShield = Math.min(this.aegisShieldMax, (this.aegisShield || 0) + 260);
    playShopPurchase(this);
    this.audio?.playUiHeal?.();
    const p = this.defenders?.player;
    if (p) showDamageText(this, p.x, p.y - layoutPx(56), '🛡 修牆 +420 & 護盾 +260!', '#40e0ff');
    this._refreshHud();
    return true;
  }

  /**
   * Top 8: Endless Mode field supply #2 — spend gold mid-battle for permanent +25% Hero ATK & +15% SPD!
   */
  _buyEndlessUpgrade() {
    if (!this.endless || this.ended) return false;
    const cost = this._endlessUpgradeCost || 520;
    if (this.gold < cost) {
      playShopDeny(this);
      const p = this.defenders?.player;
      if (p) showDamageText(this, p.x, p.y - layoutPx(54), `金幣不足 (${cost}G)`, '#ff8a80');
      return false;
    }
    this.gold -= cost;
    this.registry?.set?.('gold', this.gold);
    this._endlessUpgradeCount = (this._endlessUpgradeCount || 0) + 1;
    this._endlessUpgradeCost = Math.round(cost + 210);
    this.weaponUpgrades = {
      ...(this.weaponUpgrades || {}),
      heroAtk: (Number(this.weaponUpgrades?.heroAtk) || 0) + 1,
      heroAspeed: (Number(this.weaponUpgrades?.heroAspeed) || 0) + (this._endlessUpgradeCount % 2 === 1 ? 1 : 0),
    };
    this.registry?.set?.('weaponUpgrades', this.weaponUpgrades);
    this.defenders?.weapons?.setUpgrades?.(this.weaponUpgrades);
    const liveAtk = heroAttackPower(this.weaponUpgrades);
    const liveCrit = Math.round((0.05 + heroCritBonus(this.weaponUpgrades)) * 100);
    const liveSpd = Math.round(heroAttackSpeedMult(this.weaponUpgrades) * 100);
    this.hudCrit?.setText?.(`ATK ${liveAtk}  |  CRIT ${liveCrit}%  |  SPD ${liveSpd}%`);
    this.weaponHotbar?.refresh?.(this.defenders?.subWeaponId);
    playShopPurchase(this);
    const p = this.defenders?.player;
    if (p) showDamageText(this, p.x, p.y - layoutPx(56), `⚡ 火力強化! ATK ${liveAtk} / SPD ${liveSpd}%!`, '#ffe066');
    this._refreshHud();
    return true;
  }

  /**
   * Top 1: Smooth squad-size challenge scaling when 2–4 pets are deployed so 4-pet runs
   * feel exciting and interactive rather than 30-second AFK boss deletes!
   * @param {boolean} [isBossOrElite]
   */
  _partyChallengeScale(isBossOrElite = false) {
    if (this.demoEnemyId || this.enemyFeel) return { hpMul: 1, dpsMul: 1 };
    const extraPets = Math.max(0, (this.ownedPets?.length || 0) - 1);
    if (extraPets <= 0) return { hpMul: 1, dpsMul: 1 };
    if (isBossOrElite) {
      return {
        hpMul: 1 + extraPets * 0.28,
        dpsMul: 1 + extraPets * 0.12,
      };
    }
    return {
      hpMul: 1 + extraPets * 0.16,
      dpsMul: 1 + extraPets * 0.08,
    };
  }

  _spawnZombie(intent) {
    const y = takeEvenLaneY(this._laneCycle);
    const rawArch = intent.archetype;
    // Mix S4 Delivery variant into Stage 2-3 delivery spawns for extra visual variety
    const archInput =
      (this.stage === 2 || this.stage === 3) &&
      rawArch?.skin === 'delivery' &&
      Math.random() < 0.45
        ? { ...rawArch, skin: 's4-delivery' }
        : rawArch;
    const arch = applyZombieRoleToSpawn(archInput);
    const isBossSpawn = arch.skin === 'steel-balam' || arch.skin === 'lava-balon' || arch.skin === 'brute' || !!rawArch?.boss;
    const scale = this._partyChallengeScale(isBossSpawn);
    const z = new Zombie(this, {
      x: 0,
      y,
      hp: Math.max(1, Math.round(arch.hp * scale.hpMul)),
      speed: arch.speed,
      dps: Math.max(1, Math.round(arch.dps * scale.dpsMul)),
      wave: intent.wave,
      variant: arch.variant,
      skin: arch.skin,
      gold: arch.gold,
      roleSpec: arch.roleSpec,
    });
    // Inset by the measured half-body so the left edge does not crop it.
    // A short X stagger keeps a same-lane pair from sharing a sole at spawn.
    const stagger = (this.zombies.length % 4) * layoutPx(28);
    z.placeAt(zombieSpawnWorldX(z.displayHalf) - stagger);
    this.zombies.push(z);
    return z;
  }

  /**
   * Bonus mid-stage Treasure Clown (`clown`) on Stages 2–5.
   * Killing it bursts a fountain of collectible coins and gems.
   */
  _spawnTreasureClown() {
    const wave = this.waveManager?.getCurrentWave?.() || 2;
    const baseHp = 55 + this.stage * 28;
    const arch = applyZombieRoleToSpawn({
      hp: baseHp,
      speed: 38,
      dps: 4 + this.stage,
      gold: 25,
      variant: 'runner',
      skin: 'clown',
    });
    const y = takeEvenLaneY(this._laneCycle);
    const clown = new Zombie(this, {
      x: 0,
      y,
      hp: arch.hp,
      speed: arch.speed,
      dps: arch.dps,
      wave,
      variant: arch.variant,
      skin: 'clown',
      gold: arch.gold,
      roleSpec: arch.roleSpec,
    });
    clown.placeAt(zombieSpawnWorldX(clown.displayHalf));
    this.zombies.push(clown);
    showDamageText(this, clown.x, clown.y - layoutPx(46), '追我吖笨～', '#ffe066');
    if (this._narrationLive) {
      this._narration?.say('clown', '小丑喪屍亂入！趁佢未走甩快啲打爆佢拎寶石！', { refresh: true });
    }
  }

  /**
   * Unstoppable Brute juggernaut elite on Stages 3–4.
   * Never knocked back; pressures the front line and drops bonus gold/pickups.
   */
  _spawnBruteElite() {
    const wave = this.waveManager?.getCurrentWave?.() || 2;
    const baseHp = this.stage >= 4 ? 240 : 205;
    const arch = applyZombieRoleToSpawn({
      hp: baseHp,
      speed: 36,
      dps: 14 + this.stage * 2,
      gold: 30,
      variant: 'tank',
      skin: 'brute',
    });
    const y = takeEvenLaneY(this._laneCycle);
    const scale = this._partyChallengeScale(true);
    const brute = new Zombie(this, {
      x: 0,
      y,
      hp: Math.round(arch.hp * scale.hpMul),
      speed: arch.speed,
      dps: Math.round(arch.dps * scale.dpsMul),
      wave,
      variant: arch.variant,
      skin: 'brute',
      gold: arch.gold,
      roleSpec: arch.roleSpec,
    });
    brute.placeAt(zombieSpawnWorldX(brute.displayHalf));
    this.zombies.push(brute);
  }

  /**
   * Stage 3 Mid-Boss Difficulty Wall: Steel-Balam (鋼鐵巴蘭).
   * 3200 HP + ~900 Steel Armor Shield (~4100 EHP), 28 DPS, 3 boss skills.
   */
  _spawnSteelBalamBoss() {
    const wave = this.waveManager?.getCurrentWave?.() || 3;
    const arch = applyZombieRoleToSpawn({
      hp: 3200,
      speed: 26,
      dps: 28,
      gold: 50,
      variant: 'tank',
      skin: 'steel-balam',
    });
    const y = (grassYMin() + grassYMax()) / 2;
    const scale = this._partyChallengeScale(true);
    const boss = new Zombie(this, {
      x: 0,
      y,
      hp: Math.round(arch.hp * scale.hpMul),
      speed: arch.speed,
      dps: Math.round(arch.dps * scale.dpsMul),
      wave,
      variant: arch.variant,
      skin: 'steel-balam',
      gold: arch.gold,
      roleSpec: arch.roleSpec,
    });
    boss.placeAt(zombieSpawnWorldX(boss.displayHalf));
    this.zombies.push(boss);
    if (this._narrationLive) {
      this._narration?.say('steel-balam', '鋼鐵巴蘭中段 Boss 降臨！用元素連攜同油桶破佢鋼鐵護盾！', { refresh: true });
    }
  }

  /**
   * Stage 5 Final Boss reinforcement squad: 2 elite escorts summoned while Lava-Balon lives.
   */
  _spawnStage5Reinforcements() {
    const wave = this.waveManager?.getCurrentWave?.() || 3;
    const picks = ['brute', 'riot', 'exploder'];
    for (let i = 0; i < 2; i++) {
      const skin = picks[Math.floor(Math.random() * picks.length)];
      const arch = applyZombieRoleToSpawn({
        hp: skin === 'brute' ? 240 : 190,
        speed: 40,
        dps: 14,
        gold: 30,
        variant: skin === 'exploder' ? 'runner' : 'tank',
        skin,
      });
      const y = takeEvenLaneY(this._laneCycle);
      const mob = new Zombie(this, {
        x: 0,
        y,
        hp: arch.hp,
        speed: arch.speed,
        dps: arch.dps,
        wave,
        variant: arch.variant,
        skin,
        gold: arch.gold,
        roleSpec: arch.roleSpec,
      });
      mob.placeAt(zombieSpawnWorldX(mob.displayHalf) - i * layoutPx(36));
      this.zombies.push(mob);
    }
  }

  /**
   * Special death effects for Splitter (`slime`), Tactical Exploder (`exploder`),
   * and Treasure Clown (`clown`).
   * @param {Zombie} zombie
   * @param {{ kind?: string }} [_hit]
   */
  onZombieRoleDeath(zombie, _hit = {}) {
    if (!zombie || this.ended) return;

    // Perk: Hydro Blast (chain-pop) — 25% chance on any kill to blast nearby enemies
    if (
      _hit?.kind !== 'chain-pop' &&
      (this.perkMods?.chainPopChance || 0) > 0 &&
      Math.random() < this.perkMods.chainPopChance
    ) {
      const r = layoutPx(95);
      if (this.add?.circle && this.tweens?.add) {
        const popRing = this.add.circle(zombie.x, zombie.y - layoutPx(12), layoutPx(16), 0x4fc3f7, 0.35);
        popRing.setStrokeStyle?.(2.5, 0x80deea, 0.9);
        popRing.setDepth?.((zombie.body?.depth || 100) + 8);
        this.tweens.add({
          targets: popRing,
          scale: r / layoutPx(16),
          alpha: 0,
          duration: 240,
          onComplete: () => {
            if (popRing.active) popRing.destroy();
          },
        });
      }
      for (const other of this.zombies || []) {
        if (!other?.alive || other === zombie) continue;
        if (Math.hypot(other.x - zombie.x, other.y - zombie.y) > r) continue;
        other.applyKnockback?.(layoutPx(18));
        const killed = other.takeDamage(18, { kind: 'chain-pop' });
        showDamageText(this, other.x, (other.visualTop ?? other.y) - layoutPx(10), 18, '#80deea');
        if (killed) this._roleKillGold += other.goldValue || 0;
      }
    }

    // Battlefield Pickup drop chance on Elite / Clown kills (Phase 5)
    const spec = zombie.roleSpec;
    if (spec && (spec.role === 'heavy' || spec.role === 'treasure') && this.lootDrops?.spawnBattlePickup) {
      if (spec.role === 'treasure' || Math.random() < 0.38) {
        this.lootDrops.spawnBattlePickup(zombie.x, zombie.y);
      }
    }
    if (!spec) return;

    // 1. Slime splits into 2 fast slime-mini bodies
    if (spec.role === 'splitter' && spec.splitSkinId && (spec.splitCount || 0) > 0) {
      if (spec.splitCue) this.audio?.playEnemyCue?.(spec.id, spec.splitCue);
      const count = spec.splitCount;
      const yMin = grassYMin() + layoutPx(8);
      const yMax = grassYMax() - layoutPx(8);
      for (let i = 0; i < count; i++) {
        const sign = i % 2 === 0 ? -1 : 1;
        const childY = Math.min(yMax, Math.max(yMin, zombie.y + sign * layoutPx(14)));
        const mini = new Zombie(this, {
          x: zombie.x,
          y: childY,
          hp: Math.max(8, Math.round(zombie.maxHp * (spec.splitHpRatio || 0.34))),
          speed: Math.max(24, Math.round(zombie.speed * (spec.splitSpeedMult || 1.38))),
          dps: Math.max(1, Math.round(zombie.dps * (spec.splitDpsRatio || 0.55))),
          wave: zombie.wave,
          variant: 'runner',
          skin: spec.splitSkinId,
          gold: 5,
        });
        const maxHalt = this.barricade ? this.barricade.contactXAt(childY) - mini.displayHalf - layoutPx(8) : zombie.x;
        const spawnX = Math.min(maxHalt, zombie.x + (i === 0 ? -layoutPx(10) : layoutPx(8)));
        mini.placeAt(spawnX);
        this.zombies.push(mini);
      }
    }

    // 2. Exploder detonates! Mid-lane player kills blast nearby zombies like a red barrel!
    if (spec.role === 'exploder' && spec.explodesOnDeath) {
      if (spec.explodeCue) this.audio?.playEnemyCue?.('exploder', spec.explodeCue);
      const radius = layoutPx(spec.blastRadiusFieldPx || 96);
      if (this.add?.circle && this.tweens?.add) {
        const ring = this.add.circle(zombie.x, zombie.y - layoutPx(12), radius * 0.25, 0xff7043, 0.42);
        ring.setStrokeStyle(3, 0xffd54f, 0.95);
        ring.setDepth((zombie.body?.depth || 100) + 8);
        this.tweens.add({
          targets: ring,
          scale: 4,
          alpha: 0,
          duration: 340,
          onComplete: () => {
            if (ring.active) ring.destroy();
          },
        });
      }
      if (!zombie._wallSelfDestructed) {
        const blastDmg = Math.max(
          spec.mobBlastMinDmg || 38,
          Math.round(zombie.maxHp * (spec.mobBlastHpRatio || 0.65))
        );
        const snapshot = this.zombies.slice();
        for (const other of snapshot) {
          if (!other || other === zombie || !other.alive || !other.body) continue;
          const dist = Math.hypot(other.x - zombie.x, other.y - zombie.y);
          if (dist > radius) continue;
          const goldVal = other.goldValue || 0;
          other.applyKnockback?.(layoutPx(18));
          const killed = other.takeDamage(blastDmg, { kind: 'exploder-chain', hurtStrip: true });
          showDamageText(this, other.x, other.visualTop, blastDmg, '#ff7043', other.id);
          if (killed) {
            this._roleKillGold = (this._roleKillGold || 0) + goldVal;
          }
        }
      }
    }

    // 3. Treasure Clown bursts into collectible coins and gems!
    if (spec.role === 'loot' && (spec.lootBurst || 0) > 0) {
      if (spec.lootCue) this.audio?.playEnemyCue?.('clown', spec.lootCue);
      this.lootDrops?.spawnClownBurst(zombie.x, zombie.y, spec.lootBurst);
      this.unlockAchievement?.('clown-hunter');
    }
    if (zombie.skin?.id === 'steel-balam' || zombie.skin?.id === 'lava-balon') {
      this.unlockAchievement?.('boss-slayer');
    }
  }

  /**
   * Unlock a permanent achievement once, award bonus gold, and show a celebratory top toast.
   * @param {string} id
   */
  unlockAchievement(id) {
    const def = achievementById(id);
    if (!def) return false;
    const save = this.registry?.get?.('saveManager');
    const newly = save?.unlockAchievement?.(id);
    if (!newly) return false;
    this.gold += def.bonusGold || 0;
    this.registry?.set?.('gold', this.gold);
    this.audio?.playCoin?.();
    if (this.add?.rectangle && this.add?.text && this.tweens?.add) {
      const d = HUD_DEPTH + 95;
      const cx = GAME_WIDTH / 2;
      const hasAchUi = this.textures?.exists?.(PIXELLAB_KEYS.uiAchievements) && this.add.image;
      const bg = hasAchUi
        ? this.add
            .image(cx, 66, PIXELLAB_KEYS.uiAchievements)
            .setDisplaySize(440, 108)
            .setScrollFactor(0)
            .setDepth(d)
        : this.add
            .rectangle(cx, 54, 420, 42, 0x1a1208, 0.94)
            .setStrokeStyle(2.5, 0xffd54f, 1)
            .setScrollFactor(0)
            .setDepth(d);
      const txt = this.add.text(cx, hasAchUi ? 74 : 54, `🏆 成就解鎖：${def.icon} ${def.titleZh} (+${def.bonusGold}G)`, {
        fontFamily: 'sans-serif',
        fontSize: '15px',
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      }).setOrigin(0.5).setScrollFactor(0).setDepth(d + 1);
      this.tweens.add({
        targets: [bg, txt],
        alpha: 0,
        delay: 2400,
        duration: 450,
        onComplete: () => {
          if (bg.active) bg.destroy();
          if (txt.active) txt.destroy();
        },
      });
    }
    return true;
  }

  /**
   * Endless Survival mode loop: escalating zombies + alternating Boss every 55s.
   * @param {number} deltaSec
   */
  _tickEndless(deltaSec) {
    const dt = Math.max(0, Number(deltaSec) || 0);
    this._endlessElapsed += dt;
    if (this._endlessElapsed >= 60) this.unlockAchievement?.('endless-survivor');
    const scale = 1 + this._endlessElapsed / 75;
    const interval = Math.max(0.85, 2.3 - this._endlessElapsed * 0.012);
    this._endlessSpawnAcc += dt;
    if (this._endlessSpawnAcc >= interval) {
      this._endlessSpawnAcc -= interval;
      const pool = ['office-worker-v2', 'delivery', 's4-delivery', 'slime', 'sprinter', 'exploder', 'riot', 'trashcan', 'cyborg', 'brute'];
      const skin = pool[Math.floor(Math.random() * pool.length)];
      this._spawnZombie({
        wave: Math.max(1, Math.floor(this._endlessElapsed / 30) + 1),
        archetype: {
          hp: Math.round(70 * scale),
          speed: Math.min(54, Math.round(36 + this._endlessElapsed * 0.08)),
          dps: Math.round(8 * scale),
          gold: 16,
          variant: skin === 'sprinter' ? 'runner' : 'walker',
          skin,
        },
      });
    }
    // Endless Survival Weapon Airdrop: unlock a new support weapon every 25s so arsenal escalates!
    if (this._endlessElapsed >= this._endlessNextAirdropSec) {
      this._endlessNextAirdropSec += 25;
      const unlockOrder = ['sling', 'bubble', 'frost', 'lightning', 'flame'];
      const nextWeapon = unlockOrder.find((id) => !this.ownedWeapons.includes(id));
      if (nextWeapon) {
        this.ownedWeapons = [...this.ownedWeapons, nextWeapon];
        this.registry?.set?.('ownedWeapons', this.ownedWeapons);
        this.defenders?.weapons?.setOwnedWeapons?.(this.ownedWeapons);
        if (this.defenders) {
          this.defenders._dualLoadout = true;
          this.defenders._subWeapons = this.ownedWeapons.filter((id) => id !== 'water');
          this.defenders.selectSubWeapon?.(nextWeapon);
        }
        this.weaponHotbar?.setOwnedWeapons?.(this.ownedWeapons, nextWeapon);
        this.audio?.playWeaponSwap?.();
        const label = WEAPON_TRAITS[nextWeapon]?.label || nextWeapon.toUpperCase();
        this._showBanner?.({
          title: `AIRDROP: ${label.toUpperCase()}!`,
          zh: `⚡ 空投增援：解鎖新副武【${label}】自動開火！`,
          hold: 1600,
          ribbon: true,
          accent: 0x69f0ae,
        });
      }
    }
    if (this._endlessElapsed >= this._endlessNextBgSec) {
      this._endlessNextBgSec += 45;
      this._endlessBgIndex = (this._endlessBgIndex || 0) + 1;
      const swapped = drawPixellabSky(this, this._endlessBgIndex, this._pixellabSkyImg);
      if (swapped?.img) {
        this._pixellabSkyImg = swapped.img;
        this._showBanner?.({ title: `新戰區：${swapped.titleZh}`, hold: 1400, ribbon: true, accent: 0x4fc3f7 });
      }
    }
    if (this._endlessElapsed >= this._endlessNextBossSec) {
      this._endlessNextBossSec += 55;
      if (Math.floor(this._endlessNextBossSec / 55) % 2 === 0) {
        this._spawnSteelBalamBoss();
      } else {
        const y = (grassYMin() + grassYMax()) / 2;
        const scale = this._partyChallengeScale(true);
        const arch = applyZombieRoleToSpawn({
          hp: Math.round(2800 * scale.hpMul),
          speed: 26,
          dps: Math.round(28 * scale.dpsMul),
          gold: 50,
          variant: 'tank',
          skin: 'lava-balon',
        });
        const boss = new Zombie(this, { x: 0, y, hp: arch.hp, speed: arch.speed, dps: arch.dps, wave: 5, variant: 'tank', skin: 'lava-balon', gold: 50, roleSpec: arch.roleSpec });
        boss.placeAt(zombieSpawnWorldX(boss.displayHalf));
        this.zombies.push(boss);
      }
      this._showBanner({ title: 'ENDLESS BOSS INCOMING!', zh: '⚠ 無盡首領降臨！', hold: 1600, ribbon: true, accent: 0xff5252 });
    }
  }

  /**
   * Drop joystick / SWAP opacity while a body covers them. The onboarding
   * hint lives under the top HUD, not on the bottom lane.
   */
  _syncControlFade() {
    const controls = this.touchControls;
    if (!controls?.bodyCoversControl) return;
    const cam = this.cameras.main;
    let joy = false;
    let swap = false;
    for (const z of this.zombies) {
      if (!z.alive || !z.body) continue;
      // Controls are screen-space. Zombie x is world x (camera scrolls).
      const screenX = z.x - cam.scrollX;
      if (!joy && controls.bodyCoversControl('joy', screenX, z.y, z.displayHalf, z.visualTop)) {
        joy = true;
      }
      if (!swap && controls.bodyCoversControl('swap', screenX, z.y, z.displayHalf, z.visualTop)) {
        swap = true;
      }
      if (joy && swap) break;
    }
    controls.setCombatFade(joy, swap);
  }

  _pinOverlay(go) {
    go.setScrollFactor(0);
    return go;
  }

  _onWin() {
    if (this.ended) return;
    this.ended = true;
    this.audio?.playVictory();
    const wallRatio = this.barricade?.maxHp > 0 ? Math.max(0, this.barricade.hp / this.barricade.maxHp) : 1;
    const maxCombo = this.comboHud?.maxCombo || 0;
    const kills = this.comboHud?.totalKills || 0;
    const rankInfo = computeStageRank({ wallRatio, maxCombo, stage: this.stage });
    this.gold += rankInfo.bonusGold;
    if (wallRatio >= 0.9) this.unlockAchievement?.('perfect-wall');
    const save = this.registry.get('saveManager');
    save?.recordArcadeStats?.({ maxCombo });
    this.registry.set('gold', this.gold);
    save?.saveRunProgress?.({
      stage: this.stage,
      gold: this.gold,
      ownedWeapons: this.ownedWeapons,
      ownedPets: this.ownedPets,
      upgrades: this.weaponUpgrades,
      perks: this.perks,
    });
    this._clearBanner();

    // Top 10: Grand Campaign Finale Victory Modal on Stage 10 Clear ("晨光中學防衛成功！")!
    if (!this.endless && this.stage >= PLAYABLE_STAGE_CAP) {
      this._showCampaignFinaleModal({ rankInfo, kills, maxCombo, wallRatio });
      return;
    }

    const d = HUD_DEPTH + 100;
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const overlay = this._pinOverlay(
      this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.58).setDepth(d)
    );
    addKitImage(this, cx, cy, UI.dialog, { depth: d + 1 });
    if (this.textures?.exists?.(PIXELLAB_KEYS.uiStarsRating) && this.add?.image) {
      this._pinOverlay(
        this.add.image(cx, cy - 136, PIXELLAB_KEYS.uiStarsRating).setDisplaySize(244, 104).setDepth(d + 2)
      );
    }
    addKitText(this, cx, cy - 84, `STAGE ${this.stage} CLEAR`, {
      font: FONT_HUD,
      size: 28,
      depth: d + 3,
    });
    this._pinOverlay(
      this.add.text(cx, cy - 38, `RANK ${rankInfo.rank}  •  ${rankInfo.titleZh}`, {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: rankInfo.color,
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 4,
      }).setOrigin(0.5).setDepth(d + 3)
    );
    this._pinOverlay(
      this.add.text(
        cx,
        cy + 4,
        `擊殺 ${kills}   |   最高連殺 ${maxCombo}   |   城牆 ${Math.round(wallRatio * 100)}%`,
        {
          fontFamily: 'sans-serif',
          fontSize: '14px',
          color: '#2a2118',
          fontStyle: 'bold',
        }
      ).setOrigin(0.5).setDepth(d + 3)
    );
    this._pairIconText(cx, cy + 44, UI.ready, `GOLD ${this.gold} (+${rankInfo.bonusGold}G)`, {
      font: FONT_INK,
      size: 16,
      tint: INK_TINT,
      color: '#2a2118',
      depth: d + 3,
    });

    // Tide line (and the stage-3 rumble) sit above the card. The shop
    // waits out the toast. No clerk speaks on the next scene.
    let hold = 1500;
    if (this._narration) {
      const lines = [NARRATION.tide];
      if (this.stage === 3) lines.push(NARRATION.rumble);
      this._narration.say('clear', lines, { style: 'slim', y: 92, depth: d + 30 });
      hold = Math.max(hold, this._narration.msUntilIdle());
    }

    // Victory bed plays through this hold, then Shop starts bgm-shop.
    const goShop = () => {
      overlay.destroy();
      this.scene.start('ShopScene', {
        stage: this.stage,
        gold: this.gold,
        characterId: this.characterId,
        selectedPetId: this.ownedPets[0] || this.selectedPetId,
        ownedWeapons: this.ownedWeapons,
        ownedPets: this.ownedPets,
        upgrades: this.weaponUpgrades,
        perks: this.perks,
      });
    };
    if (hold <= 1500) this.time.delayedCall(1500, goShop);
    else this.time.delayedCall(hold, goShop);
  }

  /**
   * Top 10: Stage 10 Campaign Grand Finale Celebration Screen ("🏆 晨光中學防衛成功！SCHOOL SAVED!")
   * with 1-click Carry-Over into Endless+ Survival Mode!
   * @param {{ rankInfo: any, kills: number, maxCombo: number, wallRatio: number }} summary
   */
  _showCampaignFinaleModal({ rankInfo, kills, maxCombo, wallRatio }) {
    const d = HUD_DEPTH + 120;
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    this._pinOverlay(this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x050a14, 0.82).setDepth(d));
    const card = this._pinOverlay(
      this.add
        .rectangle(cx, cy, 560, 420, 0x0e1a2b, 0.97)
        .setStrokeStyle(3.5, 0xffd54f, 1)
        .setDepth(d + 1)
    );
    void card;
    if (this.textures?.exists?.(PIXELLAB_KEYS.uiStarsRating) && this.add?.image) {
      this._pinOverlay(
        this.add.image(cx, cy - 188, PIXELLAB_KEYS.uiStarsRating).setDisplaySize(220, 92).setDepth(d + 2)
      );
    }
    this._pinOverlay(
      this.add
        .text(cx, cy - 134, '🏆 晨光中學防衛成功！SCHOOL SAVED!', {
          fontFamily: 'sans-serif',
          fontSize: '25px',
          color: '#ffe082',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(d + 3)
    );
    this._pinOverlay(
      this.add
        .text(cx, cy - 96, `第 10 關終極戰役全破  •  RANK ${rankInfo.rank}（${rankInfo.titleZh}）`, {
          fontFamily: 'sans-serif',
          fontSize: '17px',
          color: rankInfo.color,
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(d + 3)
    );
    const petMap = { phoenix: '火鳳凰', panda: '冰熊貓', lion: '雷獅子', dragon: '青龍' };
    const squadStr = this.ownedPets?.length
      ? this.ownedPets.map((id) => petMap[id] || id).join(' · ')
      : '單騎孤勇學生';
    this._pinOverlay(
      this.add
        .text(
          cx,
          cy - 44,
          `本關擊殺：${kills}    ｜    最高連殺：${maxCombo}    ｜    校門完整度：${Math.round(wallRatio * 100)}%\n出戰神獸小隊：${squadStr}    ｜    持有武器：${this.ownedWeapons.length}/6 把`,
          {
            fontFamily: 'sans-serif',
            fontSize: '14px',
            color: '#e0f7fa',
            align: 'center',
            lineSpacing: 8,
            fontStyle: 'bold',
          }
        )
        .setOrigin(0.5)
        .setDepth(d + 3)
    );
    this._pinOverlay(
      this.add
        .text(cx, cy + 16, `💰 總金幣 GOLD ${this.gold}（含終局過關獎金 +${rankInfo.bonusGold}G）`, {
          fontFamily: 'sans-serif',
          fontSize: '17px',
          color: '#ffd54f',
          fontStyle: 'bold',
          stroke: '#000000',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(d + 3)
    );

    const makeActionBtn = (by, label, fillCol, strokeCol, onClick) => {
      const bg = this._pinOverlay(
        this.add
          .rectangle(cx, by, 410, 48, fillCol, 0.96)
          .setStrokeStyle(2.5, strokeCol, 1)
          .setDepth(d + 3)
          .setInteractive({ useHandCursor: true })
      );
      const txt = this._pinOverlay(
        this.add
          .text(cx, by, label, {
            fontFamily: 'sans-serif',
            fontSize: '17px',
            color: '#ffffff',
            fontStyle: 'bold',
            stroke: '#000000',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(d + 4)
      );
      bg.on('pointerdown', onClick);
      return { bg, txt };
    };

    makeActionBtn(cy + 82, '♾  帶著全套神裝挑戰無盡模式 (ENDLESS+)', 0x1b4332, 0x69f0ae, () => {
      this.audio?.playUiClick?.();
      this.scene.start('StageScene', {
        stage: this.stage,
        endless: true,
        gold: this.gold,
        characterId: this.characterId,
        selectedPetId: this.ownedPets[0] || this.selectedPetId,
        ownedWeapons: this.ownedWeapons,
        ownedPets: this.ownedPets,
        upgrades: this.weaponUpgrades,
        perks: this.perks,
      });
    });

    makeActionBtn(cy + 144, '🏠  榮譽返回主畫面 (MAIN MENU)', 0x1e293b, 0x80deea, () => {
      this.audio?.playUiClick?.();
      this.scene.start('TitleScene', { nightClose: true });
    });
  }

  _onLose() {
    if (this.ended) return;
    this.ended = true;
    this.audio?.playFenceBreak?.();
    this.audio?.playGameOver();
    // Failed attempt does not keep kill gold. The next run starts at the
    // purse this attempt was given (0 from Boot, or Shop gold after a win).
    this.registry.set('gold', this.runStartGold);
    this._clearBanner();
    this._narration?.destroy();
    this._narration = null;

    const d = HUD_DEPTH + 100;
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const survived = this.endless
      ? Math.floor(this._endlessElapsed || 0)
      : Math.floor(this.waveManager.getElapsed());
    this.registry.get('saveManager')?.recordArcadeStats?.({
      endlessSec: this.endless ? survived : 0,
      maxCombo: this.comboHud?.maxCombo || 0,
    });

    this._pinOverlay(
      this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, 0x1a0000, 0.7).setDepth(d)
    );
    addKitImage(this, cx, cy, UI.dialog, { depth: d + 1 });
    // PIXELLAB_HOOK: ui-dialog-quit is cataloged. This card stays ui-dialog-panel.
    // Header is navy, so outlined Latin and cream Chinese live there.
    // The parchment body only has room for one line plus the scale-2 button.
    this._pairIconText(cx, cy - 76, UI.gameover, 'GAME OVER', {
      font: FONT_HUD,
      size: 32,
      depth: d + 3,
    });
    addKitText(this, cx, cy - 42, NARRATION.gameOver, {
      system: true,
      size: 18,
      color: '#f6e7c2',
      depth: d + 3,
    });
    addKitText(this, cx, cy - 16, `RETRY STARTS AT ${this.runStartGold} GOLD`, {
      font: FONT_HUD,
      size: 16,
      depth: d + 3,
    });
    this._pairIconText(cx, cy + 22, UI.damage, `SURVIVED ${survived}s  GOLD ${this.gold}`, {
      font: FONT_INK,
      size: 16,
      tint: INK_TINT,
      color: '#2a2118',
      depth: d + 3,
    });
    addParchmentButton(
      this,
      cx,
      cy + 78,
      'RETRY',
      () => {
        // Retry resets run gold to the purse this attempt started with.
        this.scene.start('StageScene', {
          stage: this.stage,
          gold: this.runStartGold,
          characterId: this.characterId,
          selectedPetId: this.selectedPetId,
        });
      },
      { scale: 2, depth: d + 4 }
    );
  }

  /**
   * Icon then bitmap label, centered as a pair. Missing icons leave the label centered.
   * @param {number} x
   * @param {number} y
   * @param {string} iconKey
   * @param {string} label
   * @param {object} textOpts
   */
  _pairIconText(x, y, iconKey, label, textOpts) {
    const title = addKitText(this, x, y, label, textOpts);
    const icon = addKitImage(this, x, y, iconKey, { depth: textOpts.depth, scrollFactor: 0 });
    if (icon && title) {
      const gap = 8;
      const tw = title.width || 0;
      const iw = icon.displayWidth || 32;
      const total = iw + gap + tw;
      icon.setPosition(x - total / 2 + iw / 2, y);
      title.setPosition(x - total / 2 + iw + gap + tw / 2, y);
    }
    return title;
  }
}
