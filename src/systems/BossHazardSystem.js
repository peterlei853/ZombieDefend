import { GAME_WIDTH } from '../data/waves.js';
import { barricadeXAtY, depthFromY, grassYMax, grassYMin, layoutPx } from './DepthView.js';
import { showDamageText } from '../ui/damageText.js';
import { playBossBreakSting, playBossCastWarn, playBossDodgeChime } from './ArcadeSynthSfx.js';

const BOSS_SKINS = new Set(['steel-balam', 'lava-balon']);
const CAST_TELEGRAPH_MS = 1550;
const CAST_INTERVAL_MS = 9400;
const FIRST_CAST_DELAY_MS = 4800;

/**
 * Interactive Boss Cross-Lane Hazard & Charged-Shot BREAK! Counterplay System (Top 2).
 *
 * - Whenever a live Boss (`steel-balam` or `lava-balon`) is on screen, periodically
 *   channels a 1.55s red warning corridor down the Hero's current Y-lane.
 * - Counterplay A (High Risk / High Reward): Hitting the channeling Boss with a
 *   charged L2 / L3 Water Cannon shot shatters the cast (`💥 BREAK! 破招暈眩!`),
 *   roots the Boss for 2.5s, deals bonus shatter damage, and awards +65G & +22 FEVER!
 * - Counterplay B (Active Lane Movement): Moving out of the red danger lane (`W / S`)
 *   before the fireball / plasma bolt reaches the fence pops `✨ 閃避成功! DODGED!`
 *   and avoids heavy hero shock + wall impact damage!
 */
