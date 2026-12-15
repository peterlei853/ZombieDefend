import {
  barricadeXAtY,
  depthFromY,
  groundEdgesAtY,
  laneCenters,
  layoutPx,
  WORLD_SHIFT_X,
} from './DepthView.js';
import { playLibraryFx } from '../assets/libraryAssets.js';
import { beginHitlag, spawnFragments } from './combatJuice.js';
import { shakeCamera } from './ComboFeverHud.js';
import { playBarrelSubPunch } from './ArcadeSynthSfx.js';
import { showDamageText } from '../ui/damageText.js';
import {
  BreakableProp,
  CLUTTER_PROP_IDS,
  EXPLOSIVE_PROP_IDS,
} from '../entities/BreakableProp.js';

/**
 * Randomly spawns breakable clutter and explosive oil barrels at the start of
 * each stage, and resolves barrel mega-explosions (with chain reactions) plus
 * clutter gold drops.
 */
export class BreakablePropManager {
  /** @param {Phaser.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    /** @type {BreakableProp[]} */
    this.props = [];
    this._pendingGold = 0;
    this._stage = 1;
    this._spawnAccSec = 0;
    this._spawnIntervalSec = 2.0;
    this._maxLiveProps = 14;
    this._maxLiveExplosives = 4;
  }

  /** Living props that player projectiles and AoE can hit. */
  livingProps() {
    return this.props.filter((p) => p?.alive && p.body);
  }

  /**
   * Consume gold earned from barrel explosion kills this frame.
   * @returns {number}
   */
  consumePendingGold() {
    const g = this._pendingGold || 0;
    this._pendingGold = 0;
    return g;
  }

  /**
   * Randomly place 5–7 breakable props across the battlefield for this stage.
   * Guarantees 2 explosive oil barrels in tactical mid-field positions plus
   * 3–5 random breakable crates/boxes/cones.
   * @param {number} [stage]
   */
  spawnForStage(stage = 1, opts = {}) {
    this.clearAll();
    const nStage = Math.max(1, Math.floor(Number(stage) || 1));
    this._stage = nStage;
    this._spawnAccSec = 0;
    this._barrelDmgMult = Number(opts?.barrelDmgMult) > 0 ? opts.barrelDmgMult : 1;
    const barrelCount = 2 + Math.max(0, Math.floor(Number(opts?.extraBarrels) || 0));
    const clutterCount = 3 + Math.floor(Math.random() * 3); // 3..5 clutter props

    const plan = [];
    for (let i = 0; i < barrelCount; i++) {
      const id = EXPLOSIVE_PROP_IDS[Math.floor(Math.random() * EXPLOSIVE_PROP_IDS.length)];
      plan.push(id);
    }
    for (let i = 0; i < clutterCount; i++) {
      const id = CLUTTER_PROP_IDS[Math.floor(Math.random() * CLUTTER_PROP_IDS.length)];
      plan.push(id);
    }

    const lanes = laneCenters();
    const minDist = layoutPx(82);
    /** @type {{ x: number, y: number }[]} */
    const placed = [];

    for (const typeId of plan) {
      const spot = this._pickSpot(lanes, placed, minDist, EXPLOSIVE_PROP_IDS.includes(typeId));
      if (!spot) continue;
      placed.push(spot);
      const prop = new BreakableProp(this.scene, {
        typeId,
        x: spot.x,
        y: spot.y,
        stage: nStage,
        onDestroyed: (broken) => this._onPropBroken(broken),
      });
      this.props.push(prop);
    }
    return this.props;
  }

  /**
   * Tick periodic prop spawning: spawns 1 random breakable prop every 2 seconds
   * (up to `_maxLiveProps` on the field so combat stays lively and readable).
   * @param {number} deltaSec
   * @returns {BreakableProp|null}
   */
  update(deltaSec) {
    const dt = Math.max(0, Number(deltaSec) || 0);
    if (!(dt > 0) || this.scene?.ended) return null;
    this._spawnAccSec += dt;
    if (this._spawnAccSec < this._spawnIntervalSec) return null;
    this._spawnAccSec -= this._spawnIntervalSec;
    return this.spawnRandomProp();
  }

  /**
   * Spawn a single random breakable prop (clutter or explosive barrel/gas-pump)
   * with a crisp drop-in animation.
   * @returns {BreakableProp|null}
   */
  spawnRandomProp() {
    const living = this.livingProps();
    if (living.length >= this._maxLiveProps) return null;
    const liveExplosives = living.filter((p) => p.explosive).length;
    const wantExplosive = liveExplosives < this._maxLiveExplosives && Math.random() < 0.25;
    const pool = wantExplosive ? EXPLOSIVE_PROP_IDS : CLUTTER_PROP_IDS;
    const typeId = pool[Math.floor(Math.random() * pool.length)];

    const lanes = laneCenters();
    const placed = living.map((p) => ({ x: p.x, y: p.y }));
    const spot = this._pickSpot(lanes, placed, layoutPx(64), wantExplosive);
    if (!spot) return null;

    const prop = new BreakableProp(this.scene, {
      typeId,
      x: spot.x,
      y: spot.y,
      stage: this._stage || 1,
      onDestroyed: (broken) => this._onPropBroken(broken),
    });
    // Crisp drop-in bounce so new props pop visibly onto the battlefield
    if (prop.body && this.scene?.tweens?.add) {
      const targetY = prop.body.y;
      prop.body.y = targetY - layoutPx(22);
      prop.body.setAlpha?.(0.2);
      this.scene.tweens.add({
        targets: prop.body,
        y: targetY,
        alpha: 1,
        duration: 240,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          if (prop.alive) prop._syncBar?.();
        },
      });
    }
    this.props.push(prop);
    // Prune dead references periodically
    if (this.props.length > 30) {
      this.props = this.props.filter((p) => p?.alive);
    }
    return prop;
  }

  /**
   * Pick a well-spaced random point on the walkable grass between spawn and barricade.
   * @param {number[]} lanes
   * @param {{ x: number, y: number }[]} placed
   * @param {number} minDist
   * @param {boolean} isBarrel
   */
  _pickSpot(lanes, placed, minDist, isBarrel) {
    const laneList = Array.isArray(lanes) && lanes.length ? lanes : [460];
    // Keep props safely above the bottom WeaponHotbar so they never overlap UI slots
    const maxSafeY = laneList[laneList.length - 1] - layoutPx(18);
    for (let attempt = 0; attempt < 28; attempt++) {
      const baseY = laneList[Math.floor(Math.random() * laneList.length)];
      const jitterY = (Math.random() - 0.5) * layoutPx(12);
      const y = Math.min(maxSafeY, baseY + jitterY);
      const edge = groundEdgesAtY(y);
      const wallX = barricadeXAtY(y);
      const leftBound = Math.max(WORLD_SHIFT_X + layoutPx(110), edge.left + layoutPx(90));
      const rightBound = wallX - layoutPx(105);
      if (rightBound <= leftBound + layoutPx(40)) continue;

      // Barrels sit in prime mid-field kill zones (34%..72%); clutter spreads mid-to-front (28%..80%)
      const tMin = isBarrel ? 0.34 : 0.28;
      const tMax = isBarrel ? 0.72 : 0.8;
      const t = tMin + Math.random() * (tMax - tMin);
      const x = leftBound + (rightBound - leftBound) * t;

      const tooClose = placed.some((p) => Math.hypot(p.x - x, p.y - y) < minDist);
      if (!tooClose) return { x, y };
    }
    return null;
  }

  /**
   * @param {BreakableProp} prop
   */
  _onPropBroken(prop) {
    if (!prop || this.scene?.ended) return;
    if (prop.explosive) {
      this._triggerBarrelExplosion(prop);
      return;
    }
    if (prop.spec?.wetSplash) {
      this._triggerWaterCoolerSplash(prop);
    }
    this.scene?.comboHud?.addFever?.(6);
    // Non-explosive clutter drops a small coin/gold reward!
    const min = prop.spec.goldMin || 0;
    const max = prop.spec.goldMax || min;
    const bonus = min + Math.floor(Math.random() * (Math.max(0, max - min) + 1));
    if (bonus > 0) {
      if (this.scene.lootDrops?.spawnClownBurst) {
        // Spawn 1–2 collectible coins from the smashed crate
        const count = bonus >= 16 ? 2 : 1;
        this.scene.lootDrops.spawnClownBurst(prop.x, prop.y, count);
        // 22% chance for a smashed crate to also reveal a battlefield supply pickup!
        if (this.scene.lootDrops.spawnBattlePickup && Math.random() < 0.22) {
          this.scene.lootDrops.spawnBattlePickup(prop.x, prop.y);
        }
      } else {
        this._pendingGold += bonus;
      }
    }
  }

  /**
   * Huge oil barrel explosion: dual blast VFX, expanding fire shockwave,
   * massive AoE damage + burn + knockback to nearby zombies, and delayed
   * chain reactions into neighboring barrels/clutter!
   * @param {BreakableProp} prop
   */
  _triggerBarrelExplosion(prop) {
    const scene = this.scene;
    const x = prop.x;
    const y = prop.y;
    const centerY = prop.bodyCenterY;
    const radius = layoutPx(prop.spec.blastRadiusFieldPx || 145);
    const baseDmg = (prop.spec.blastBaseDamage || 140) + (prop.stage - 1) * (prop.spec.blastStageScale || 35);
    const dmg = Math.round(baseDmg * (this._barrelDmgMult || 1));

    // Hitlag + camera shake + big explosion audio + comic BOOM!!
    beginHitlag(scene);
    shakeCamera(scene, 175, 0.011);
    scene.comboHud?.addFever?.(18);
    showDamageText(scene, x, centerY - layoutPx(28), 'BOOM!!', '#ffca28');
    scene.audio?.playPriorityAoeExplode?.('flame');
    scene.audio?.playEnemyCue?.('exploder', 'skill-explode');
    playBarrelSubPunch(scene);

    // Dual layered catalog explosion VFX — kept slightly translucent & below same-lane foreground pets
    // so huge fiery blasts illuminate combat without burying melee pets & hit sparks!
    const baseScale = prop.scale || 1;
    const smokeFx = playLibraryFx(scene, x, centerY, 'zombie-exploder-blast', {
      scale: baseScale * 1.55,
      depth: depthFromY(y, -5),
    });
    smokeFx?.setAlpha?.(0.66);
    const fireFx = playLibraryFx(scene, x, y - layoutPx(8), 'vfx-flame-aoe-explode', {
      scale: baseScale * 1.8,
      depth: depthFromY(y, -4),
    });
    fireFx?.setAlpha?.(0.76);
    spawnFragments(scene, x, centerY);

    // Expanding orange/gold shockwave ring + additive flash core + physical flying blast debris!
    if (scene.add?.circle && scene.tweens?.add) {
      const addBlend = globalThis.Phaser?.BlendModes?.ADD ?? 1;
      const flash = scene.add.circle(x, centerY, radius * 0.34, 0xfff59d, 0.58);
      flash.setDepth?.(depthFromY(y, 12));
      flash.setBlendMode?.(addBlend);
      scene.tweens.add({
        targets: flash,
        scale: 1.9,
        alpha: 0,
        duration: 200,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (flash.active) flash.destroy();
        },
      });

      const ring = scene.add.circle(x, y - layoutPx(10), radius * 0.22, 0xff5722, 0.34);
      ring.setStrokeStyle?.(4, 0xffeb3b, 0.92);
      ring.setDepth?.(depthFromY(y, -3));
      ring.setBlendMode?.(addBlend);
      scene.tweens.add({
        targets: ring,
        scale: 4.8,
        alpha: 0,
        duration: 440,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (ring.active) ring.destroy();
        },
      });
    }
    this._spawnBlastDebris(x, y, centerY, radius);
    const boomText = scene.add?.text?.(x, centerY - layoutPx(18), 'BOOM!', {
      fontFamily: 'monospace, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffeb3b',
      stroke: '#8b0000',
      strokeThickness: 5,
    });
    if (boomText) {
      boomText.setOrigin?.(0.5, 1).setDepth?.(depthFromY(y, 20));
      scene.tweens?.add?.({
        targets: boomText,
        y: boomText.y - layoutPx(34),
        scale: 1.35,
        alpha: 0,
        duration: 680,
        onComplete: () => {
          if (boomText.active) boomText.destroy();
        },
      });
    }

    // Damage, burn, and physical parabolic blast launch scaled by proximity!
    const zombies = Array.isArray(scene.zombies) ? scene.zombies.slice() : [];
    let barrelKills = 0;
    for (const z of zombies) {
      if (!z?.alive || !z.body) continue;
      const dist = Math.hypot(z.x - x, z.y - y);
      if (dist > radius) continue;
      // Proximity 1.0 right next to barrel -> 0.25 at outer blast rim
      const prox = Math.max(0.25, 1 - dist / Math.max(1, radius));
      const falloff = 0.72 + prox * 0.28;
      const dealt = Math.max(20, Math.round(dmg * falloff));
      const goldVal = z.goldValue || 0;

      // Capture visual snapshot before damage in case explosion kills & launches ragdoll
      const snapX = z.x;
      const snapY = z.y;
      const snapTex = z.body?.texture?.key || null;
      const snapFrame = z.body?.frame?.name ?? null;
      const snapScaleX = z.body?.scaleX ?? 1;
      const snapScaleY = z.body?.scaleY ?? 1;
      const snapFlipX = !!z.body?.flipX;

      // Parabolic knockback scaled by distance (closer = further & higher!)
      const arcDistPx = layoutPx(Math.round(32 + prox * 118));
      const arcHeightPx = layoutPx(Math.round(20 + prox * 62));
      const arcDurationMs = Math.round(340 + prox * 240);

      z.applyBurn?.(8, 400, 1600);
      const killed = z.takeDamage(dealt, { kind: 'shotgun', charge: 3, crit: false });
      showDamageText(scene, snapX, z.visualTop, dealt, '#ff7043', z.id);
      if (killed) {
        barrelKills += 1;
        this._pendingGold += goldVal;
        this._spawnBlastRagdoll({
          texKey: snapTex,
          frameName: snapFrame,
          x: snapX,
          y: snapY,
          scaleX: snapScaleX,
          scaleY: snapScaleY,
          flipX: snapFlipX,
          distPx: arcDistPx * 1.15,
          heightPx: arcHeightPx * 1.2,
          durationMs: arcDurationMs,
        });
      } else {
        z.launchBlastArc?.({
          distPx: arcDistPx,
          heightPx: arcHeightPx,
          durationMs: arcDurationMs,
          spinDeg: Math.round(18 + prox * 26),
        });
      }
    }
    if (barrelKills > 0) scene.comboHud?.recordKills?.(barrelKills);
    if (barrelKills >= 3) scene.unlockAchievement?.('pyro-king');

    // Chain reaction into nearby breakable props (120ms delay for cinematic cascade!)
    const neighbors = this.livingProps().filter(
      (other) => other !== prop && Math.hypot(other.x - x, other.y - y) <= radius
    );
    for (const other of neighbors) {
      const fireChain = () => {
        if (!other.alive || scene.ended) return;
        other.takeDamage(dmg, { kind: 'barrel-chain', charge: 3 });
      };
      if (scene.time?.delayedCall) {
        scene.time.delayedCall(120, fireChain);
      } else {
        fireChain();
      }
    }
  }

  /**
   * Smashing a PixelLab office water cooler drenches nearby zombies in a wet
   * splash so Lightning/Frost/Pet attacks immediately trigger elemental combos!
   * @param {BreakableProp} prop
   */
  _triggerWaterCoolerSplash(prop) {
    const scene = this.scene;
    const x = prop.x;
    const y = prop.y;
    const radius = layoutPx(prop.spec.wetRadiusFieldPx || 145);
    showDamageText(scene, x, prop.bodyCenterY - layoutPx(18), 'SPLASH! 濕身', '#4fc3f7');
    if (scene.add?.circle && scene.tweens?.add) {
      const ring = scene.add.circle(x, y - layoutPx(8), radius * 0.2, 0x29b6f6, 0.42);
      ring.setStrokeStyle?.(3, 0xb3e5fc, 0.9);
      ring.setDepth?.(depthFromY(y, 12));
      scene.tweens.add({
        targets: ring,
        scale: 4.4,
        alpha: 0,
        duration: 420,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (ring.active) ring.destroy();
        },
      });
    }
    for (const z of scene.zombies || []) {
      if (!z?.alive || !z.body) continue;
      if (Math.hypot(z.x - x, z.y - y) <= radius) {
        z.applyWet?.(5000);
      }
    }
  }

  /**
   * Spawn physical fiery sparks and metal/barrel debris chunks flying in parabolic arcs.
   * @param {number} x
   * @param {number} y
   * @param {number} centerY
   * @param {number} radius
   */
  _spawnBlastDebris(x, y, centerY, radius) {
    const scene = this.scene;
    if (!scene?.add?.rectangle || !scene.tweens?.addCounter) return;
    const palette = [0xff5722, 0xffab00, 0xffe082, 0xd84315, 0x424242];
    const count = 14;
    for (let i = 0; i < count; i++) {
      const sz = layoutPx(4 + (i % 4) * 2);
      const color = palette[i % palette.length];
      const chunk = scene.add.rectangle(x, centerY, sz, sz, color, 1);
      chunk.setDepth?.(depthFromY(y, 16));
      const dir = (i % 2 === 0 ? -1 : 1) * (0.35 + Math.random() * 0.9);
      const dx = dir * radius * 0.72;
      const peakH = layoutPx(34 + Math.random() * 58);
      const groundY = y + (Math.random() - 0.5) * layoutPx(24);
      const dur = 360 + Math.round(Math.random() * 240);
      const spin = (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 260);
      scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: dur,
        onUpdate: (tw) => {
          if (!chunk.active) return;
          const t = tw.getValue();
          chunk.x = x + dx * (1 - (1 - t) * (1 - t));
          chunk.y = centerY + (groundY - centerY) * t - 4 * peakH * t * (1 - t);
          chunk.angle = spin * t;
          chunk.alpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
        },
        onComplete: () => {
          if (chunk.active) chunk.destroy();
        },
      });
    }
  }

  /**
   * Launch a tumbling ragdoll sprite in a parabolic backward arc when an explosion
   * kills a monster outright, so blast kills visually fly backward!
   * @param {{ texKey: string|null, frameName: any, x: number, y: number, scaleX: number, scaleY: number, flipX: boolean, distPx: number, heightPx: number, durationMs: number }} cfg
   */
  _spawnBlastRagdoll(cfg) {
    const scene = this.scene;
    if (!cfg?.texKey || !scene?.textures?.exists?.(cfg.texKey) || !scene.add?.image || !scene.tweens?.addCounter) {
      return;
    }
    const ghost = scene.add.image(cfg.x, cfg.y, cfg.texKey, cfg.frameName ?? undefined);
    ghost.setOrigin?.(0.5, 1);
    ghost.setScale?.(cfg.scaleX || 1, cfg.scaleY || 1);
    ghost.setFlipX?.(!!cfg.flipX);
    ghost.setTint?.(0xff8a65);
    ghost.setDepth?.(depthFromY(cfg.y, 10));

    const startX = cfg.x;
    const targetX = Math.max(WORLD_SHIFT_X + layoutPx(18), startX - cfg.distPx);
    const baseY = cfg.y;
    const heightPx = cfg.heightPx;
    scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: Math.max(300, cfg.durationMs || 440),
      onUpdate: (tw) => {
        if (!ghost.active) return;
        const t = tw.getValue();
        const easeX = 1 - (1 - t) * (1 - t);
        ghost.x = startX + (targetX - startX) * easeX;
        ghost.y = baseY - 4 * heightPx * t * (1 - t);
        ghost.angle = -135 * t;
        ghost.alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 0.95;
      },
      onComplete: () => {
        if (ghost.active) ghost.destroy();
      },
    });
  }

  clearAll() {
    for (const p of this.props) p?.destroy?.();
    this.props = [];
    this._pendingGold = 0;
  }
}
