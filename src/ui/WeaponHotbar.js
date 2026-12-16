import { OWNED_WEAPON_ORDER, WEAPON_TRAITS } from '../assets/heroDeploy.js';
import { GAME_HEIGHT, GAME_WIDTH } from '../data/waves.js';
import { HUD_DEPTH } from '../systems/DepthView.js';

const SHORT_NAMES = {
  water: 'WATER',
  sling: 'SLING',
  bubble: 'BUBBLE',
  lightning: 'LIGHTNING',
  frost: 'FROST',
  flame: 'FLAME',
};

/**
 * Horizontal 6-slot weapon hotbar at bottom-center of StageScene.
 * Keys 1–6 (and mouse/touch clicks) switch directly to each weapon slot.
 * Slot 1 is the always-active Water Cannon (MAIN); slots 2–6 are support sub-weapons (SUB).
 */
export class WeaponHotbar {
  /**
   * @param {Phaser.Scene} scene
   * @param {{
   *   ownedWeapons: string[],
   *   upgrades?: Record<string, number>,
   *   activeSubId?: string|null,
   *   onSelect: (id: string, slotIndex: number) => void
   * }} opts
   */
  constructor(scene, opts) {
    this.scene = scene;
    this._owned = new Set(Array.isArray(opts?.ownedWeapons) ? opts.ownedWeapons : ['water']);
    this._upgrades = opts?.upgrades || {};
    this._activeSubId = opts?.activeSubId || null;
    this._onSelect = opts?.onSelect || (() => {});

    const slotW = 86;
    const slotH = 56;
    const gap = 8;
    const count = OWNED_WEAPON_ORDER.length;
    const totalW = count * slotW + (count - 1) * gap;
    const startX = GAME_WIDTH / 2 - totalW / 2 + slotW / 2;
    const y = GAME_HEIGHT - 36;
    const depth = HUD_DEPTH + 14;

    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(depth);
    /** @type {Array<{ id: string, index: number, bg: any, badge: any, label: any, stateTxt: any, icon: any }>} */
    this.slots = [];

    OWNED_WEAPON_ORDER.forEach((id, index) => {
      const x = startX + index * (slotW + gap);
      const trait = WEAPON_TRAITS[id];
      const bg = scene.add
        .rectangle(x, y, slotW, slotH, 0x0f1924, 0.88)
        .setStrokeStyle(2, 0x455a64, 0.9)
        .setScrollFactor(0)
        .setDepth(depth)
        .setInteractive({ useHandCursor: true });
      bg.on('pointerdown', () => this._onSelect(id, index));

      const numBadge = scene.add
        .text(x - slotW / 2 + 6, y - slotH / 2 + 4, String(index + 1), {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#cfd8dc',
          fontStyle: 'bold',
        })
        .setOrigin(0, 0)
        .setScrollFactor(0)
        .setDepth(depth + 2);

      const stateTxt = scene.add
        .text(x + slotW / 2 - 5, y - slotH / 2 + 4, '', {
          fontFamily: 'monospace',
          fontSize: '10px',
          color: '#ffe082',
          fontStyle: 'bold',
        })
        .setOrigin(1, 0)
        .setScrollFactor(0)
        .setDepth(depth + 2);

      const iconKey = `icon-${id}`;
      let icon = null;
      if (scene.textures?.exists?.(iconKey)) {
        icon = scene.add
          .image(x, y - 3, iconKey)
          .setOrigin(0.5, 0.5)
          .setScale(0.62)
          .setScrollFactor(0)
          .setDepth(depth + 1);
      } else {
        icon = scene.add
          .rectangle(x, y - 3, 22, 14, trait?.tint || 0x90a4ae, 1)
          .setScrollFactor(0)
          .setDepth(depth + 1);
      }

      const lv = this._upgrades[id] || 0;
      const shortName = SHORT_NAMES[id] || id.toUpperCase();
      const label = scene.add
        .text(x, y + slotH / 2 - 4, lv > 0 ? `${shortName} +${lv}` : shortName, {
          fontFamily: 'monospace',
          fontSize: shortName.length >= 8 ? '10px' : '11px',
          color: '#eceff1',
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 1)
        .setScrollFactor(0)
        .setDepth(depth + 2);

      this.root.add([bg, icon, numBadge, stateTxt, label]);
      this.slots.push({ id, index, bg, badge: numBadge, label, stateTxt, icon });
    });

    this.refresh(this._activeSubId);
  }

  /**
   * Update owned weapons dynamically (e.g. Endless Mode weapon airdrops) and refresh slots.
   * @param {string[]} ownedWeapons
   * @param {string|null|undefined} [activeSubId]
   */
  setOwnedWeapons(ownedWeapons, activeSubId) {
    this._owned = new Set(Array.isArray(ownedWeapons) ? ownedWeapons : []);
    this.refresh(activeSubId ?? this._activeSubId);
  }

  /**
   * Update visual highlights for active main/sub weapon and locked slots.
   * @param {string|null|undefined} activeSubId
   */
  refresh(activeSubId) {
    this._activeSubId = activeSubId || null;
    for (const s of this.slots) {
      const owned = this._owned.has(s.id);
      const isMain = s.id === 'water' && owned;
      const isActiveSub = owned && s.id !== 'water' && s.id === this._activeSubId;
      if (!owned) {
        s.bg.setFillStyle(0x0b1016, 0.52);
        s.bg.setStrokeStyle(1.5, 0x37474f, 0.5);
        s.icon?.setAlpha?.(0.28);
        s.label?.setAlpha?.(0.45);
        s.badge?.setAlpha?.(0.45);
        s.stateTxt?.setText?.('LOCK').setColor('#78909c');
      } else if (isMain) {
        s.bg.setFillStyle(0x0d2838, 0.94);
        s.bg.setStrokeStyle(2.5, 0x4fc3f7, 1);
        s.icon?.setAlpha?.(1);
        s.label?.setAlpha?.(1);
        s.badge?.setAlpha?.(1);
        s.stateTxt?.setText?.('MAIN蓄力').setColor('#81d4fa');
      } else if (isActiveSub) {
        s.bg.setFillStyle(0x2b2410, 0.96);
        s.bg.setStrokeStyle(3, 0xffe066, 1);
        s.icon?.setAlpha?.(1);
        s.label?.setAlpha?.(1);
        s.badge?.setAlpha?.(1);
        s.stateTxt?.setText?.('SUB自動').setColor('#ffe066');
      } else {
        s.bg.setFillStyle(0x13202c, 0.88);
        s.bg.setStrokeStyle(1.5, 0x607d8b, 0.85);
        s.icon?.setAlpha?.(0.85);
        s.label?.setAlpha?.(0.88);
        s.badge?.setAlpha?.(0.88);
        s.stateTxt?.setText?.('');
      }
    }
  }

  destroy() {
    this.root?.destroy?.(true);
    this.root = null;
    this.slots = [];
  }
}