export class BossHazardSystem {
  /** @param {Phaser.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    this._cooldownMs = FIRST_CAST_DELAY_MS;
    /** @type {null | { boss: any, laneY: number, elapsedMs: number, isLava: boolean, gfx: any, label: any }} */
    this._cast = null;
    /** @type {Array<{ x: number, y: number, vx: number, isLava: boolean, dmg: number, node: any, core: any, ring: any }>} */
    this._projectiles = [];
  }

  /**
   * @param {number} deltaMs
   * @param {any[]} zombies
   */
  update(deltaMs, zombies) {
    const dt = Math.max(0, Number(deltaMs) || 0);
    if (!(dt > 0) || !this.scene || this.scene.ended || this.scene._paused) return;
    if (this.scene.demoEnemyId || this.scene.enemyFeel) return;

    this._stepProjectiles(dt);

    const boss = (Array.isArray(zombies) ? zombies : []).find(
      (z) => z?.alive && z.body && BOSS_SKINS.has(z.skin?.id || z.skinId || z.roleSpec?.id)
    );

    if (this._cast) {
      if (!this._cast.boss?.alive || !this._cast.boss?.body) {
        this._clearCast();
        this._cooldownMs = 4500;
        return;
      }
      this._cast.elapsedMs += dt;
      this._drawCastTelegraph(this._cast);
      if (this._cast.elapsedMs >= CAST_TELEGRAPH_MS) {
        const done = this._cast;
        this._cast = null;
        this._destroyCastNodes(done);
        this._launchBossBolt(done.boss, done.laneY, done.isLava);
        this._cooldownMs = CAST_INTERVAL_MS;
      }
      return;
    }

    if (!boss) {
      this._cooldownMs = Math.min(this._cooldownMs, FIRST_CAST_DELAY_MS);
      return;
    }

    // Do not start a new cast while stunned/rooted from a recent BREAK!
    if (typeof boss.isFrozen === 'function' && boss.isFrozen()) return;

    this._cooldownMs -= dt;
    if (this._cooldownMs <= 0) {
      this._beginCast(boss);
    }
  }

  /**
   * Called by WeaponSystem whenever an L2 or L3 charged Water Cannon hits a target,
   * or sweeps across an incoming Boss projectile!
   * @param {any} zombie
   * @param {number} chargeTier
   * @param {{ x?: number, y?: number }} [hitPoint]
   */
  onChargedWaterHit(zombie, chargeTier, hitPoint = null) {
    const tier = Number(chargeTier) || 0;
    if (tier < 2 || !this.scene || this.scene.ended) return false;

    // 1. Check if we intercepted a flying Boss projectile mid-air!
    if (hitPoint && Number.isFinite(hitPoint.x) && Number.isFinite(hitPoint.y)) {
      this.interceptProjectilesAt(hitPoint.x, hitPoint.y, layoutPx(tier >= 3 ? 84 : 58));
    }

    // 2. Check if we hit the Boss while it is channeling its Cross-Lane Telegraph!
    if (!this._cast || !zombie || zombie !== this._cast.boss) return false;

    const boss = this._cast.boss;
    const bx = boss.x;
    const by = boss.y;
    this._clearCast();
    this._cooldownMs = CAST_INTERVAL_MS + 1600;

    // Stun / root the Boss for 2.5s + bonus shatter damage + gold + fever!
    boss.applyRoot?.(2500);
    const breakDmg = tier >= 3 ? 210 : 140;
    const killed = boss.takeDamage?.(breakDmg, { kind: 'water', charge: tier, crit: true });
    const bonusGold = 65;
    this.scene.gold = (this.scene.gold || 0) + bonusGold + (killed ? (boss.goldValue || 0) : 0);
    this.scene.registry?.set?.('gold', this.scene.gold);
    this.scene.comboHud?.addFever?.(22);
    if (killed) this.scene.comboHud?.recordKills?.(1);

    playBossBreakSting(this.scene);
    this.scene.audio?.playCoin?.();
    this.scene.cameras?.main?.shake?.(180, 0.011);

    showDamageText(this.scene, bx, (boss.visualTop ?? by - layoutPx(54)) - layoutPx(14), `💥 BREAK! 破招暈眩! +${bonusGold}G`, '#ffeb3b');
    showDamageText(this.scene, bx, (boss.visualTop ?? by - layoutPx(32)) + layoutPx(8), breakDmg, '#40e0ff');

    if (this.scene.add?.circle && this.scene.tweens?.add) {
      const ring = this.scene.add.circle(bx, by - layoutPx(28), layoutPx(20), 0x40e0ff, 0.38);
      ring.setStrokeStyle?.(4, 0xffeb3b, 1);
      ring.setDepth?.(depthFromY(by, 22));
      this.scene.tweens.add({
        targets: ring,
        scale: 4.4,
        alpha: 0,
        duration: 380,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (ring.active) ring.destroy();
        },
      });
    }
    return true;
  }

  /**
   * Allow charged L2/L3 water waves in flight to shoot down incoming Boss fireballs!
   * @param {number} wx
   * @param {number} wy
   * @param {number} radius
   */
  interceptProjectilesAt(wx, wy, radius) {
    if (!this._projectiles.length || !Number.isFinite(wx) || !Number.isFinite(wy)) return false;
    let intercepted = false;
    const keep = [];
    for (const p of this._projectiles) {
      if (Math.hypot(p.x - wx, p.y - wy) <= radius) {
        intercepted = true;
        this._destroyProj(p);
        this.scene.comboHud?.addFever?.(12);
        playBossDodgeChime(this.scene);
        showDamageText(this.scene, p.x, p.y - layoutPx(22), '💧 攔截成功! INTERCEPT!', '#80deea');
      } else {
        keep.push(p);
      }
    }
    this._projectiles = keep;
    return intercepted;
  }

  _beginCast(boss) {
    const player = this.scene?.defenders?.player;
    const yMin = grassYMin() + layoutPx(26);
    const yMax = grassYMax() - layoutPx(18);
    const rawY = Number.isFinite(player?.y) ? player.y : (yMin + yMax) / 2;
    const laneY = Math.min(yMax, Math.max(yMin, rawY));
    const isLava = (boss.skin?.id || boss.skinId || boss.roleSpec?.id) === 'lava-balon';

    const gfx = this.scene?.add?.graphics ? this.scene.add.graphics() : null;
    const camLeft = this.scene?.cameras?.main?.scrollX ?? 0;
    const labelX = camLeft + GAME_WIDTH * 0.56;
    const label = this.scene?.add?.text
      ? this.scene.add
          .text(
            labelX,
            laneY - layoutPx(26),
            isLava
              ? '⚠ 熔岩轟擊預警！上下走位 [W/S] 閃避 或 蓄力水炮破招 [BREAK]！'
              : '⚠ 鋼鐵電磁砲預警！上下走位 [W/S] 閃避 或 蓄力水炮破招 [BREAK]！',
            {
              fontFamily: 'sans-serif',
              fontSize: '14px',
              color: '#ffeb3b',
              fontStyle: 'bold',
              stroke: '#3e0000',
              strokeThickness: 4,
            }
          )
          .setOrigin(0.5)
          .setDepth(16020)
      : null;

    this._cast = {
      boss,
      laneY,
      elapsedMs: 0,
      isLava,
      gfx,
      label,
    };
    playBossCastWarn(this.scene);
    this._drawCastTelegraph(this._cast);
  }

  _drawCastTelegraph(cast) {
    const gfx = cast?.gfx;
    const boss = cast?.boss;
    if (!gfx?.clear || !boss) return;
    const ratio = Math.min(1, Math.max(0, cast.elapsedMs / CAST_TELEGRAPH_MS));
    const pulse = 0.5 + 0.5 * Math.sin(cast.elapsedMs / 55);
    const startX = boss.x;
    const camLeft = this.scene?.cameras?.main?.scrollX ?? 0;
    const endX = Math.max(barricadeXAtY(cast.laneY) + layoutPx(78), camLeft + GAME_WIDTH - layoutPx(24));
    const halfH = layoutPx(34);
    const topY = cast.laneY - halfH;
    const width = Math.max(layoutPx(80), endX - startX);

    gfx.clear();
    gfx.setDepth?.(16000);

    // Outer danger corridor wash + inner charging fill bar
    const baseCol = cast.isLava ? 0xff3d00 : 0xff1744;
    const edgeCol = pulse > 0.5 ? 0xffeb3b : 0xff5252;
    gfx.fillStyle(baseCol, 0.16 + 0.14 * pulse);
    gfx.fillRect(startX, topY, width, halfH * 2);

    // Charge-up progress sweep along the corridor
    gfx.fillStyle(baseCol, 0.24);
    gfx.fillRect(startX, topY, width * ratio, halfH * 2);

    // Crisp top & bottom warning rails
    gfx.lineStyle(2.5, edgeCol, 0.92);
    gfx.strokeRect(startX, topY, width, halfH * 2);

    // Animated directional chevrons pointing east toward the Hero's lane
    const step = layoutPx(64);
    const scroll = ((cast.elapsedMs * 0.22) % step);
    gfx.lineStyle(2.2, 0xffe082, 0.72);
    for (let cx = startX + scroll; cx < endX - layoutPx(18); cx += step) {
      gfx.beginPath();
      gfx.moveTo(cx - layoutPx(10), cast.laneY - layoutPx(14));
      gfx.lineTo(cx + layoutPx(4), cast.laneY);
      gfx.lineTo(cx - layoutPx(10), cast.laneY + layoutPx(14));
      gfx.strokePath();
    }

    // Concentric charge ring around Boss chest showing BREAK! vulnerability window
    const bossCy = boss.y - layoutPx(34);
    const ringR = layoutPx(36) * (1.28 - 0.35 * ratio);
    gfx.lineStyle(3.2, 0xffeb3b, 0.92);
    gfx.strokeCircle(boss.x, bossCy, Math.max(layoutPx(12), ringR));

    if (cast.label?.active) {
      cast.label.x = Math.max(startX + layoutPx(210), camLeft + GAME_WIDTH * 0.56);
      cast.label.y = topY - layoutPx(12);
      cast.label.setAlpha?.(0.82 + 0.18 * pulse);
    }
  }

  _launchBossBolt(boss, laneY, isLava) {
    if (!this.scene?.add?.circle) return;
    const sx = boss.x + layoutPx(20);
    const sy = laneY - layoutPx(14);
    const outerCol = isLava ? 0xff5722 : 0xff1744;
    const coreCol = isLava ? 0xfff59d : 0x80d8ff;
    const node = this.scene.add.circle(sx, sy, layoutPx(20), outerCol, 0.88);
    node.setStrokeStyle?.(3, 0xffeb3b, 1);
    node.setDepth?.(depthFromY(laneY, 20));
    const core = this.scene.add.circle(sx + layoutPx(4), sy, layoutPx(10), coreCol, 0.98);
    core.setDepth?.(depthFromY(laneY, 21));
    const ring = this.scene.add.circle(sx, sy, layoutPx(26), outerCol, 0.18);
    ring.setStrokeStyle?.(2, outerCol, 0.75);
    ring.setDepth?.(depthFromY(laneY, 19));

    const stageMul = this.scene.endless
      ? 1 + Math.min(1.2, (this.scene._endlessElapsed || 0) / 180)
      : 1 + Math.max(0, (this.scene.stage || 3) - 3) * 0.12;
    const dmg = Math.round((isLava ? 90 : 75) * stageMul);

    this._projectiles.push({
      x: sx,
      y: laneY,
      vx: layoutPx(690),
      isLava,
      dmg,
      node,
      core,
      ring,
    });
  }

  _stepProjectiles(dt) {
    if (!this._projectiles.length) return;
    const sec = dt / 1000;
    const player = this.scene?.defenders?.player;
    const bullets = this.scene?.defenders?.bullets || [];
    const keep = [];

    for (const p of this._projectiles) {
      p.x += p.vx * sec;
      const drawY = p.y - layoutPx(14);
      if (p.node?.active) p.node.setPosition(p.x, drawY);
      if (p.core?.active) p.core.setPosition(p.x + layoutPx(5), drawY);
      if (p.ring?.active) p.ring.setPosition(p.x - layoutPx(6), drawY);

      // Check mid-air interception against any active charged L2/L3 water projectile!
      let shotDown = false;
      for (const b of bullets) {
        if (!b?.gfx?.active || b.weaponId !== 'water' || (b.charge || 0) < 2) continue;
        const hitR = layoutPx((b.charge || 0) >= 3 ? 78 : 52);
        if (Math.hypot(b.gfx.x - p.x, b.gfx.y - drawY) <= hitR) {
          shotDown = true;
          break;
        }
      }
      if (shotDown) {
        this._destroyProj(p);
        this.scene.comboHud?.addFever?.(12);
        playBossDodgeChime(this.scene);
        showDamageText(this.scene, p.x, drawY - layoutPx(16), '💧 水炮擊落! SHOT DOWN!', '#80deea');
        continue;
      }

      const fenceX = barricadeXAtY(p.y);
      const impactX = Number.isFinite(player?.x) ? Math.max(fenceX, player.x - layoutPx(6)) : fenceX + layoutPx(24);
      if (p.x >= impactX) {
        this._resolveBoltImpact(p, fenceX, player);
        this._destroyProj(p);
        continue;
      }
      keep.push(p);
    }
    this._projectiles = keep;
  }

  _resolveBoltImpact(p, fenceX, player) {
    const heroHit =
      player?.active &&
      Number.isFinite(player.y) &&
      Math.abs(player.y - p.y) <= layoutPx(38);

    if (heroHit) {
      this.scene._playHeroFeel?.('hurt');
      this.scene.cameras?.main?.shake?.(160, 0.01);
      const dealt = this.scene.applyWallDamageWithShield
        ? this.scene.applyWallDamageWithShield(p.dmg)
        : (this.scene.barricade?.applyDamage?.(p.dmg), p.dmg);
      this.scene.barricade?.flashAtY?.(p.y);
      this.scene.barricade?.spawnImpact?.(fenceX, p.y);
      this.scene.audio?.playBarricadeHit?.();
      showDamageText(
        this.scene,
        player.x,
        player.y - layoutPx(52),
        dealt > 0 ? `💥 直擊! -${Math.round(dealt)} WALL` : '🛡 護盾抵擋! BLOCKED!',
        dealt > 0 ? '#ff5252' : '#80d8ff'
      );
      if (this.scene.barricade && this.scene.barricade.hp <= 0) {
        this.scene._onLose?.();
      }
    } else {
      // Player dodged out of the danger lane with W / S! Reward clean movement!
      const graze = Math.max(10, Math.round(p.dmg * 0.2));
      if (this.scene.applyWallDamageWithShield) {
        this.scene.applyWallDamageWithShield(graze);
      } else {
        this.scene.barricade?.applyDamage?.(graze);
      }
      this.scene.comboHud?.addFever?.(10);
      playBossDodgeChime(this.scene);
      if (player?.active) {
        showDamageText(this.scene, player.x, player.y - layoutPx(52), '✨ 閃避成功! DODGED!', '#69f0ae');
      }
      if (this.scene.barricade && this.scene.barricade.hp <= 0) {
        this.scene._onLose?.();
      }
    }
  }

  _destroyProj(p) {
    p?.node?.destroy?.();
    p?.core?.destroy?.();
    p?.ring?.destroy?.();
  }

  _destroyCastNodes(cast) {
    cast?.gfx?.destroy?.();
    cast?.label?.destroy?.();
  }

  _clearCast() {
    if (!this._cast) return;
    this._destroyCastNodes(this._cast);
    this._cast = null;
  }

  destroy() {
    this._clearCast();
    for (const p of this._projectiles) this._destroyProj(p);
    this._projectiles = [];
  }
}
