import { barricadeXAtY, depthFromY, grassYMax, grassYMin, HUD_DEPTH, layoutPx } from './DepthView.js';
import { shakeCamera } from './ComboFeverHud.js';
import { spawnHealCrossFx } from '../assets/pixellabImported.js';
import { showDamageText } from '../ui/damageText.js';
import { playElementReaction, playOverdriveSurge } from './ArcadeSynthSfx.js';

/**
 * Autonomous, non-blocking Signature Active Skills for all 4 friendly pets.
 * Scales dynamically across Evolution Tiers 1 (Baby), 2 (Awakened), and 3 (Ancient),
 * with multi-layered additive-glow elemental VFX and spark bursts!
 */
export const PET_ACTIVE_SKILL_SPECS = Object.freeze({
  phoenix: {
    id: 'phoenix',
    cdMs: 5200,
    names: ['🔥 烈焰羽幕!', '🔥 熾炎連羽幕!', '🔥 鳳凰焚天羽幕!!'],
    accent: '#ff8a65',
    color: 0xff5722,
  },
  panda: {
    id: 'panda',
    cdMs: 6200,
    names: ['❄ 寒霜震波 +護牆!', '❄ 冰川震盪 +護牆!', '❄ 極冰領域・神盾!!'],
    accent: '#80deea',
    color: 0x4dd0e1,
  },
  lion: {
    id: 'lion',
    cdMs: 4800,
    names: ['⚡ 雷霆連環斬!', '⚡ 狂雷六連閃!', '⚡ 九霄神雷連鎖!!'],
    accent: '#ffe082',
    color: 0xffd54f,
  },
  dragon: {
    id: 'dragon',
    cdMs: 5600,
    names: ['🐉 青龍吐息波!', '🐉 蒼龍裂地波!', '🐉 真龍破軍咆哮!!'],
    accent: '#69f0ae',
    color: 0x00e676,
  },
});

const ADD_BLEND = globalThis.Phaser?.BlendModes?.ADD ?? 1;
const FOREGROUND_CALLOUT_DEPTH = HUD_DEPTH - 20;

/** Spawn quick radial elemental spark particles at (x, y). */
function _spawnSparks(scene, x, y, count, colors, distPx, depth) {
  if (!scene?.add?.rectangle || !scene.tweens?.add) return;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const dist = distPx * (0.55 + Math.random() * 0.65);
    const sz = layoutPx(4 + (i % 3) * 2);
    const spark = scene.add.rectangle(x, y, sz, sz, colors[i % colors.length], 0.96);
    spark.setDepth?.(depth);
    spark.setBlendMode?.(ADD_BLEND);
    spark.setAngle?.(Math.random() * 90);
    scene.tweens.add({
      targets: spark,
      x: x + Math.cos(angle) * dist,
      y: y + Math.sin(angle) * dist,
      scale: 0.15,
      alpha: 0,
      angle: '+=140',
      duration: 280 + Math.round(Math.random() * 180),
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (spark.active) spark.destroy();
      },
    });
  }
}

/**
 * Electric violet-gold burst VFX + scaling ground aura upgrade when a Tier 3 pet
 * reaches a new Overdrive stack (+12% skill damage per stack).
 * @param {Phaser.Scene} scene
 * @param {any} actor
 * @param {number} lv
 */
