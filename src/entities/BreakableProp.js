import { GAME_CONFIG } from '../data/GameConfig.js';
import { PIXELLAB_KEYS } from '../assets/pixellabImported.js';
import { depthFromY, displayScaleFromY, layoutPx } from '../systems/DepthView.js';
import { spawnFragments } from '../systems/combatJuice.js';
import { KitHpBar } from '../ui/uiKit.js';

let _propId = 100000;

/**
 * Catalog of breakable battlefield clutter and explosive oil barrels.
 * `explosive: true` triggers a large AoE blast that damages zombies and chains
 * into nearby barrels/clutter. Non-explosive clutter drops bonus gold when smashed.
 */
export const BREAKABLE_PROP_TYPES = Object.freeze({
  'oil-barrel': {
    id: 'oil-barrel',
    textureKey: 'prop-oil-barrel',
    label: '汽油桶',
    maxHp: 35,
    scaleMul: 1.05,
    explosive: true,
    blastRadiusFieldPx: 145,
    blastBaseDamage: 140,
    blastStageScale: 35,
    goldMin: 0,
    goldMax: 0,
    fallbackColor: 0xd32f2f,
    fallbackStroke: 0xffd54f,
    fallbackW: 32,
    fallbackH: 42,
  },
  barrel: {
    id: 'barrel',
    textureKey: 'prop-barrel',
    label: '大型油桶',
    maxHp: 45,
    scaleMul: 0.85,
    explosive: true,
    blastRadiusFieldPx: 160,
    blastBaseDamage: 165,
    blastStageScale: 40,
    goldMin: 0,
    goldMax: 0,
    fallbackColor: 0xe64a19,
    fallbackStroke: 0xffab40,
    fallbackW: 36,
    fallbackH: 46,
  },
  'wood-crate': {
    id: 'wood-crate',
    textureKey: 'prop-wood-crate',
    label: '木箱',
    maxHp: 22,
    scaleMul: 1.0,
    explosive: false,
    goldMin: 10,
    goldMax: 18,
    fallbackColor: 0x8d6e63,
    fallbackStroke: 0x4e342e,
    fallbackW: 36,
    fallbackH: 36,
  },
  crate: {
    id: 'crate',
    textureKey: 'prop-crate',
    label: '大木箱',
    maxHp: 50,
    scaleMul: 0.78,
    explosive: false,
    goldMin: 15,
    goldMax: 24,
    fallbackColor: 0x795548,
    fallbackStroke: 0x3e2723,
    fallbackW: 44,
    fallbackH: 36,
  },
  'crate-stack': {
    id: 'crate-stack',
    textureKey: 'prop-crate-stack',
    label: '疊箱',
    maxHp: 55,
    scaleMul: 0.88,
    explosive: false,
    goldMin: 16,
    goldMax: 26,
    fallbackColor: 0xa1887f,
    fallbackStroke: 0x4e342e,
    fallbackW: 40,
    fallbackH: 42,
  },
  'cardboard-box': {
    id: 'cardboard-box',
    textureKey: 'prop-cardboard-box',
    label: '紙箱',
    maxHp: 20,
    scaleMul: 1.1,
    explosive: false,
    goldMin: 6,
    goldMax: 12,
    fallbackColor: 0xbcaaa4,
    fallbackStroke: 0x6d4c41,
    fallbackW: 28,
    fallbackH: 26,
  },
  'trash-bags': {
    id: 'trash-bags',
    textureKey: 'prop-trash-bags',
    label: '垃圾袋',
    maxHp: 25,
    scaleMul: 0.82,
    explosive: false,
    goldMin: 8,
    goldMax: 14,
    fallbackColor: 0x455a64,
    fallbackStroke: 0x263238,
    fallbackW: 34,
    fallbackH: 30,
  },
  'traffic-cone': {
    id: 'traffic-cone',
    textureKey: 'prop-traffic-cone',
    label: '交通錐',
    maxHp: 18,
    scaleMul: 1.05,
    explosive: false,
    goldMin: 5,
    goldMax: 10,
    fallbackColor: 0xff7043,
    fallbackStroke: 0xffffff,
    fallbackW: 22,
    fallbackH: 28,
  },
  // --- PixelLab Imported Street Props ---
  'gas-pump': {
    id: 'gas-pump',
    textureKey: PIXELLAB_KEYS.propGasPump,
    label: '復古加油機',
    maxHp: 52,
    scaleMul: 0.95,
    explosive: true,
    blastRadiusFieldPx: 195,
    blastBaseDamage: 210,
    blastStageScale: 45,
    goldMin: 0,
    goldMax: 0,
    fallbackColor: 0xc62828,
    fallbackStroke: 0xffd54f,
    fallbackW: 38,
    fallbackH: 52,
  },
  'water-cooler': {
    id: 'water-cooler',
    textureKey: PIXELLAB_KEYS.propWaterCooler,
    label: '飲水機',
    maxHp: 28,
    scaleMul: 1.05,
    explosive: false,
    wetSplash: true,
    wetRadiusFieldPx: 145,
    goldMin: 10,
    goldMax: 16,
    fallbackColor: 0x29b6f6,
    fallbackStroke: 0xe1f5fe,
    fallbackW: 28,
    fallbackH: 42,
  },
  'jersey-barrier': {
    id: 'jersey-barrier',
    textureKey: PIXELLAB_KEYS.propJerseyBarrier,
    label: '水泥路障',
    maxHp: 48,
    scaleMul: 0.92,
    explosive: false,
    goldMin: 18,
    goldMax: 28,
    fallbackColor: 0x78909c,
    fallbackStroke: 0x37474f,
    fallbackW: 48,
    fallbackH: 34,
  },
  'tire-stack': {
    id: 'tire-stack',
    textureKey: PIXELLAB_KEYS.propTireStack,
    label: '輪胎堆',
    maxHp: 28,
    scaleMul: 0.9,
    explosive: false,
    goldMin: 12,
    goldMax: 20,
    fallbackColor: 0x263238,
    fallbackStroke: 0x546e7a,
    fallbackW: 40,
    fallbackH: 40,
  },
  'news-kiosk': {
    id: 'news-kiosk',
    textureKey: PIXELLAB_KEYS.propNewsKiosk,
    label: '報紙販賣機',
    maxHp: 30,
    scaleMul: 0.92,
    explosive: false,
    goldMin: 14,
    goldMax: 24,
    fallbackColor: 0x1e88e5,
    fallbackStroke: 0xbbdefb,
    fallbackW: 36,
    fallbackH: 44,
  },
  pallet: {
    id: 'pallet',
    textureKey: PIXELLAB_KEYS.propPallet,
    label: '木棧板堆',
    maxHp: 26,
    scaleMul: 0.9,
    explosive: false,
    goldMin: 8,
    goldMax: 15,
    fallbackColor: 0x8d6e63,
    fallbackStroke: 0x4e342e,
    fallbackW: 44,
    fallbackH: 36,
  },
});

