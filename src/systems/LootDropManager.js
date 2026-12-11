import { depthFromY, grassYMax, grassYMin, layoutPx } from './DepthView.js';
import { playLibraryAnim } from '../assets/libraryAssets.js';
import { PIXELLAB_KEYS, spawnHealCrossFx } from '../assets/pixellabImported.js';
import { shakeCamera } from './ComboFeverHud.js';
import { showDamageText } from '../ui/damageText.js';

const PICKUP_TABLE = [
  { key: 'zombie-clown-coin', gold: 8, fallbackColor: 0xffd54f },
  { key: 'zombie-clown-gem-green', gold: 11, fallbackColor: 0x69f0ae },
  { key: 'zombie-clown-gem-blue', gold: 13, fallbackColor: 0x4fc3f7 },
  { key: 'zombie-clown-gem-red', gold: 16, fallbackColor: 0xff5252 },
];

const BATTLE_PICKUPS = [
  { kind: 'heal', label: '+180 WALL', color: 0x69f0ae, accent: '#69f0ae', texKey: PIXELLAB_KEYS.pickupPotion, targetPx: 34 },
  { kind: 'bomb', label: 'MEGA BOMB!', color: 0xff7043, accent: '#ff8a80', texKey: PIXELLAB_KEYS.projGrenade, targetPx: 28 },
  { kind: 'speed', label: 'HYPER 8s!', color: 0x4fc3f7, accent: '#80deea', texKey: PIXELLAB_KEYS.projPlasma, targetPx: 30 },
];

/**
 * Animated coin & gem bursts dropped by Treasure Clown (`clown`) or elite events.
 * Items hop onto the grass, sparkle, and magnetize toward the hero after a brief beat
 * (or immediately when the hero walks onto their lane).
 */