function _spawnOverdriveBurst(scene, actor, lv) {
  const sprite = actor?.sprite;
  if (!sprite || !scene) return;
  const px = sprite.x;
  const py = sprite.y;
  const depth = depthFromY(py, 21);
  const pct = lv * 12;

  // Bold elastic world-space Overdrive pop-callout (clamped safely below top HUD)
  const popY = Math.max(layoutPx(86), py - layoutPx(76));
  if (scene.add?.text && scene.tweens?.add) {
    const callout = scene.add.text(px, popY, `⚡ 超載 +${lv}! (+${pct}%)`, {
      fontFamily: 'sans-serif',
      fontSize: '19px',
      color: '#ffeb3b',
      fontStyle: 'bold',
      stroke: '#3a0052',
      strokeThickness: 5,
    });
    callout.setOrigin?.(0.5);
    callout.setDepth?.(FOREGROUND_CALLOUT_DEPTH);
    callout.setScale?.(0.65);
    scene.tweens.add({
      targets: callout,
      scale: 1.18,
      duration: 140,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!callout.active) return;
        scene.tweens.add({
          targets: callout,
          y: popY - layoutPx(34),
          scale: 0.96,
          alpha: 0,
          delay: 520,
          duration: 320,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            if (callout.active) callout.destroy();
          },
        });
      },
    });
  } else {
    showDamageText(scene, px, popY, `⚡ 超載 +${lv}! (+${pct}% DMG)`, '#ff80ab');
  }
  scene.audio?.playPetReviveReady?.();
  playOverdriveSurge(scene, lv);
  shakeCamera(scene, 85, 0.004);
  _spawnSparks(scene, px, py - layoutPx(20), 12, [0xe040fb, 0xffeb3b, 0xffffff, 0xff80ab], layoutPx(66), depth + 2);

  if (scene.add?.rectangle && scene.tweens?.add) {
    const beam = scene.add.rectangle(px, py - layoutPx(52), layoutPx(26), layoutPx(140), 0xe040fb, 0.62);
    beam.setDepth?.(depth);
    beam.setBlendMode?.(ADD_BLEND);
    scene.tweens.add({
      targets: beam,
      scaleX: 2.3,
      alpha: 0,
      duration: 380,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (beam.active) beam.destroy();
      },
    });
  }

  if (scene.add?.circle && scene.tweens?.add) {
    const outer = scene.add.circle(px, py - layoutPx(14), layoutPx(16), 0xe040fb, 0.28);
    outer.setStrokeStyle?.(4, 0xe040fb, 0.98);
    outer.setDepth?.(depth + 1);
    outer.setBlendMode?.(ADD_BLEND);
    scene.tweens.add({
      targets: outer,
      scale: 3.4,
      alpha: 0,
      duration: 420,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (outer.active) outer.destroy();
      },
    });

    const inner = scene.add.circle(px, py - layoutPx(14), layoutPx(12), 0xffeb3b, 0.35);
    inner.setStrokeStyle?.(3, 0xffffff, 1);
    inner.setDepth?.(depth + 2);
    inner.setBlendMode?.(ADD_BLEND);
    scene.tweens.add({
      targets: inner,
      scale: 2.4,
      alpha: 0,
      duration: 300,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (inner.active) inner.destroy();
      },
    });
  }

  // Visibly escalate the pet's persistent ground aura as Overdrive stacks climb (capped at +6)
  if (actor.evoAura && actor.evoAura.active !== false) {
    const capped = Math.min(6, Math.max(1, lv));
    const strokeCol = capped >= 3 ? 0xe040fb : 0xffeb3b;
    actor.evoAura.setStrokeStyle?.(3 + Math.min(2, Math.floor(capped / 2)), strokeCol, 0.98);
    actor.evoAura.setFillStyle?.(capped >= 2 ? 0xe040fb : 0xffd54f, Math.min(0.48, 0.28 + capped * 0.03));
  }
}

const WATER_REACTION_META = Object.freeze({
  phoenix: { label: '🔥 蒸發! STEAM!', color: '#ffab91', stroke: '#5d1400', ring: 0xff7043, sparks: [0xff5722, 0xffffff, 0xffd54f] },
  panda: { label: '❄ 冰碎! SHATTER!', color: '#b3e5fc', stroke: '#002c4d', ring: 0x4fc3f7, sparks: [0x80deea, 0xffffff, 0x4fc3f7] },
  lion: { label: '⚡ 感電! CONDUCT!', color: '#ffee58', stroke: '#332900', ring: 0xffea00, sparks: [0xffeb3b, 0x80deea, 0xffffff] },
  dragon: { label: '🐉 龍濤! TIDAL!', color: '#69f0ae', stroke: '#00331c', ring: 0x00e676, sparks: [0x00e676, 0x80deea, 0xffffff] },
});

/**
 * Punchy "Hero Water Cannon × Pet Element" Co-op Reaction burst VFX & elastic
 * bilingual badge right on the drenched enemy (plus optional chain arc!).
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y
 * @param {string} roleId
 * @param {{ x: number, y: number }|null} [chainTarget]
 */
