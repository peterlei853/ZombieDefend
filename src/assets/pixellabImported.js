/**
 * Manifest & preloader for the 18 curated PixelLab assets downloaded into
 * `assets/pixellab-imported/`. Kept separate from `asset-index.json` so
 * existing library payload checks remain unaffected.
 */

export const PIXELLAB_KEYS = Object.freeze({
  // Pickups & Projectiles
  healCross: 'pl-fx-heal-cross',
  pickupPotion: 'pl-pickup-potion',
  projGrenade: 'pl-proj-grenade',
  projPlasma: 'pl-proj-plasma',

  // Street Props
  propGasPump: 'pl-prop-gas-pump',
  propTireStack: 'pl-prop-tire-stack',
  propJerseyBarrier: 'pl-prop-jersey-barrier',
  propWaterCooler: 'pl-prop-water-cooler',
  propNewsKiosk: 'pl-prop-news-kiosk',
  propPallet: 'pl-prop-pallet',

  // UI Panels
  uiBossBar: 'pl-ui-hp-bar-boss',
  uiCombo: 'pl-ui-combo',
  uiAchievements: 'pl-ui-achievements',
  uiStarsRating: 'pl-ui-stars-rating',

  // Stage / Endless Backgrounds
  bgRainyAlley: 'pl-bg-rainy-alley',
  bgSubwayPlatform: 'pl-bg-subway-platform',
  bgHospitalCorridor: 'pl-bg-hospital-corridor',
  bgFoggyCemetery: 'pl-bg-foggy-cemetery',
});

export const PIXELLAB_ASSET_LIST = Object.freeze([
  // Pickups & Projectiles
  { key: PIXELLAB_KEYS.healCross, path: 'assets/pixellab-imported/pickups/fx-heal-cross.png' },
  { key: PIXELLAB_KEYS.pickupPotion, path: 'assets/pixellab-imported/pickups/pickup-potion.png' },
  { key: PIXELLAB_KEYS.projGrenade, path: 'assets/pixellab-imported/pickups/proj-grenade.png' },
  { key: PIXELLAB_KEYS.projPlasma, path: 'assets/pixellab-imported/pickups/proj-plasma.png' },

  // Street Props
  { key: PIXELLAB_KEYS.propGasPump, path: 'assets/pixellab-imported/props/prop-gas-pump.png' },
  { key: PIXELLAB_KEYS.propTireStack, path: 'assets/pixellab-imported/props/prop-tire-stack.png' },
  { key: PIXELLAB_KEYS.propJerseyBarrier, path: 'assets/pixellab-imported/props/prop-jersey-barrier.png' },
  { key: PIXELLAB_KEYS.propWaterCooler, path: 'assets/pixellab-imported/props/prop-water-cooler.png' },
  { key: PIXELLAB_KEYS.propNewsKiosk, path: 'assets/pixellab-imported/props/prop-news-kiosk.png' },
  { key: PIXELLAB_KEYS.propPallet, path: 'assets/pixellab-imported/props/prop-pallet.png' },

  // UI Panels
  { key: PIXELLAB_KEYS.uiBossBar, path: 'assets/pixellab-imported/ui/ui-hp-bar-boss.png' },
  { key: PIXELLAB_KEYS.uiCombo, path: 'assets/pixellab-imported/ui/ui-combo.png' },
  { key: PIXELLAB_KEYS.uiAchievements, path: 'assets/pixellab-imported/ui/ui-achievements.png' },
  { key: PIXELLAB_KEYS.uiStarsRating, path: 'assets/pixellab-imported/ui/ui-stars-rating.png' },

  // Stage / Endless Backgrounds
  { key: PIXELLAB_KEYS.bgRainyAlley, path: 'assets/pixellab-imported/backgrounds/bg-rainy-alley.png' },
  { key: PIXELLAB_KEYS.bgSubwayPlatform, path: 'assets/pixellab-imported/backgrounds/bg-subway-platform.png' },
  { key: PIXELLAB_KEYS.bgHospitalCorridor, path: 'assets/pixellab-imported/backgrounds/bg-hospital-corridor.png' },
  { key: PIXELLAB_KEYS.bgFoggyCemetery, path: 'assets/pixellab-imported/backgrounds/bg-foggy-cemetery.png' },
]);

export const PIXELLAB_BG_CYCLE = Object.freeze([
  PIXELLAB_KEYS.bgRainyAlley,
  PIXELLAB_KEYS.bgSubwayPlatform,
  PIXELLAB_KEYS.bgHospitalCorridor,
  PIXELLAB_KEYS.bgFoggyCemetery,
]);

/**
 * Queue all 18 PixelLab PNG textures in BootScene.preload().
 * @param {Phaser.Scene} scene
 */
export function preloadPixellabAssets(scene) {
  if (!scene?.load?.image) return;
  for (const item of PIXELLAB_ASSET_LIST) {
    if (!scene.textures?.exists?.(item.key)) {
      scene.load.image(item.key, item.path);
    }
  }
}

/**
 * Spawn a rising glowing green heal-cross icon (`pl-fx-heal-cross`) at (x, y).
 * Safe no-op in headless Node tests.
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y
 * @param {number} [depth]
 */
export function spawnHealCrossFx(scene, x, y, depth = 900) {
  if (!scene?.add?.image || !scene.textures?.exists?.(PIXELLAB_KEYS.healCross)) return null;
  const img = scene.add.image(x, y, PIXELLAB_KEYS.healCross);
  img.setOrigin?.(0.5, 0.5);
  img.setScale?.(0.45);
  img.setDepth?.(depth);
  scene.tweens?.add?.({
    targets: img,
    y: y - 34,
    scale: 0.72,
    alpha: 0,
    duration: 680,
    ease: 'Cubic.easeOut',
    onComplete: () => {
      if (img.active) img.destroy();
    },
  });
  return img;
}
