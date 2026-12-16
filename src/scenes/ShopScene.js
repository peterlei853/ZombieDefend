/**
 * 3-Column Post-Stage Shop (Weapons Buy-Only + Hero Stats/HP Items + Buyable Auto-Deploy Pets).
 * Receives { stage, gold, characterId, ownedWeapons, ownedPets, upgrades, perks } from StageScene.
 */
import { preloadGameAudio, SoundManager } from '../systems/SoundManager.js';
import { playShopDeny, playShopPurchase } from '../systems/ArcadeSynthSfx.js';
import { applyAudioSettingsToScene, toggleAudioMute } from '../systems/AudioSettings.js';
import { FONT_HUD, addKitText, addParchmentButton } from '../ui/uiKit.js';
import {
  HERO_ASPEED_ID,
  HERO_ATK_ID,
  HERO_CRIT_ID,
  PET_HP_UPGRADE_ID,
  PET_HP_UPGRADE_STEP,
  PET_SHOP_OFFERS,
  SHOP_OFFERS,
  SHOP_UPGRADE_COST,
  SHOP_WEAPON_COST,
  STAT_SHOP_OFFERS,
  WALL_HP_ID,
  WALL_HP_STEP,
  WALL_REPAIR_ID,
  WALL_REPAIR_STEP,
  heroAttackPower,
  heroAttackSpeedMult,
  heroCritBonus,
  petBuyCost,
  statUpgradeCost,
  tryShopAction,
  weaponBuyCost,
  weaponDamageFromHero,
} from '../data/shopList.js';
import { PLAYABLE_STAGE_CAP, clampStage, shopOffersNext } from '../data/stageRoster.js';
import { perkById, rollPerkChoices } from '../data/roguelikePerks.js';

export { SHOP_UPGRADE_COST, SHOP_WEAPON_COST, shopOffersNext };

const WEAPON_TAG_ZH = {
  water: '主武蓄力巨浪・穿盾奶寵',
  sling: '高速重石擊退・碎冰2×暴擊',
  bubble: '母泡分裂3彈・遇火蒸氣爆破',
  lightning: '極速電漿3連跳・遇水感電5跳',
  frost: '寒冰定身0.9s・控場斷招核心',
  flame: '廣角噴火5段/秒＋持續灼燒火海',
};

const WEAPON_FIRE_MS = {
  water: 680,
  sling: 420,
  bubble: 900,
  frost: 560,
  lightning: 340,
  flame: 200,
};

export default class ShopScene extends Phaser.Scene {
  constructor() {
    super('ShopScene');
  }

  init(data) {
    this.stage = clampStage(data?.stage ?? this.registry.get('stage') ?? 1);
    this.gold = data?.gold ?? this.registry.get('gold') ?? 0;
    this.characterId = data?.characterId ?? this.registry.get('characterId') ?? 'default';
    this.selectedPetId = data?.selectedPetId ?? this.registry.get('selectedPetId') ?? null;
    this.ownedWeapons = Array.isArray(data?.ownedWeapons)
      ? data.ownedWeapons.slice()
      : (this.registry.get('ownedWeapons') || []).slice();
    this.ownedPets = Array.isArray(data?.ownedPets)
      ? data.ownedPets.slice()
      : (this.registry.get('ownedPets') || []).slice();
    this.upgrades = { ...(data?.upgrades || this.registry.get('weaponUpgrades') || {}) };
    this.perks = Array.isArray(data?.perks)
      ? data.perks.slice()
      : (this.registry.get('perks') || []).slice();
    this._perkPickedThisVisit = false;
    this.shopItems = Array.isArray(this.registry.get('shopItems'))
      ? this.registry.get('shopItems').slice()
      : [];

    this.registry.set('stage', this.stage);
    this.registry.set('gold', this.gold);
    this.registry.set('characterId', this.characterId);
    this.registry.set('selectedPetId', this.selectedPetId);
    this.registry.set('ownedWeapons', this.ownedWeapons);
    this.registry.set('ownedPets', this.ownedPets);
    this.registry.set('weaponUpgrades', this.upgrades);
    this.registry.set('perks', this.perks);
    this.registry.set('shopItems', this.shopItems);

    this.weaponRows = [];
    this.statRows = [];
    this.petRows = [];
  }

  buyWeapon(id) {
    return this._act('buy', id);
  }

  buyPet(petId) {
    return this._act('buyPet', petId);
  }