export function spawnWaterPetReactionFx(scene, x, y, roleId, chainTarget = null) {
  const meta = WATER_REACTION_META[roleId];
  if (!meta || !scene || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const depth = depthFromY(y, 22);
  playElementReaction(scene, roleId);
  if (roleId === 'phoenix') scene.audio?.playFeelFireHit?.();
  else if (roleId === 'panda') scene.audio?.playPriorityAoeExplode?.('frost');
  else if (roleId === 'lion') scene.audio?.playPriorityAoeExplode?.('lightning');
  else scene.audio?.playFeelWaterHit?.();
  _spawnSparks(scene, x, y - layoutPx(14), 6, meta.sparks, layoutPx(46), depth + 1);

  if (scene.add?.circle && scene.tweens?.add) {
    const ring = scene.add.circle(x, y - layoutPx(14), layoutPx(13), meta.ring, 0.28);
    ring.setStrokeStyle?.(3, meta.ring, 0.96);
    ring.setDepth?.(depth);
    ring.setBlendMode?.(ADD_BLEND);
    scene.tweens.add({
      targets: ring,
      scale: 2.8,
      alpha: 0,
      duration: 280,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (ring.active) ring.destroy();
      },
    });
  }

  if (chainTarget && scene.add?.graphics && scene.tweens?.add) {
    const arc = scene.add.graphics();
    arc.setDepth?.(depth + 1);
    arc.setBlendMode?.(ADD_BLEND);
    const sx = x;
    const sy = y - layoutPx(16);
    const tx = chainTarget.x;
    const ty = chainTarget.y - layoutPx(16);
    const mx = (sx + tx) * 0.5;
    const my = (sy + ty) * 0.5 - layoutPx(14);
    arc.lineStyle(layoutPx(4), 0x40e0ff, 0.85);
    arc.beginPath();
    arc.moveTo(sx, sy);
    arc.lineTo(mx, my);
    arc.lineTo(tx, ty);
    arc.strokePath();
    arc.lineStyle(layoutPx(2), 0xffff8d, 1);
    arc.beginPath();
    arc.moveTo(sx, sy);
    arc.lineTo(mx, my);
    arc.lineTo(tx, ty);
    arc.strokePath();
    scene.tweens.add({
      targets: arc,
      alpha: 0,
      duration: 220,
      onComplete: () => {
        if (arc.active) arc.destroy();
      },
    });
  }

  const popY = Math.max(layoutPx(86), y - layoutPx(42));
  if (scene.add?.text && scene.tweens?.add) {
    const badge = scene.add.text(x, popY, meta.label, {
      fontFamily: 'sans-serif',
      fontSize: '17px',
      color: meta.color,
      fontStyle: 'bold',
      stroke: meta.stroke,
      strokeThickness: 5,
    });
    badge.setOrigin?.(0.5);
    badge.setDepth?.(FOREGROUND_CALLOUT_DEPTH);
    badge.setScale?.(0.68);
    scene.tweens.add({
      targets: badge,
      scale: 1.15,
      duration: 120,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (!badge.active) return;
        scene.tweens.add({
          targets: badge,
          y: popY - layoutPx(26),
          alpha: 0,
          delay: 340,
          duration: 260,
          ease: 'Quad.easeIn',
          onComplete: () => {
            if (badge.active) badge.destroy();
          },
        });
      },
    });
  } else {
    showDamageText(scene, x, popY, meta.label, meta.color);
  }
}

/** Trigger Water × Pet reactions on up to 2 drenched zombies when a pet casts an active skill. */
function _triggerSkillWaterReactions(scene, roleId, targets, tier, odMul) {
  let gold = 0;
  let kills = 0;
  let triggered = 0;
  const comboMul = scene?.perkMods?.comboDmgMult || 1;
  const bonus = Math.round((tier >= 3 ? 28 : tier >= 2 ? 20 : 14) * odMul * comboMul);
  for (const z of targets || []) {
    if (triggered >= 2) break;
    if (!z?.alive || !z.body || typeof z.isWet !== 'function' || !z.isWet()) continue;
    z._wetMs = 0;
    triggered += 1;
    scene?.comboHud?.addFever?.(6);
    scene?.unlockAchievement?.('best-buddies');
    if (roleId === 'panda') z.applyRoot?.(1200);
    const gVal = z.goldValue || 0;
    const killed = z.takeDamage(bonus, { kind: 'pet-skill', crit: true });
    spawnWaterPetReactionFx(scene, z.x, z.y, roleId);
    if (killed) {
      kills += 1;
      gold += gVal;
    }
  }
  return { gold, kills };
}

