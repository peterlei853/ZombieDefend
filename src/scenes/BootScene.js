import { preloadPlayerAssets, registerPlayerAnims } from '../assets/playerSprites.js';
import { preloadZombieAssets, registerZombieAnims } from '../assets/zombieSprites.js';
import { createLibraryAnims, preloadLibrary } from '../assets/libraryAssets.js';
import { preloadPixellabAssets } from '../assets/pixellabImported.js';
import { SaveManager } from '../data/SaveManager.js';
import { spriteKeyForPet } from '../data/petSelectRoster.js';
import { preloadGameAudio } from '../systems/SoundManager.js';
import { GO_BACK_HUD_HOOK } from '../ui/goBackHudHook.js';

/**
 * Loads the library, then hands the canvas to TitleScene.
 * Title opens PetSelect before Stage. Auth and CharSelect are not in this build.
 * SaveManager restores selectedPetId for the playtest user.
 */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    this._installLoadingBar();
    preloadLibrary(this);
    preloadPixellabAssets(this);
    preloadPlayerAssets(this);
    preloadZombieAssets(this);
    preloadGameAudio(this);
  }

  _installLoadingBar() {
    if (!this.add || !this.load?.on) return;
    const width = this.scale?.width || 1280;
    const height = this.scale?.height || 720;
    const cx = width / 2;
    const cy = height / 2;
    const barW = 480;
    const barH = 26;

    // School twilight backdrop inside Phaser canvas (backs up instant HTML #school-loader)
    const sky = this.add.rectangle(cx, height * 0.34, width, height * 0.68, 0x16263b, 1);
    const ground = this.add.rectangle(cx, height * 0.84, width, height * 0.32, 0x26382e, 1);
    const card = this.add.rectangle(cx, cy, 560, 290, 0x0e1822, 0.94).setStrokeStyle(3, 0xffd54f);
    const badge = this.add.text(cx, cy - 108, '🏫 SUNRISE HIGH SCHOOL · 晨光中學', {
      fontFamily: 'sans-serif',
      fontSize: '15px',
      fontStyle: 'bold',
      color: '#ffe082',
    }).setOrigin(0.5);

    const title = this.add.text(cx, cy - 58, 'ZombieDefend', {
      fontFamily: 'monospace, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#ffe082',
    }).setOrigin(0.5);

    const story = this.add.text(cx, cy - 20, '學生們守衛校門城牆，擊退喪屍大軍！', {
      fontFamily: 'sans-serif',
      fontSize: '14px',
      color: '#cfd8dc',
    }).setOrigin(0.5);

    const track = this.add.rectangle(cx, cy + 28, barW + 8, barH + 8, 0x0a121b, 1);
    track.setStrokeStyle(2.5, 0xffd54f);

    const fill = this.add.rectangle(cx - barW / 2, cy + 28, 4, barH, 0x4fc3f7, 1).setOrigin(0, 0.5);

    const pctLabel = this.add.text(cx, cy + 72, 'Loading... 0%', {
      fontFamily: 'monospace, sans-serif',
      fontSize: '17px',
      fontStyle: 'bold',
      color: '#80deea',
    }).setOrigin(0.5);

    const uiNodes = [sky, ground, card, badge, title, story, track, fill, pctLabel];

    let maxProgress = 0;
    const onProgress = (value) => {
      const clamped = Math.min(1, Math.max(0, Number(value) || 0));
      if (clamped > maxProgress) maxProgress = clamped;
      const pct = Math.round(maxProgress * 100);
      fill.width = Math.max(4, Math.round(barW * maxProgress));
      pctLabel.setText(`Loading... ${pct}%`);
      globalThis.window?.__ZD_LOADER?.setProgress?.(maxProgress, 'Loading...');
    };

    this.load.on('progress', onProgress);
    this.load.once('complete', () => {
      this.load.off('progress', onProgress);
      for (const n of uiNodes) n?.destroy?.();
    });
  }

  create() {
    createLibraryAnims(this);
    registerPlayerAnims(this);
    registerZombieAnims(this);

    // Restore persisted user mute / volume settings onto Phaser sound manager
    try {
      const ls = globalThis.window?.localStorage;
      if (ls && this.sound) {
        const savedMute = ls.getItem('zd_audio_mute');
        const savedVol = Number(ls.getItem('zd_audio_vol'));
        if (savedMute === '1') this.sound.mute = true;
        else if (savedMute === '0') this.sound.mute = false;
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
          this.sound.volume = savedVol;
        }
      }
    } catch (_) {}

    const authStub = {
      loggedIn: true,
      userId: 'playtest-user',
      characterId: 'default',
    };
    this.registry.set('auth', authStub);
    this.registry.set('gold', this.registry.get('gold') ?? 0);
    this.registry.set('characterId', authStub.characterId);
    this.registry.set('stage', this.registry.get('stage') ?? 1);

    const save = new SaveManager();
    save.bind(authStub.userId);
    const selectedPetId = save.getSelectedPetId();
    this.registry.set('saveManager', save);
    this.registry.set('gold', save.getGold());
    this.registry.set('stage', save.getStage());
    this.registry.set('ownedWeapons', save.getOwnedWeapons());
    this.registry.set('ownedPets', save.getOwnedPets());
    this.registry.set('weaponUpgrades', save.getUpgrades());
    this.registry.set('perks', save.getPerks());
    this.registry.set('shopItems', save.getShopItems());
    this.registry.set('selectedPetId', selectedPetId);
    this.registry.set('selectedPetSpriteKey', spriteKeyForPet(selectedPetId));
    // PIXELLAB_HOOK: GO! / Back! art keys. Gameplay owns the press.
    this.registry.set('goBackHudHook', GO_BACK_HUD_HOOK);

    globalThis.window?.__ZD_LOADER?.hide?.();
    this.scene.start('TitleScene');
  }
}