export const EXPLOSIVE_PROP_IDS = Object.freeze(['oil-barrel', 'barrel', 'gas-pump']);
export const CLUTTER_PROP_IDS = Object.freeze([
  'wood-crate',
  'crate',
  'crate-stack',
  'cardboard-box',
  'trash-bags',
  'traffic-cone',
  'water-cooler',
  'jersey-barrier',
  'tire-stack',
  'news-kiosk',
  'pallet',
]);

/**
 * Single breakable battlefield prop (clutter crate or explosive oil barrel).
 * Implements the same target surface as `Zombie` (`id`, `alive`, `body`, `x`, `y`,
 * `visualTop`, `bodyCenterY`, `getBounds()`, `takeDamage()`) so player weapons
 * hit it seamlessly.
 */
export class BreakableProp {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ typeId: string, x: number, y: number, stage?: number, onDestroyed?: (prop: BreakableProp, hit?: object) => void }} cfg
   */
  constructor(scene, cfg) {
    this.scene = scene;
    this.kind = 'prop';
    this.id = ++_propId;
    this.spec = BREAKABLE_PROP_TYPES[cfg.typeId] || BREAKABLE_PROP_TYPES['wood-crate'];
    this.stage = Math.max(1, Math.floor(Number(cfg.stage) || 1));
    this.maxHp = this.spec.maxHp;
    this.hp = this.maxHp;
    this.alive = true;
    this.explosive = !!this.spec.explosive;
    this.goldValue = 0; // Bonus gold drops through LootDropManager on break
    this._onDestroyed = typeof cfg.onDestroyed === 'function' ? cfg.onDestroyed : null;
    this._flashToken = 0;
    this._baseX = cfg.x;
    this._baseY = cfg.y;
    this.scale = displayScaleFromY(cfg.y) * (this.spec.scaleMul || 1);

    const hasTex = !!(scene.textures?.exists?.(this.spec.textureKey));
    this._isSprite = hasTex;
    if (hasTex && scene.add?.image) {
      const img = scene.add.image(cfg.x, cfg.y, this.spec.textureKey);
      img.setOrigin(0.5, 1);
      img.setScale(this.scale);
      img.setDepth(depthFromY(cfg.y));
      this.body = img;
    } else if (scene.add?.rectangle) {
      const rect = scene.add.rectangle(
        cfg.x,
        cfg.y,
        this.spec.fallbackW * this.scale,
        this.spec.fallbackH * this.scale,
        this.spec.fallbackColor
      );
      rect.setOrigin?.(0.5, 1);
      rect.setStrokeStyle?.(2, this.spec.fallbackStroke);
      rect.setDepth?.(depthFromY(cfg.y));
      this.body = rect;
    } else {
      this.body = null;
    }

    // Subtle pulsing danger halo + red warning flash on explosive barrels/gas pumps
    this._dangerRing = null;
    this._redGlow = null;
    this._flashEvent = null;
    this._flashRedOn = false;
    if (this.explosive && scene.add?.ellipse) {
      const rx = Math.max(layoutPx(24), this.displayHalf * 1.15);
      const ry = Math.max(layoutPx(9), rx * 0.36);
      const ring = scene.add.ellipse(cfg.x, cfg.y - layoutPx(2), rx * 2, ry * 2, 0xff1744, 0.28);
      ring.setStrokeStyle?.(2.5, 0xff5252, 0.95);
      ring.setDepth?.(depthFromY(cfg.y, -2));
      this._dangerRing = ring;
      scene.tweens?.add?.({
        targets: ring,
        alpha: { from: 0.28, to: 0.95 },
        scaleX: { from: 0.94, to: 1.08 },
        scaleY: { from: 0.94, to: 1.08 },
        duration: 460,
        yoyo: true,
        repeat: -1,
      });

      // Soft pulsing red beacon glow over the barrel body
      const glowR = Math.max(layoutPx(18), this.displayHalf * 0.9);
      const glow = scene.add.ellipse(cfg.x, this.bodyCenterY, glowR * 2, glowR * 2.1, 0xff1744, 0.28);
      glow.setDepth?.(depthFromY(cfg.y, 1));
      this._redGlow = glow;
      scene.tweens?.add?.({
        targets: glow,
        alpha: { from: 0.06, to: 0.42 },
        duration: 420,
        yoyo: true,
        repeat: -1,
      });
    }
    // Periodic red tint flash directly on the explosive barrel/gas-pump sprite
    if (this.explosive && this.body && scene.time?.addEvent) {
      this._flashEvent = scene.time.addEvent({
        delay: 420,
        loop: true,
        callback: () => {
          if (!this.alive || !this.body?.active) return;
          this._flashRedOn = !this._flashRedOn;
          if (this._isSprite && typeof this.body.setTint === 'function') {
            if (this._flashRedOn) this.body.setTint(0xff4444);
            else if (this.hp / this.maxHp <= 0.5) this.body.setTint(0xff9e80);
            else this.body.clearTint?.();
          } else if (typeof this.body.setFillStyle === 'function') {
            this.body.setFillStyle(this._flashRedOn ? 0xff1744 : this.spec.fallbackColor);
          }
        },
      });
    }

    // Compact HP bar above prop (always visible on explosive barrels, shown on hit for clutter)
    this._hpBar = new KitHpBar(scene, 'enemy', cfg.x, this.visualTop - layoutPx(6), {
      scrollFactor: 1,
      depth: depthFromY(cfg.y, 4),
      visible: this.explosive,
      fallback: {
        w: Math.max(layoutPx(22), Math.round(this.displayHalf * 1.1)),
        h: Math.max(4, layoutPx(3.5)),
        track: 0x0b0f14,
        fill: this.explosive ? 0xff5252 : 0xffd54f,
        outline: 0xfff6e8,
      },
    });
    this._syncBar();
  }

  get x() {
    return this.body ? this.body.x : this._baseX;
  }

  get y() {
    return this.body ? this.body.y : this._baseY;
  }

  get displayHalf() {
    if (this.body && Number.isFinite(this.body.displayWidth) && this.body.displayWidth > 0) {
      return Math.abs(this.body.displayWidth) / 2;
    }
    return (this.spec.fallbackW * this.scale) / 2;
  }

  get visualTop() {
    const h = this.body && Number.isFinite(this.body.displayHeight) && this.body.displayHeight > 0
      ? Math.abs(this.body.displayHeight)
      : this.spec.fallbackH * this.scale;
    return this.y - h;
  }

  get bodyCenterY() {
    const h = this.body && Number.isFinite(this.body.displayHeight) && this.body.displayHeight > 0
      ? Math.abs(this.body.displayHeight)
      : this.spec.fallbackH * this.scale;
    return this.y - h / 2;
  }

  getBounds() {
    if (!this.alive || !this.body) return null;
    const hw = this.displayHalf;
    return {
      left: this.x - hw,
      right: this.x + hw,
      top: this.visualTop,
      bottom: this.y,
    };
  }

  /**
   * @param {number} amount
   * @param {{ kind?: string, charge?: number, crit?: boolean }} [hit]
   * @returns {boolean} true when broken
   */
  takeDamage(amount, hit = {}) {
    if (!this.alive) return false;
    const dmg = Number(amount);
    if (!Number.isFinite(dmg) || dmg <= 0) return false;

    this.hp -= dmg;
    this._syncBar();

    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this._breakApart(hit);
      return true;
    }

    this._playHitFeedback();
    return false;
  }

  _playHitFeedback() {
    const body = this.body;
    if (!body?.active) return;
    this._hpBar?.setVisible?.(true);
    this.scene?.audio?.playBarricadeHit?.();

    // Crisp golden-white hit flash (avoids flat solid-white rectangular cutout blob)
    const token = ++this._flashToken;
    const dur = GAME_CONFIG.JUICE.HIT_FLASH_MS || 50;
    if (this._isSprite && typeof body.setTint === 'function') {
      body.setTint(0xfff59d);
    }
    this.scene?.time?.delayedCall?.(dur, () => {
      if (this._flashToken !== token || !body.active) return;
      if (this._isSprite && typeof body.clearTint === 'function') {
        if (this.explosive && this.hp / this.maxHp <= 0.5) {
          body.setTint(0xff9e80);
        } else {
          body.clearTint();
        }
      }
    });

    // Subtle rattle shake
    if (this.scene?.tweens?.add) {
      this.scene.tweens.killTweensOf?.(body);
      body.x = this._baseX;
      this.scene.tweens.add({
        targets: body,
        x: this._baseX - layoutPx(3),
        duration: 45,
        yoyo: true,
        repeat: 1,
        onComplete: () => {
          if (body.active) body.x = this._baseX;
        },
      });
    }
  }

  _breakApart(hit) {
    const bx = this.x;
    const by = this.bodyCenterY;
    if (!this.explosive) {
      spawnFragments(this.scene, bx, by);
      this.scene?.audio?.playFenceBreak?.();
    }
    this.destroy();
    this._onDestroyed?.(this, hit);
  }

  _syncBar() {
    if (!this._hpBar || !this.body) return;
    const ratio = this.maxHp > 0 ? Math.max(0, this.hp / this.maxHp) : 0;
    const h = this._hpBar.displayHeight || 6;
    this._hpBar.setPosition(this._baseX, this.visualTop - layoutPx(4) - h / 2);
    this._hpBar.setRatio(ratio);
    if (this.hp < this.maxHp || this.explosive) {
      this._hpBar.setVisible(true);
    }
  }

  destroy() {
    this.alive = false;
    if (this._flashEvent) {
      this._flashEvent.remove?.(false);
      this._flashEvent = null;
    }
    if (this._redGlow) {
      this.scene?.tweens?.killTweensOf?.(this._redGlow);
      this._redGlow.destroy?.();
      this._redGlow = null;
    }
    if (this._dangerRing) {
      this.scene?.tweens?.killTweensOf?.(this._dangerRing);
      this._dangerRing.destroy?.();
      this._dangerRing = null;
    }
    if (this._hpBar) {
      this._hpBar.destroy?.();
      this._hpBar = null;
    }
    if (this.body) {
      this.scene?.tweens?.killTweensOf?.(this.body);
      this.body.destroy?.();
      this.body = null;
    }
  }
}