/** Sleek foreground neon pill badge + cast pulse ring so signature active skill casts are unmistakable! */
function _spawnSkillCalloutPill(scene, px, py, label, spec, tier) {
  const pillY = Math.max(layoutPx(88), py - layoutPx(58));
  if (scene.add?.circle && scene.tweens?.add) {
    const castRing = scene.add.circle(px, py - layoutPx(12), layoutPx(14), spec.color, 0.22);
    castRing.setStrokeStyle?.(3, tier >= 3 ? 0xffeb3b : spec.color, 0.96);
    castRing.setDepth?.(depthFromY(py, -2));
    castRing.setBlendMode?.(ADD_BLEND);
    scene.tweens.add({
      targets: castRing,
      scale: tier >= 3 ? 3.2 : 2.4,
      alpha: 0,
      duration: 300,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (castRing.active) castRing.destroy();
      },
    });
  }
  if (!scene.add?.text || !scene.add?.rectangle || !scene.tweens?.add) {
    showDamageText(scene, px, pillY, label, spec.accent);
    return;
  }
  const txt = scene.add.text(px, pillY, label, {
    fontFamily: 'sans-serif',
    fontSize: tier >= 3 ? '15px' : '13px',
    color: tier >= 3 ? '#fff59d' : spec.accent,
    fontStyle: 'bold',
    stroke: '#000000',
    strokeThickness: 4,
  });
  txt.setOrigin?.(0.5);
  txt.setDepth?.(FOREGROUND_CALLOUT_DEPTH + 1);
  const pw = Math.max(108, Math.round((txt.width || 96) + 20));
  const ph = tier >= 3 ? 26 : 22;
  const bg = scene.add.rectangle(px, pillY, pw, ph, 0x09101a, 0.86);
  bg.setStrokeStyle?.(2, tier >= 3 ? 0xffeb3b : spec.color, 0.95);
  bg.setDepth?.(FOREGROUND_CALLOUT_DEPTH);
  txt.setScale?.(0.72);
  bg.setScale?.(0.72);
  scene.tweens.add({
    targets: [bg, txt],
    scale: 1.06,
    duration: 120,
    ease: 'Back.easeOut',
    onComplete: () => {
      if (!bg.active && !txt.active) return;
      scene.tweens.add({
        targets: [bg, txt],
        y: pillY - layoutPx(24),
        alpha: 0,
        delay: 440,
        duration: 240,
        ease: 'Quad.easeIn',
        onComplete: () => {
          if (bg.active) bg.destroy();
          if (txt.active) txt.destroy();
        },
      });
    },
  });
}

/**
 * Tick a field pet's active skill cooldown and trigger its signature skill
 * when ready and enemies are in range.
 * @param {Phaser.Scene} scene
 * @param {any} actor
 * @param {number} dt ms
 * @param {any[]} zombies
 * @param {1|2|3} tier
 * @param {number} [hypeMul]
 * @returns {{ gold: number, kills: number, fired: boolean }}
 */
