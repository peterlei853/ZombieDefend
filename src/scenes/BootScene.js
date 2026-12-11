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
    const barW = 420;
    const barH = 22;

    const title = this.add.text(cx, cy - 46, 'ZOMBIE DEFEND', {
      fontFamily: 'monospace, sans-serif',
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#f6e7c2',
    }).setOrigin(0.5);

    const track = this.add.rectangle(cx, cy, barW + 8, barH + 8, 0x18202c, 1);
    track.setStrokeStyle(2, 0x8a7048);

    const fill = this.add.rectangle(cx - barW / 2, cy, 2, barH, 0x4fc3f7, 1).setOrigin(0, 0.5);

    const pctLabel = this.add.text(cx, cy + 32, 'LOADING 0%', {
      fontFamily: 'monospace, sans-serif',
      fontSize: '15px',
      color: '#9fb0c0',
    }).setOrigin(0.5);

    let maxProgress = 0;
    const onProgress = (value) => {
      const clamped = Math.min(1, Math.max(0, Number(value) || 0));
      if (clamped > maxProgress) maxProgress = clamped;
      fill.width = Math.max(2, Math.round(barW * maxProgress));
      pctLabel.setText(`LOADING ${Math.round(maxProgress * 100)}%`);
    };

    this.load.on('progress', onProgress);
    this.load.once('complete', () => {
      this.load.off('progress', onProgress);
      title.destroy();
      track.destroy();
      fill.destroy();
      pctLabel.destroy();
    });
  }

  create() {
    createLibraryAnims(this);
    registerPlayerAnims(this);
    registerZombieAnims(this);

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

    this.scene.start('TitleScene');
  }
}
