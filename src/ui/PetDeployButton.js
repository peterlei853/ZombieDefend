import { PET_ELEMENT_TINT, PET_LINEUP } from '../assets/petLineup.js';
import { GAME_WIDTH } from '../data/waves.js';
import { HUD_DEPTH, layoutPx } from '../systems/DepthView.js';

const TIER_TAG_ZH = { 1: '幼', 2: '覺醒', 3: '完全體' };

/**
 * Top-right Squad Pet Status HUD (displays compact live cards for ALL deployed pets,
 * up to all 4: Portrait + Star Tier / Evolution Form + HP bar + EXP progress bar!).
 */
export class PetDeployButton {
  /**
   * @param {Phaser.Scene} scene
   * @param {{ petId?: string|null, petIds?: string[], views: () => any[], onToggle?: () => void }} opts
   */
  constructor(scene, opts) {
    this.scene = scene;
    const rawIds = Array.isArray(opts.petIds) && opts.petIds.length
      ? opts.petIds
      : opts.petId
      ? [opts.petId]
      : [];
    this.petIds = [...new Set(rawIds)].slice(0, 4);
    this.petId = this.petIds[0] || null;
    this._views = opts.views;
    this._cards = [];

    const panelW = layoutPx(148);
    const panelH = layoutPx(34);
    const gapY = layoutPx(5);
    const panelX = GAME_WIDTH - layoutPx(12) - panelW / 2;
    const startY = layoutPx(44) + panelH / 2;
    const depth = HUD_DEPTH + 16;

    this.statusRoot = scene.add.container(0, 0).setScrollFactor(0).setDepth(depth);

    this.petIds.forEach((pid, idx) => {
      const role = PET_LINEUP.find((pet) => pet.id === pid) || PET_LINEUP[0];
      const color = PET_ELEMENT_TINT[role.element] ?? 0xfff3c4;
      const py = startY + idx * (panelH + gapY);

      const cardRoot = scene.add.container(panelX, py);
      const bg = scene.add.rectangle(0, 0, panelW, panelH, 0x0d161f, 0.88);
      bg.setStrokeStyle(1.8, color, 0.92);
      cardRoot.add(bg);

      const headKey = role.hudHead;
      if (headKey && scene.textures?.exists?.(headKey)) {
        const icon = scene.add.image(-panelW / 2 + layoutPx(16), 0, headKey).setOrigin(0.5);
        icon.setScale(layoutPx(24) / 48);
        cardRoot.add(icon);
      }

      const barX = -panelW / 2 + layoutPx(33);
      const barW = panelW - layoutPx(40);

      const starsText = scene.add.text(barX, -layoutPx(10), '★ 幼', {
        fontFamily: 'sans-serif',
        fontSize: `${Math.max(10, layoutPx(8))}px`,
        color: '#ffe082',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      }).setOrigin(0, 0.5);

      const hpLabel = scene.add.text(barX + barW, -layoutPx(10), '', {
        fontFamily: 'monospace',
        fontSize: `${Math.max(9, layoutPx(7.5))}px`,
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 3,
      }).setOrigin(1, 0.5);

      const hpBg = scene.add.rectangle(barX + barW / 2, layoutPx(1), barW, layoutPx(6), 0x1a2630, 1);
      const hpFg = scene.add.rectangle(barX, layoutPx(1), barW, layoutPx(6), color, 1).setOrigin(0, 0.5);

      const expBg = scene.add.rectangle(barX + barW / 2, layoutPx(10), barW, layoutPx(4.5), 0x0b1622, 1);
      const expFg = scene.add.rectangle(barX, layoutPx(10), barW, layoutPx(4.5), 0x4fc3f7, 1).setOrigin(0, 0.5);

      cardRoot.add([starsText, hpLabel, hpBg, hpFg, expBg, expFg]);
      this.statusRoot.add(cardRoot);
      this._cards.push({ id: pid, color, cardRoot, panelW, panelH, bg, starsText, hpLabel, hpFg, expFg, lastTier: 1, lastOd: 0, lastHypeSeq: 0, lastSkillSeq: 0 });
    });
  }