export class LootDropManager {
  /** @param {Phaser.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    /** @type {Array<{ node: any, x: number, y: number, baseY: number, vx: number, vy: number, ageMs: number, gold: number }>} */
    this._drops = [];
  }

  /**
   * Spawn a celebratory fountain of coins and gems at (x, y).
   * @param {number} x
   * @param {number} y
   * @param {number} [count]
   */
  spawnClownBurst(x, y, count = 6) {
    const scene = this.scene;
    if (!scene?.add || !Number.isFinite(x) || !Number.isFinite(y)) return;

    // Optional momentary loot-pile flash at the corpse feet
    if (scene.textures?.exists?.('zombie-clown-loot-pile') && scene.add.sprite) {
      const pile = scene.add.sprite(x, y, 'zombie-clown-loot-pile');
      pile.setOrigin(0.5, 1);
      pile.setScale(1.35);
      pile.setDepth(depthFromY(y, 3));
      playLibraryAnim(pile, 'zombie-clown-loot-pile', scene);
      scene.tweens?.add?.({
        targets: pile,
        alpha: 0,
        delay: 900,
        duration: 350,
        onComplete: () => {
          if (pile.active) pile.destroy();
        },
      });
    }

    const total = Math.max(1, Math.min(10, Math.floor(count)));
    const yMin = grassYMin() + layoutPx(8);
    const yMax = grassYMax() - layoutPx(8);
    for (let i = 0; i < total; i++) {
      const entry = PICKUP_TABLE[i % PICKUP_TABLE.length];
      const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.4;
      const spreadX = Math.cos(angle) * layoutPx(26 + Math.random() * 24);
      const spreadY = Math.sin(angle) * layoutPx(18 + Math.random() * 16);
      const targetY = Math.min(yMax, Math.max(yMin, y + spreadY));
      const node = this._makeNode(entry.key, x, y - layoutPx(12), entry.fallbackColor);
      this._drops.push({
        node,
        x,
        y: y - layoutPx(12),
        baseY: targetY,
        vx: spreadX * 2.2,
        vy: -layoutPx(110 + Math.random() * 50),
        ageMs: 0,
        gold: entry.gold,
      });
    }
  }

  /**
   * Spawn a Phase 5 battlefield supply drop (repair kit, screen bomb, or hyper charge).
   * Hops onto the grass and magnetizes to the hero to trigger its effect!
   * @param {number} x
   * @param {number} y
   * @param {'heal'|'bomb'|'speed'|null} [forceKind]
   */
  spawnBattlePickup(x, y, forceKind = null) {
    const scene = this.scene;
    if (!scene?.add || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const spec =
      (forceKind && BATTLE_PICKUPS.find((p) => p.kind === forceKind)) ||
      BATTLE_PICKUPS[Math.floor(Math.random() * BATTLE_PICKUPS.length)];
    const yMin = grassYMin() + layoutPx(10);
    const yMax = grassYMax() - layoutPx(10);
    const targetY = Math.min(yMax, Math.max(yMin, y));
    let node = null;
    if (spec.texKey && scene.textures?.exists?.(spec.texKey) && scene.add.image) {
      node = scene.add.image(x, y - layoutPx(14), spec.texKey);
      node.setOrigin?.(0.5, 0.5);
      const sz = layoutPx(spec.targetPx || 30);
      node.setDisplaySize?.(sz, sz);
      node.setDepth?.(depthFromY(y, 8));
    } else if (scene.add.circle) {
      node = scene.add.circle(x, y - layoutPx(14), layoutPx(10), spec.color, 0.95);
      node.setStrokeStyle?.(2.5, 0xffffff, 1);
      node.setDepth?.(depthFromY(y, 8));
    } else if (scene.add.rectangle) {
      node = scene.add.rectangle(x, y - layoutPx(14), layoutPx(16), layoutPx(16), spec.color);
      node.setDepth?.(depthFromY(y, 8));
    }
    this._drops.push({
      node,
      x,
      y: y - layoutPx(14),
      baseY: targetY,
      vx: layoutPx(18),
      vy: -layoutPx(110),
      ageMs: 0,
      gold: 0,
      pickupKind: spec.kind,
      pickupSpec: spec,
    });
  }

  /**
   * Apply a collected battlefield supply drop effect.
   * @param {{ kind: string, label: string, accent: string, color: number }} spec
   * @param {number} x
   * @param {number} y
   */
  _triggerBattlePickup(spec, x, y) {
    const scene = this.scene;
    if (!scene || !spec) return;
    showDamageText(scene, x, y - layoutPx(16), spec.label, spec.accent);
    if (spec.kind === 'heal') {
      if (scene.barricade) {
        scene.barricade.hp = Math.min(scene.barricade.maxHp, scene.barricade.hp + 180);
      }
      spawnHealCrossFx(scene, x, y - layoutPx(12), depthFromY(y, 16));
      scene.audio?.playCoin?.();
      return;
    }
    if (spec.kind === 'speed') {
      scene.hyperBuffMs = Math.max(scene.hyperBuffMs || 0, 8000);
      scene.audio?.playWeaponSwap?.();
      return;
    }
    if (spec.kind === 'bomb') {
      shakeCamera(scene, 190, 0.012);
      scene.audio?.playPriorityAoeExplode?.('flame');
      let bombKills = 0;
      for (const z of scene.zombies || []) {
        if (!z?.alive || !z.body) continue;
        z.applyKnockback?.(layoutPx(24));
        const killed = z.takeDamage(55, { kind: 'bomb', crit: true });
        showDamageText(scene, z.x, (z.visualTop ?? z.y) - layoutPx(10), 55, '#ff8a80');
        if (killed) {
          bombKills += 1;
          scene._roleKillGold = (scene._roleKillGold || 0) + (z.goldValue || 0);
        }
      }
      if (bombKills > 0) scene.comboHud?.recordKills?.(bombKills);
    }
  }

  /**
   * @param {number} deltaMs
   * @param {{ x?: number, y?: number }|null} hero
   * @returns {number} total gold collected this frame
   */
  update(deltaMs, hero) {
    if (!this._drops.length) return 0;
    const dt = Math.max(0, Number(deltaMs) || 0) / 1000;
    const heroX = Number.isFinite(hero?.x) ? hero.x : null;
    const heroY = Number.isFinite(hero?.y) ? hero.y : null;
    const pickupR = layoutPx(34);
    const gravity = layoutPx(360);
    let goldEarned = 0;
    const keep = [];

    for (const d of this._drops) {
      d.ageMs += deltaMs;
      if (d.ageMs < 480) {
        // Initial fountain hop onto the grass
        d.vy += gravity * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > d.baseY) {
          d.y = d.baseY;
          d.vy = -Math.abs(d.vy) * 0.35;
          d.vx *= 0.5;
        }
      } else if (heroX != null && heroY != null) {
        // Swift magnet homing after 0.45s so every coin/gem visibly zips straight into the player's purse!
        const laneClose = Math.abs(heroY - d.y) <= layoutPx(48);
        if (d.ageMs >= 450 || laneClose) {
          const dx = heroX - d.x;
          const dy = heroY - layoutPx(24) - d.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= pickupR) {
            if (d.pickupKind && d.pickupSpec) {
              this._triggerBattlePickup(d.pickupSpec, d.x, d.y);
            } else {
              goldEarned += d.gold;
              showDamageText(this.scene, d.x, d.y - layoutPx(10), d.gold, '#ffd54f');
            }
            this._destroyNode(d.node);
            continue;
          }
          const speed = layoutPx(920) * dt;
          const step = Math.min(dist, speed);
          d.x += (dx / Math.max(dist, 0.001)) * step;
          d.y += (dy / Math.max(dist, 0.001)) * step;
        } else {
          d.y = d.baseY + Math.sin(d.ageMs / 180) * layoutPx(2.5);
        }
      }

      if (d.node?.active !== false) {
        d.node.x = d.x;
        d.node.y = d.y;
        d.node.setDepth?.(depthFromY(d.y, 7));
        keep.push(d);
      }
    }

    this._drops = keep;
    return goldEarned;
  }

  clearAll() {
    for (const d of this._drops) this._destroyNode(d.node);
    this._drops = [];
  }

  _makeNode(key, x, y, fallbackColor) {
    const scene = this.scene;
    if (scene?.textures?.exists?.(key) && scene.add?.sprite) {
      const sp = scene.add.sprite(x, y, key);
      sp.setOrigin(0.5, 0.5);
      sp.setScale(1.8);
      sp.setDepth(depthFromY(y, 7));
      playLibraryAnim(sp, key, scene);
      return sp;
    }
    const rect = scene?.add?.rectangle?.(x, y, layoutPx(10), layoutPx(10), fallbackColor);
    rect?.setDepth?.(depthFromY(y, 7));
    return rect || null;
  }

  _destroyNode(node) {
    if (node && node.active !== false) {
      try {
        node.destroy?.();
      } catch (_) {
        /* already gone */
      }
    }
  }
}