  upgradeStat(id) {
    return this._act('upgrade', id);
  }

  /** Backward-compatible alias for tests. */
  upgradeWeapon(id) {
    return this._act('upgrade', id);
  }

  continue() {
    const save = this.registry?.get?.('saveManager');
    if (!shopOffersNext(this.stage)) {
      const nightClose = this.stage === PLAYABLE_STAGE_CAP;
      this.registry.set('stage', 1);
      save?.saveRunProgress?.({
        stage: this.stage,
        gold: this.gold,
        ownedWeapons: this.ownedWeapons,
        ownedPets: this.ownedPets,
        upgrades: this.upgrades,
        shopItems: this.shopItems,
        perks: this.perks,
      });
      this.scene.start('TitleScene', { nightClose });
      return;
    }
    const nextStage = this.stage + 1;
    this.registry.set('stage', nextStage);
    save?.saveRunProgress?.({
      stage: nextStage,
      gold: this.gold,
      ownedWeapons: this.ownedWeapons,
      ownedPets: this.ownedPets,
      upgrades: this.upgrades,
      shopItems: this.shopItems,
      perks: this.perks,
    });
    this.scene.start('StageScene', {
      stage: nextStage,
      gold: this.gold,
      characterId: this.characterId,
      selectedPetId: this.ownedPets[0] || this.selectedPetId,
      ownedWeapons: this.ownedWeapons,
      ownedPets: this.ownedPets,
      upgrades: this.upgrades,
      perks: this.perks,
    });
  }

  _act(kind, id) {
    const result = tryShopAction(this._shopState(), kind, id, (cost) => this._spendGold(cost));
    if (!result.ok) return result;
    this.ownedWeapons = result.ownedWeapons;
    this.ownedPets = result.ownedPets || this.ownedPets;
    this.upgrades = result.upgrades;
    if (Number.isFinite(result.gold)) this.gold = result.gold;
    this._remember(result.purchase);
    return { ok: true, gold: this.gold, level: result.level };
  }

  _shopState() {
    return {
      gold: this.gold,
      ownedWeapons: this.ownedWeapons,
      ownedPets: this.ownedPets,
      upgrades: this.upgrades,
    };
  }

  _remember(purchase) {
    this.registry.set('ownedWeapons', this.ownedWeapons);
    this.registry.set('ownedPets', this.ownedPets);
    this.registry.set('weaponUpgrades', this.upgrades);
    this.registry.set('gold', this.gold);
    if (purchase) {
      this.shopItems.push(purchase);
      this.registry.set('shopItems', this.shopItems);
    }
    const save = this.registry?.get?.('saveManager');
    if (typeof save?.recordPurchase === 'function' && purchase) save.recordPurchase(purchase);
    save?.saveRunProgress?.({
      stage: this.stage,
      gold: this.gold,
      ownedWeapons: this.ownedWeapons,
      ownedPets: this.ownedPets,
      upgrades: this.upgrades,
      shopItems: this.shopItems,
      perks: this.perks,
    });
  }

  _spendGold(cost) {
    const amount = Math.max(0, Math.floor(Number(cost) || 0));
    const save = this.registry?.get?.('saveManager');
    if (typeof save?.spendGold === 'function') {
      const res = save.spendGold(amount);
      if (res && res.ok === false) return res;
      if (Number.isFinite(res?.gold)) this.gold = res.gold;
      else this.gold = Math.max(0, this.gold - amount);
    } else if (this.gold < amount) {
      return { ok: false, reason: 'gold' };
    } else {
      this.gold -= amount;
    }
    this.registry.set('gold', this.gold);
    this.goldLabel?.setText?.(`GOLD ${this.gold}`);
    return { ok: true, gold: this.gold };
  }

  preload() {
    preloadGameAudio(this);
  }