  /** Brief celebratory scale pop + crisp border glow (never white-outs portrait or HP text!). */
  _pulseCard(card, tintColor) {
    const scene = this.scene;
    if (!scene?.tweens?.add || !card?.cardRoot) return;
    scene.tweens.killTweensOf?.(card.cardRoot);
    card.cardRoot.setScale?.(1);
    scene.tweens.add({
      targets: card.cardRoot,
      scaleX: 1.08,
      scaleY: 1.08,
      duration: 105,
      yoyo: true,
      ease: 'Back.easeOut',
    });
    if (card._sheen) {
      scene.tweens.killTweensOf?.(card._sheen);
      if (card._sheen.active) card._sheen.destroy();
      card._sheen = null;
    }
    if (scene.add?.rectangle) {
      const sheen = scene.add.rectangle(0, 0, card.panelW + 2, card.panelH + 2, tintColor, 0.14);
      sheen.setStrokeStyle?.(3, tintColor, 0.98);
      card.cardRoot.add(sheen);
      card._sheen = sheen;
      scene.tweens.add({
        targets: sheen,
        alpha: 0,
        duration: 220,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (card._sheen === sheen) card._sheen = null;
          if (sheen.active) sheen.destroy();
        },
      });
    }
  }

  /** @param {number} [_deltaMs] */
  update(_deltaMs) {
    const views = this._views?.() || [];
    for (const card of this._cards) {
      const view = views.find((row) => row.id === card.id) || null;
      if (!view) continue;
      const hpRatio = Math.max(0, Math.min(1, Number(view.hp) || 0));
      const expRatio = Math.max(0, Math.min(1, Number(view.expRatio) || 0));
      const tier = Math.max(1, Math.min(3, Number(view.tier) || 1));
      const tag = TIER_TAG_ZH[tier] || '幼';
      const od = Number(view.overdriveLv) || 0;
      const hypeMark = view.hype && !view.retreating ? ' 💧' : '';
      const starStr = (tier >= 3 && od > 0 ? `★★★ 超載+${od}` : `${'★'.repeat(tier)} ${tag}`) + hypeMark;
      if (card.starsText.text !== starStr) {
        card.starsText.setText(starStr);
        card.starsText.setColor(tier >= 3 ? (od > 0 ? '#ff80ab' : '#ffeb3b') : tier === 2 ? '#80deea' : '#ffe082');
      }
      if (tier > card.lastTier) {
        card.lastTier = tier;
        card.bg?.setStrokeStyle?.(2.5, tier >= 3 ? 0xffeb3b : 0x80deea, 1);
        this._pulseCard(card, tier >= 3 ? 0xffeb3b : 0x80deea);
      }
      if (od > card.lastOd) {
        card.lastOd = od;
        this._pulseCard(card, 0xe040fb);
      }
      const hypeSeq = Number(view.hypeSeq) || 0;
      if (hypeSeq > card.lastHypeSeq) {
        card.lastHypeSeq = hypeSeq;
        this._pulseCard(card, 0x4fc3f7);
      }
      const skillSeq = Number(view.skillSeq) || 0;
      if (skillSeq > card.lastSkillSeq) {
        card.lastSkillSeq = skillSeq;
        this._pulseCard(card, card.color);
      }
      card.hpFg.setScale(Math.max(0.001, hpRatio), 1);
      card.hpFg.setFillStyle(view.retreating ? 0x69f0ae : view.lowHp ? 0xff5252 : card.color, 1);
      const label = view.retreating
        ? `HEAL ${view.healSec ?? 30}s`
        : `${view.hpCurrent ?? Math.round(hpRatio * 100)}/${view.hpMax ?? 100}`;
      if (card.hpLabel.text !== label) card.hpLabel.setText(label);
      card.hpLabel.setColor(view.retreating ? '#69f0ae' : view.lowHp ? '#ff8a80' : '#ffffff');

      // At Tier 3 (★★★), bottom bar transforms into live Active Skill Charge gauge (0% -> 100%)!
      if (tier >= 3) {
        const sk = view.retreating ? 0.001 : Math.max(0.001, Math.min(1, Number(view.skillRatio) || 0));
        card.expFg.setScale(sk, 1);
        card.expFg.setFillStyle(view.retreating ? 0x37474f : sk >= 0.92 ? 0xffeb3b : 0xe040fb, 1);
        if (!view.retreating && sk >= 0.94) {
          card.bg?.setStrokeStyle?.(2.5, 0xffeb3b, 1);
        } else {
          card.bg?.setStrokeStyle?.(1.8, tier >= 3 ? 0xffe082 : card.color, 0.92);
        }
      } else {
        card.expFg.setScale(Math.max(0.001, expRatio), 1);
        card.expFg.setFillStyle(0x4fc3f7, 1);
      }
    }
  }

  destroy() {
    this.statusRoot?.destroy?.(true);
    this.statusRoot = null;
    this._cards = [];
  }
}