export function tickPetActiveSkill(scene, actor, dt, zombies, tier = 1, hypeMul = 1) {
  const empty = { gold: 0, kills: 0, fired: false };
  const roleId = actor?.role?.id;
  const spec = PET_ACTIVE_SKILL_SPECS[roleId];
  if (!spec || !actor?.sprite?.active || actor.retreatHeal || !(actor.hp > 0)) return empty;

  const t = Math.max(1, Math.min(3, Math.floor(Number(tier) || 1)));
  if (!Number.isFinite(actor.activeSkillCdMs)) {
    const order = ['phoenix', 'panda', 'lion', 'dragon'].indexOf(roleId);
    actor.activeSkillCdMs = 1600 + Math.max(0, order) * 450;
  }

  const tierCdSpeed = t >= 3 ? 1.32 : t >= 2 ? 1.15 : 1.0;
  actor.activeSkillCdMs = Math.max(0, actor.activeSkillCdMs - dt * tierCdSpeed * (hypeMul || 1));
  if (actor.activeSkillCdMs > 0) return empty;

  const living = (Array.isArray(zombies) ? zombies : []).filter((z) => z?.alive && z.body);
  if (!living.length) return empty;

  const px = actor.sprite.x;
  const py = actor.sprite.y;
  const maxEngageRange = layoutPx(roleId === 'phoenix' || roleId === 'lion' ? 520 : 320);
  const inRange = living.filter((z) => Math.hypot(z.x - px, z.y - py) <= maxEngageRange);
  if (!inRange.length) return empty;

  actor.activeSkillCdMs = spec.cdMs;

  // Tier 3 Endless Overdrive mastery: every 3 full-form skill casts grants +1 Overdrive (+12% skill DMG)!
  if (t >= 3) {
    actor.t3CastCount = (actor.t3CastCount || 0) + 1;
    if (actor.t3CastCount % 3 === 0) {
      actor.overdriveLv = (actor.overdriveLv || 0) + 1;
      _spawnOverdriveBurst(scene, actor, actor.overdriveLv);
    }
  }
  const odMul = 1 + 0.12 * (actor.overdriveLv || 0);

  actor.skillSeq = (actor.skillSeq || 0) + 1;
  if (t >= 3) scene?.audio?.playUlt?.(roleId);
  const label = spec.names[t - 1] || spec.names[0];
  _spawnSkillCalloutPill(scene, px, py, label, spec, t);

  if (scene?.tweens?.add) {
    const baseSx = actor.sprite.scaleX || 1;
    const baseSy = actor.sprite.scaleY || 1;
    scene.tweens.add({
      targets: actor.sprite,
      scaleX: baseSx * 1.18,
      scaleY: baseSy * 1.18,
      duration: 120,
      yoyo: true,
    });
  }

  const wetRes = _triggerSkillWaterReactions(scene, roleId, inRange, t, odMul);
  let res = { gold: 0, kills: 0 };
  if (roleId === 'phoenix') res = _castPhoenixBarrage(scene, actor, inRange, t, odMul);
  else if (roleId === 'panda') res = _castPandaFrostQuake(scene, actor, inRange, t, odMul);
  else if (roleId === 'lion') res = _castLionChainBlitz(scene, actor, living, t, odMul);
  else if (roleId === 'dragon') res = _castDragonShockwave(scene, actor, inRange, t, odMul);
  res.gold += wetRes.gold;
  res.kills += wetRes.kills;

  if (res.kills > 0) scene?.comboHud?.recordKills?.(res.kills);
  scene?.comboHud?.addFever?.(t >= 3 ? 10 : 6);
  return { ...res, fired: true };
}

/** 🔥 Phoenix: Multi-layered blazing crimson-gold feather spear fan + fiery hit sparks! */
function _castPhoenixBarrage(scene, actor, targets, tier, odMul = 1) {
  const px = actor.sprite.x;
  const py = actor.sprite.y - layoutPx(20);
  const count = tier >= 3 ? 7 : tier >= 2 ? 5 : 3;
  const dmg = Math.round((tier >= 3 ? 46 : tier >= 2 ? 32 : 22) * odMul);
  const spreadDeg = tier >= 3 ? 36 : 28;
  const baseDepth = depthFromY(py, 19);

  scene?.audio?.playPriorityAoe?.('flame');
  if (tier >= 3) shakeCamera(scene, 130, 0.008);
  _spawnSparks(scene, px - layoutPx(10), py, 8, [0xff3d00, 0xffab00, 0xffff8d], layoutPx(44), baseDepth + 1);

  if (scene?.add?.ellipse && scene?.tweens?.add) {
    for (let i = 0; i < count; i++) {
      const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
      const rad = ((180 + frac * spreadDeg) * Math.PI) / 180;
      const dist = layoutPx(tier >= 3 ? 520 : 410);
      const tx = px + Math.cos(rad) * dist;
      const ty = py + Math.sin(rad) * dist;

      // Outer crimson glow flame plume
      const glow = scene.add.ellipse(px - layoutPx(12), py, layoutPx(54), layoutPx(18), 0xff3d00, 0.65);
      glow.setRotation?.(rad);
      glow.setDepth?.(baseDepth);
      glow.setBlendMode?.(ADD_BLEND);

      // Inner bright white-gold razor feather core
      const core = scene.add.ellipse(px - layoutPx(12), py, layoutPx(34), layoutPx(7), 0xfff59d, 1);
      core.setStrokeStyle?.(2, 0xffd54f, 1);
      core.setRotation?.(rad);
      core.setDepth?.(baseDepth + 1);

      const dur = 480 + i * 26;
      scene.tweens.add({
        targets: [glow, core],
        x: tx,
        y: ty,
        scaleX: 1.35,
        alpha: { from: 1, to: 0.15 },
        duration: dur,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (glow.active) glow.destroy();
          if (core.active) core.destroy();
        },
      });
    }
  }

  const ahead = targets
    .filter((z) => z.x <= px + layoutPx(36))
    .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))
    .slice(0, count + 2);
  let gold = 0;
  let kills = 0;
  for (const z of ahead) {
    const gVal = z.goldValue || 0;
    z.applyBurn?.(tier >= 3 ? 10 : 6, 400, 2200);
    const killed = z.takeDamage(dmg, { kind: 'pet-skill', crit: tier >= 2 });
    _spawnSparks(scene, z.x, z.bodyCenterY ?? z.y - layoutPx(16), 5, [0xff5722, 0xffeb3b], layoutPx(32), baseDepth + 2);
    showDamageText(scene, z.x, z.visualTop, dmg, '#ff8a65', z.id);
    if (killed) {
      kills += 1;
      gold += gVal;
    }
  }
  return { gold, kills };
}