  create() {
    const { width, height } = this.scale;
    if (this.textures.exists('bg-campus-night-full')) {
      this.add.image(0, 0, 'bg-campus-night-full').setOrigin(0, 0);
    } else {
      this.add.rectangle(width / 2, height / 2, width, height, 0x121820);
    }
    this.add.rectangle(width / 2, height / 2, width, height, 0x070b10, 0.72).setScrollFactor(0);

    // Header
    addKitText(this, width / 2, 34, `STAGE ${this.stage} / ${PLAYABLE_STAGE_CAP} CLEAR — SHOP`, {
      font: FONT_HUD,
      size: 24,
      depth: 4,
    });
    this.goldLabel = addKitText(this, 46, 72, `GOLD ${this.gold}`, {
      font: FONT_HUD,
      size: 18,
      originX: 0,
      depth: 4,
    });
    this.summaryLabel = this.add.text(width - 46, 72, '', {
      fontFamily: 'sans-serif',
      fontSize: '14px',
      color: '#ffe082',
      fontStyle: 'bold',
    }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(4);

    // --- Column 1 (Left): Weapons (Buy Only, Damage = % Hero ATK) ---
    const col1X = 225;
    const col1W = 390;
    this.add.text(col1X, 108, '🔫 武器庫（按主角攻擊力 %）', {
      fontFamily: 'sans-serif',
      fontSize: '16px',
      color: '#ffd54f',
      fontStyle: 'bold',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(4);

    const rowTop = 152;
    const rowGap = 76;
    const orderedWeapons = SHOP_OFFERS.slice().sort((a, b) => weaponBuyCost(a.id) - weaponBuyCost(b.id));
    orderedWeapons.forEach((offer, idx) => {
      const y = rowTop + idx * rowGap;
      this.add.rectangle(col1X, y, col1W, 66, 0x22170f, 0.92)
        .setStrokeStyle(2, 0x8a7048)
        .setScrollFactor(0)
        .setDepth(3);
      if (this.textures.exists(offer.icon)) {
        this.add.image(col1X - 162, y, offer.icon).setScale(1.35).setScrollFactor(0).setDepth(4);
      }
      const nameTxt = this.add.text(col1X - 130, y - 15, `${offer.label} (${offer.atkPct}%)`, {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: '#ffffff',
        fontStyle: 'bold',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      const subTxt = this.add.text(col1X - 130, y + 6, WEAPON_TAG_ZH[offer.id] || '', {
        fontFamily: 'sans-serif',
        fontSize: '11px',
        color: '#ffe0b2',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      const dmgTxt = this.add.text(col1X - 130, y + 22, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#80deea',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      const ownTxt = this.add.text(col1X + 135, y - 16, '', {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#a5d6a7',
        fontStyle: 'bold',
      }).setOrigin(0.5).setScrollFactor(0).setDepth(4);
      const buyBtn = addParchmentButton(this, col1X + 135, y + 12, 'BUY', () => this._press('buy', offer.id), {
        scale: 1.15,
        fontSize: 12,
        depth: 5,
      });
      this.weaponRows.push({ id: offer.id, nameTxt, subTxt, dmgTxt, ownTxt, buyBtn });
    });

    // --- Column 2 (Center): Hero Stats & Survival HP Items ---
    const col2X = 645;
    const col2W = 410;
    this.add.text(col2X, 108, '⚡ 主角強化 & 血量道具', {
      fontFamily: 'sans-serif',
      fontSize: '16px',
      color: '#80deea',
      fontStyle: 'bold',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(4);

    STAT_SHOP_OFFERS.forEach((stat, idx) => {
      const y = rowTop + idx * rowGap;
      this.add.rectangle(col2X, y, col2W, 66, 0x132028, 0.94)
        .setStrokeStyle(2, stat.color)
        .setScrollFactor(0)
        .setDepth(3);
      this.add.text(col2X - 190, y - 16, `${stat.titleZh}  (${stat.titleEn})`, {
        fontFamily: 'sans-serif',
        fontSize: '14px',
        color: stat.accent,
        fontStyle: 'bold',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      this.add.text(col2X - 190, y + 6, stat.descZh, {
        fontFamily: 'sans-serif',
        fontSize: '11px',
        color: '#cfd8dc',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      const valTxt = this.add.text(col2X - 190, y + 22, '', {
        fontFamily: 'monospace',
        fontSize: '11px',
        color: '#ffe082',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      const costTxt = this.add.text(col2X + 145, y - 16, '', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffd54f',
        fontStyle: 'bold',
      }).setOrigin(0.5).setScrollFactor(0).setDepth(4);
      const buyBtn = addParchmentButton(this, col2X + 145, y + 12, 'BUY', () => this._press('upgrade', stat.id), {
        scale: 1.15,
        fontSize: 12,
        depth: 5,
      });
      this.statRows.push({ id: stat.id, def: stat, valTxt, costTxt, buyBtn });
    });

    // --- Column 3 (Right): Buyable Pets (Auto-Deploy on Purchase!) ---
    const col3X = 1065;
    const col3W = 370;
    this.add.text(col3X, 108, '🐾 招募戰寵（買入自動出戰！）', {
      fontFamily: 'sans-serif',
      fontSize: '16px',
      color: '#a5d6a7',
      fontStyle: 'bold',
    }).setOrigin(0.5).setScrollFactor(0).setDepth(4);

    const petGap = 96;
    PET_SHOP_OFFERS.forEach((pet, idx) => {
      const y = rowTop + 10 + idx * petGap;
      this.add.rectangle(col3X, y, col3W, 82, 0x16241d, 0.94)
        .setStrokeStyle(2, 0x69f0ae)
        .setScrollFactor(0)
        .setDepth(3);
      if (this.textures.exists(pet.head)) {
        this.add.image(col3X - 142, y, pet.head).setDisplaySize(54, 54).setScrollFactor(0).setDepth(4);
      }
      this.add.text(col3X - 104, y - 18, pet.nameZh, {
        fontFamily: 'sans-serif',
        fontSize: '16px',
        color: pet.accent,
        fontStyle: 'bold',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      this.add.text(col3X - 104, y + 6, pet.roleZh, {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#e0f2f1',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      this.add.text(col3X - 104, y + 24, '買入後每關自動衝鋒作戰', {
        fontFamily: 'sans-serif',
        fontSize: '11px',
        color: '#a5d6a7',
      }).setOrigin(0, 0.5).setScrollFactor(0).setDepth(4);
      const statusTxt = this.add.text(col3X + 126, y - 16, '', {
        fontFamily: 'sans-serif',
        fontSize: '12px',
        color: '#ffd54f',
        fontStyle: 'bold',
      }).setOrigin(0.5).setScrollFactor(0).setDepth(4);
      const buyBtn = addParchmentButton(this, col3X + 126, y + 14, 'BUY', () => this._press('buyPet', pet.id), {
        scale: 1.15,
        fontSize: 12,
        depth: 5,
      });
      this.petRows.push({ id: pet.id, statusTxt, buyBtn });
    });

    // Footer status & NEXT button
    this.statusLabel = addKitText(this, width / 2, 626, '強化主角・招募戰寵', {
      system: true,
      size: 14,
      color: '#ffe082',
      depth: 5,
    });

    addParchmentButton(
      this,
      width / 2,
      674,
      shopOffersNext(this.stage) ? 'NEXT' : 'TITLE',
      () => {
        this.audio?.playUiClick();
        this.continue();
      },
      { scale: 2.0, fontSize: 14, depth: 5 }
    );

    this._refreshRows();

    this.audio = new SoundManager(this);
    const onMuteKey = () => toggleAudioMute(this);
    this.input.keyboard?.on('keydown-M', onMuteKey);
    this.events.once('shutdown', () => {
      this.input.keyboard?.off?.('keydown-M', onMuteKey);
      this.audio?.dispose();
      this.audio = null;
    });
    applyAudioSettingsToScene(this, { resumeContext: false });
    this.audio.startShopBgm();
    this.audio.playUiShop();

    // Free 3-choice Roguelike Perk Picker modal when advancing to next stage
    if (shopOffersNext(this.stage) && !this._perkPickedThisVisit) {
      this._showPerkPicker();
    }
  }

  pickPerk(perkId) {
    if (!perkById(perkId)) return false;
    this.perks.push(perkId);
    this._perkPickedThisVisit = true;
    this.registry.set('perks', this.perks);
    const save = this.registry?.get?.('saveManager');
    save?.saveRunProgress?.({
      stage: this.stage,
      gold: this.gold,
      ownedWeapons: this.ownedWeapons,
      ownedPets: this.ownedPets,
      upgrades: this.upgrades,
      shopItems: this.shopItems,
      perks: this.perks,
    });
    return true;
  }

  _showPerkPicker() {
    const { width, height } = this.scale;
    const choices = rollPerkChoices(this.perks, 3, Math.random, {
      ownedWeapons: this.ownedWeapons,
      ownedPets: this.ownedPets,
    });
    if (!choices.length) return;
    const nodes = [];
    const d = 30;
    const blocker = this.add
      .rectangle(width / 2, height / 2, width, height, 0x05090f, 0.84)
      .setScrollFactor(0)
      .setDepth(d)
      .setInteractive();
    nodes.push(blocker);

    const header = addKitText(this, width / 2, 118, 'CHOOSE 1 TACTICAL PERK', {
      font: FONT_HUD,
      size: 28,
      depth: d + 2,
    });
    const subHeader = this.add
      .text(width / 2, 156, `STAGE ${this.stage} 通關獎勵 — 免費三選一戰術天賦`, {
        fontFamily: 'sans-serif',
        fontSize: '18px',
        color: '#ffe082',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(d + 2);
    nodes.push(header, subHeader);

    const cardW = 300;
    const cardH = 310;
    const gap = 36;
    const startX = width / 2 - (cardW + gap);
    const cardY = height / 2 + 24;

    const closeModal = (chosen) => {
      this.audio?.playUiClick?.();
      this.pickPerk(chosen.id);
      for (const n of nodes) {
        try {
          n?.destroy?.();
        } catch (_) {}
      }
      this.statusLabel?.setText?.(`已選天賦：${chosen.titleZh}`);
    };

    choices.forEach((perk, idx) => {
      const cx = startX + idx * (cardW + gap);
      const card = this.add
        .rectangle(cx, cardY, cardW, cardH, 0x16202a, 0.96)
        .setStrokeStyle(4, perk.color, 1)
        .setScrollFactor(0)
        .setDepth(d + 2)
        .setInteractive({ useHandCursor: true });
      card.on('pointerover', () => card.setFillStyle(0x223242, 1));
      card.on('pointerout', () => card.setFillStyle(0x16202a, 0.96));
      card.on('pointerup', () => closeModal(perk));

      const tagBg = this.add
        .rectangle(cx, cardY - 108, 92, 28, perk.color, 0.22)
        .setStrokeStyle(1.5, perk.color, 0.9)
        .setScrollFactor(0)
        .setDepth(d + 3);
      const tagTxt = this.add
        .text(cx, cardY - 108, perk.tag, {
          fontFamily: 'sans-serif',
          fontSize: '14px',
          color: perk.accent,
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(d + 4);
      const enTitle = addKitText(this, cx, cardY - 52, perk.title, {
        font: FONT_HUD,
        size: 16,
        depth: d + 4,
      });
      const zhTitle = this.add
        .text(cx, cardY - 16, perk.titleZh, {
          fontFamily: 'sans-serif',
          fontSize: '24px',
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(d + 4);
      const desc = this.add
        .text(cx, cardY + 52, perk.descZh, {
          fontFamily: 'sans-serif',
          fontSize: '16px',
          color: '#cfd8dc',
          align: 'center',
          wordWrap: { width: cardW - 36 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(d + 4);
      const pickHint = this.add
        .text(cx, cardY + 122, '點擊選擇 SELECT', {
          fontFamily: 'sans-serif',
          fontSize: '14px',
          color: perk.accent,
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(d + 4);
      nodes.push(card, tagBg, tagTxt, enTitle, zhTitle, desc, pickHint);
    });
  }

  _press(kind, id) {
    this.audio?.playUiClick();
    if (kind === 'upgrade' && id === PET_HP_UPGRADE_ID && this.ownedPets.length === 0) {
      playShopDeny(this);
      this.statusLabel?.setText?.('⚠ 請先從右欄招募至少 1 隻戰寵！');
      return;
    }
    const result =
      kind === 'buy'
        ? this.buyWeapon(id)
        : kind === 'buyPet'
        ? this.buyPet(id)
        : this.upgradeStat(id);
    this._showResult(result);
    this._refreshRows();
  }

  _showResult(result) {
    if (!this.statusLabel?.setText) return;
    if (result?.ok) {
      playShopPurchase(this);
      this.statusLabel.setText('✅ 購買成功！');
      return;
    }
    playShopDeny(this);
    if (result?.reason === 'gold') this.statusLabel.setText('❌ 金幣不足');
    else if (result?.reason === 'owned') this.statusLabel.setText('已擁有');
    else if (result?.reason === 'max') this.statusLabel.setText('已達最高等級');
    else this.statusLabel.setText('無法購買');
  }

  _refreshRows() {
    this.goldLabel?.setText?.(`GOLD ${this.gold}`);
    const atk = heroAttackPower(this.upgrades);
    const critPct = Math.round((0.05 + heroCritBonus(this.upgrades)) * 100);
    const spdPct = Math.round(heroAttackSpeedMult(this.upgrades) * 100);
    this.summaryLabel?.setText?.(`主角攻 ${atk}  |  暴擊 ${critPct}%  |  攻速＆集氣 ${spdPct}%  |  出戰寵物 ${this.ownedPets.length}/4`);

    const spdMult = heroAttackSpeedMult(this.upgrades);
    for (const row of this.weaponRows) {
      const owned = this.ownedWeapons.includes(row.id);
      const cost = weaponBuyCost(row.id);
      const canBuy = !owned && this.gold >= cost;
      const dmg = weaponDamageFromHero(row.id, this.upgrades);
      const fireMs = (WEAPON_FIRE_MS[row.id] || 500) / spdMult;
      const shotsPerSec = 1000 / fireMs;
      const dps = Math.max(1, Math.round(dmg * shotsPerSec));
      const dpsLine =
        row.id === 'flame'
          ? `噴射 ${dmg}×${shotsPerSec.toFixed(1)}/秒 ｜ ${dps}+灼燒 DPS`
          : row.id === 'water'
          ? `單發 ${dmg} ｜ ${dps} DPS（蓄力巨浪破招）`
          : `單發 ${dmg} ｜ ${dps} DPS（${shotsPerSec.toFixed(1)}發/秒）`;
      row.dmgTxt?.setText?.(dpsLine);
      row.ownTxt?.setText?.(owned ? '✅ 已擁有' : `${cost}G`);
      row.ownTxt?.setColor?.(owned ? '#a5d6a7' : canBuy ? '#ffd54f' : '#ff8a80');
      row.buyBtn?.bg?.setAlpha?.(owned ? 0.28 : canBuy ? 1 : 0.48);
      row.buyBtn?.label?.setAlpha?.(owned ? 0.35 : canBuy ? 1 : 0.55);
    }

    for (const row of this.statRows) {
      const lv = this.upgrades[row.id] || 0;
      const maxed = row.def.maxLv && lv >= row.def.maxLv;
      const cost = statUpgradeCost(row.id, lv);
      const lockedNoPets = row.id === PET_HP_UPGRADE_ID && this.ownedPets.length === 0;
      const canBuy = !maxed && !lockedNoPets && this.gold >= cost;
      let statStr = `LV ${lv}`;
      if (row.id === HERO_ATK_ID) statStr = `LV ${lv}（攻擊力 ${atk}）`;
      else if (row.id === HERO_CRIT_ID) statStr = `LV ${lv}（暴擊率 ${critPct}%）`;
      else if (row.id === HERO_ASPEED_ID) statStr = `LV ${lv}（攻速＆集氣 ${spdPct}%）`;
      else if (row.id === WALL_HP_ID) statStr = `LV ${lv}（+${lv * WALL_HP_STEP} 城牆血）`;
      else if (row.id === PET_HP_UPGRADE_ID) {
        statStr = lockedNoPets ? '⚠ 需先招募戰寵 (0/4)' : `LV ${lv}（+${lv * PET_HP_UPGRADE_STEP} 寵物血）`;
      } else if (row.id === WALL_REPAIR_ID) {
        statStr = `LV ${lv}（+${lv * 260} 回充藍盾 / -${Math.min(45, lv * 6)}%傷）`;
      }
      row.valTxt?.setText?.(statStr);
      row.valTxt?.setColor?.(lockedNoPets ? '#ffab91' : '#ffe082');
      row.costTxt?.setText?.(maxed ? 'MAX' : `${cost}G`);
      row.costTxt?.setColor?.(maxed ? '#a5d6a7' : lockedNoPets ? '#90a4ae' : canBuy ? '#ffd54f' : '#ff8a80');
      row.buyBtn?.bg?.setAlpha?.(maxed || lockedNoPets ? 0.28 : canBuy ? 1 : 0.48);
      row.buyBtn?.label?.setAlpha?.(maxed || lockedNoPets ? 0.35 : canBuy ? 1 : 0.55);
    }

    for (const row of this.petRows) {
      const owned = this.ownedPets.includes(row.id);
      const cost = petBuyCost(row.id);
      const canBuy = !owned && this.gold >= cost;
      row.statusTxt?.setText?.(owned ? '✅ 已出戰' : `${cost}G`);
      row.statusTxt?.setColor?.(owned ? '#a5d6a7' : canBuy ? '#ffd54f' : '#ff8a80');
      row.buyBtn?.bg?.setAlpha?.(owned ? 0.28 : canBuy ? 1 : 0.48);
      row.buyBtn?.label?.setAlpha?.(owned ? 0.35 : canBuy ? 1 : 0.55);
    }
  }
}