/** ❄ Panda: Vivid double frost-nova glow ring + flying ice shards + luminous wall shield! */
function _castPandaFrostQuake(scene, actor, targets, tier, odMul = 1) {
  const px = actor.sprite.x;
  const py = actor.sprite.y;
  const radius = layoutPx(tier >= 3 ? 255 : tier >= 2 ? 205 : 165);
  const dmg = Math.round((tier >= 3 ? 52 : tier >= 2 ? 36 : 24) * odMul);
  const rootMs = tier >= 3 ? 2400 : tier >= 2 ? 1900 : 1400;
  const wallHeal = tier >= 3 ? 130 : tier >= 2 ? 85 : 50;
  const baseDepth = depthFromY(py, 16);

  scene?.audio?.playPriorityAoe?.('frost');
  shakeCamera(scene, tier >= 3 ? 160 : 100, tier >= 3 ? 0.009 : 0.006);
  _spawnSparks(scene, px, py - layoutPx(10), 10, [0x00e5ff, 0x80deea, 0xffffff], radius * 0.72, baseDepth + 2);

  if (scene?.add?.circle && scene?.tweens?.add) {
    for (let k = 0; k < 2; k++) {
      const ring = scene.add.circle(px, py - layoutPx(6), radius * (0.2 + k * 0.07), 0x00e5ff, k === 0 ? 0.35 : 0.2);
      ring.setStrokeStyle?.(k === 0 ? 6 : 4, k === 0 ? 0xffffff : 0x00e5ff, 1);
      ring.setDepth?.(baseDepth + k);
      ring.setBlendMode?.(ADD_BLEND);
      scene.tweens.add({
        targets: ring,
        scale: 5.0 + k * 0.9,
        alpha: 0,
        delay: k * 65,
        duration: 500,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (ring.active) ring.destroy();
        },
      });
    }
  }

  if (scene?.barricade && Number.isFinite(scene.barricade.hp) && Number.isFinite(scene.barricade.maxHp)) {
    const cap = scene.barricade.maxHp + 250;
    const before = scene.barricade.hp;
    scene.barricade.hp = Math.min(cap, scene.barricade.hp + wallHeal);
    const gained = Math.max(wallHeal, Math.round(scene.barricade.hp - before));
    const midY = (grassYMin() + grassYMax()) / 2;
    const wallX = barricadeXAtY(midY);
    spawnHealCrossFx(scene, wallX, midY - layoutPx(20), depthFromY(midY, 18));
    if (scene.add?.text && scene.tweens?.add) {
      const shieldTxt = scene.add
        .text(wallX - layoutPx(18), midY - layoutPx(34), `🛡 城牆護盾 +${gained}`, {
          fontFamily: 'sans-serif',
          fontSize: '18px',
          color: '#80deea',
          fontStyle: 'bold',
          stroke: '#002b36',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(depthFromY(grassYMax(), 20));
      scene.tweens.add({
        targets: shieldTxt,
        y: shieldTxt.y - layoutPx(36),
        alpha: 0,
        delay: 450,
        duration: 500,
        onComplete: () => {
          if (shieldTxt.active) shieldTxt.destroy();
        },
      });
    }
    if (scene.add?.rectangle && scene.tweens?.add) {
      const barrier = scene.add.rectangle(
        wallX,
        midY,
        layoutPx(22),
        Math.max(layoutPx(180), grassYMax() - grassYMin()),
        0x00e5ff,
        0.55
      );
      barrier.setStrokeStyle?.(4, 0xffffff, 1);
      barrier.setDepth?.(depthFromY(grassYMax(), 14));
      barrier.setBlendMode?.(ADD_BLEND);
      scene.tweens.add({
        targets: barrier,
        scaleX: 2.4,
        alpha: 0,
        duration: 640,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (barrier.active) barrier.destroy();
        },
      });
    }
  }

  let gold = 0;
  let kills = 0;
  for (const z of targets) {
    if (Math.hypot(z.x - px, z.y - py) > radius) continue;
    const gVal = z.goldValue || 0;
    z.applyRoot?.(rootMs);
    z.applySlow?.(0.45, rootMs + 1600);
    const killed = z.takeDamage(dmg, { kind: 'pet-skill', crit: tier >= 3 });
    showDamageText(scene, z.x, z.visualTop, dmg, '#80deea', z.id);
    if (killed) {
      kills += 1;
      gold += gVal;
    }
  }
  return { gold, kills };
}

/** ⚡ Lion: Dual-layer glowing cyan+gold jagged lightning chain + per-hit electric impact sparks! */
function _castLionChainBlitz(scene, actor, living, tier, odMul = 1) {
  const px = actor.sprite.x;
  const py = actor.sprite.y - layoutPx(18);
  const maxJumps = tier >= 3 ? 8 : tier >= 2 ? 6 : 4;
  const dmg = Math.round((tier >= 3 ? 56 : tier >= 2 ? 38 : 26) * odMul);
  const baseDepth = depthFromY(py, 19);

  scene?.audio?.playPriorityAoe?.('lightning');
  if (tier >= 2) shakeCamera(scene, 110, 0.007);

  const pool = living
    .slice()
    .sort((a, b) => Math.hypot(a.x - px, a.y - py) - Math.hypot(b.x - px, b.y - py))
    .slice(0, maxJumps);

  if (pool.length && scene?.add?.graphics && scene?.tweens?.add) {
    const pts = [{ x: px, y: py }];
    for (const z of pool) {
      const tx = z.x;
      const ty = Number.isFinite(z.bodyCenterY) ? z.bodyCenterY : z.y - layoutPx(18);
      const prev = pts[pts.length - 1];
      pts.push({
        x: (prev.x + tx) / 2 + (Math.random() - 0.5) * layoutPx(24),
        y: (prev.y + ty) / 2 + (Math.random() - 0.5) * layoutPx(24),
      });
      pts.push({ x: tx, y: ty });
    }
    const g = scene.add.graphics();
    g.setDepth?.(baseDepth);
    g.setBlendMode?.(ADD_BLEND);
    // Outer electric-cyan aura stroke
    g.lineStyle(tier >= 3 ? 11 : 8, 0x00e5ff, 0.5);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.strokePath();
    // Bright gold-white jagged core bolt
    g.lineStyle(tier >= 3 ? 4.5 : 3, 0xfff59d, 1);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.strokePath();

    scene.tweens.add({
      targets: g,
      alpha: 0,
      duration: 320,
      onComplete: () => {
        if (g.active) g.destroy();
      },
    });
  }

  let gold = 0;
  let kills = 0;
  for (const z of pool) {
    const gVal = z.goldValue || 0;
    const zy = Number.isFinite(z.bodyCenterY) ? z.bodyCenterY : z.y - layoutPx(18);
    z.applyRoot?.(tier >= 3 ? 900 : 550);
    const killed = z.takeDamage(dmg, { kind: 'pet-skill', crit: true });
    _spawnSparks(scene, z.x, zy, 5, [0xffe082, 0x00e5ff, 0xffffff], layoutPx(34), baseDepth + 1);
    showDamageText(scene, z.x, z.visualTop, dmg, '#ffe082', z.id);
    if (killed) {
      kills += 1;
      gold += gVal;
    }
  }
  return { gold, kills };
}

/** 🐉 Dragon: Layered glowing emerald-cyan crescent energy waves + dragon sparks + parabolic blast! */
function _castDragonShockwave(scene, actor, targets, tier, odMul = 1) {
  const px = actor.sprite.x;
  const py = actor.sprite.y - layoutPx(14);
  const rangeX = layoutPx(tier >= 3 ? 360 : tier >= 2 ? 290 : 230);
  const halfY = layoutPx(tier >= 3 ? 130 : 95);
  const dmg = Math.round((tier >= 3 ? 68 : tier >= 2 ? 45 : 30) * odMul);
  const baseDepth = depthFromY(py, 17);

  scene?.audio?.playDragonAttack?.();
  shakeCamera(scene, tier >= 3 ? 210 : 140, tier >= 3 ? 0.012 : 0.008);
  _spawnSparks(scene, px - layoutPx(16), py, 10, [0x00e676, 0x69f0ae, 0x80deea, 0xffffff], layoutPx(56), baseDepth + 2);

  // Layered glowing emerald-cyan crescent slash waves tearing west (replaces flat ovals!)
  if (scene?.add?.graphics && scene?.tweens?.add) {
    const waveCount = tier >= 3 ? 3 : 2;
    for (let i = 0; i < waveCount; i++) {
      const r = layoutPx(36 + i * 12);
      const g = scene.add.graphics({ x: px - layoutPx(14), y: py });
      g.setDepth?.(baseDepth + i);
      g.setBlendMode?.(ADD_BLEND);
      // Outer emerald glow crescent arc (facing west: angles 115 deg -> 245 deg)
      g.lineStyle(layoutPx(14), 0x00e676, 0.55);
      g.beginPath();
      g.arc(0, 0, r, (118 * Math.PI) / 180, (242 * Math.PI) / 180, false);
      g.strokePath();
      // Mid cyan energy arc
      g.lineStyle(layoutPx(7), 0x69f0ae, 0.9);
      g.beginPath();
      g.arc(0, 0, r, (122 * Math.PI) / 180, (238 * Math.PI) / 180, false);
      g.strokePath();
      // Razor white-mint inner core
      g.lineStyle(layoutPx(3), 0xffffff, 1);
      g.beginPath();
      g.arc(0, 0, r, (126 * Math.PI) / 180, (234 * Math.PI) / 180, false);
      g.strokePath();

      scene.tweens.add({
        targets: g,
        x: px - rangeX * (0.72 + i * 0.14),
        scaleX: 1.5,
        scaleY: 1.65,
        alpha: 0,
        delay: i * 60,
        duration: 400,
        ease: 'Cubic.easeOut',
        onComplete: () => {
          if (g.active) g.destroy();
        },
      });
    }
  }

  let gold = 0;
  let kills = 0;
  for (const z of targets) {
    const dx = px - z.x;
    if (dx < -layoutPx(24) || dx > rangeX) continue;
    if (Math.abs(z.y - actor.sprite.y) > halfY) continue;
    const gVal = z.goldValue || 0;
    z.applyBurn?.(tier >= 3 ? 12 : 7, 400, 2000);
    const killed = z.takeDamage(dmg, { kind: 'pet-skill', crit: tier >= 2 });
    _spawnSparks(scene, z.x, z.bodyCenterY ?? z.y - layoutPx(16), 5, [0x00e676, 0xb9f6ca], layoutPx(36), baseDepth + 2);
    showDamageText(scene, z.x, z.visualTop, dmg, '#69f0ae', z.id);
    if (killed) {
      kills += 1;
      gold += gVal;
    } else {
      z.launchBlastArc?.({
        distPx: layoutPx(tier >= 3 ? 115 : 75),
        heightPx: layoutPx(tier >= 3 ? 52 : 34),
        durationMs: 380,
        spinDeg: 22,
      });
    }
  }
  return { gold, kills };
}
