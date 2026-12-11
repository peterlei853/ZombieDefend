import { GAME_WIDTH } from '../data/waves.js';
import { PIXELLAB_KEYS } from './pixellabImported.js';
import { HORIZON_Y, WORLD_SHIFT_X } from '../systems/DepthView.js';

export const PIXELLAB_ENDLESS_SCENES = Object.freeze([
  { key: PIXELLAB_KEYS.bgRainyAlley, titleZh: '雨夜霓虹暗巷' },
  { key: PIXELLAB_KEYS.bgSubwayPlatform, titleZh: '廢棄地鐵月台' },
  { key: PIXELLAB_KEYS.bgHospitalCorridor, titleZh: '荒廢醫院走廊' },
  { key: PIXELLAB_KEYS.bgFoggyCemetery, titleZh: '迷霧墓園' },
]);

/**
 * Outdoor plates from the Nov 17 leftover set. Interiors stay cataloged.
 * The cycle does not include the five already-cataloged M2 plates.
 * PIXELLAB_HOOK: bg-m2-* — extra sky options, not a campus replacement.
 */
export const M2_SKY_CYCLE = Object.freeze([
  'bg-m2-campus-night',
  'bg-m2-residential-street',
  'bg-m2-night-apartments',
  'bg-m2-crane-skyline',
  'bg-m2-rooftop-night',
]);

/**
 * Campus plate for the fixed camera (scrollX = WORLD_SHIFT_X).
 * Layers sit above the procedural bands (depth 0–2) and below every actor.
 * Full-bleed keeps a 40×24 px margin so the plate covers the fixed view.
 * Returns false when the library textures are not in the cache.
 * @param {Phaser.Scene} scene
 * @returns {boolean}
 */
export function drawCampusBackdrop(scene) {
  if (!scene?.textures?.exists?.('bg-campus-far')) return false;
  const x0 = WORLD_SHIFT_X;

  // PIXELLAB_HOOK: campus background — assets/library/backgrounds/campus/
  if (scene.textures.exists('bg-campus-full-bleed')) {
    scene.add.image(x0 - 40, -24, 'bg-campus-full-bleed').setOrigin(0, 0).setDepth(2.5);
  }
  scene.add.image(x0, 0, 'bg-campus-far').setOrigin(0, 0).setDepth(3);
  if (scene.textures.exists('bg-campus-fire') && scene.anims?.exists?.('bg-campus-fire')) {
    scene.add.sprite(x0, 16, 'bg-campus-fire').setOrigin(0, 0).setDepth(3.5).play('bg-campus-fire');
  }
  if (scene.textures.exists('bg-campus-ground')) {
    scene.add.image(x0, 0, 'bg-campus-ground').setOrigin(0, 0).setDepth(4);
  }
  if (scene.textures.exists('bg-campus-mid')) {
    scene.add.image(x0, 0, 'bg-campus-mid').setOrigin(0, 0).setDepth(5);
  }
  if (scene.textures.exists('bg-campus-lamp') && scene.anims?.exists?.('bg-campus-lamp')) {
    const lamp = scene.add.sprite(x0 + 1090, 92, 'bg-campus-lamp');
    lamp.setOrigin(0.5, 0.5);
    lamp.setDepth(6);
    lamp.setBlendMode(Phaser.BlendModes.ADD);
    lamp.play('bg-campus-lamp');
  }
  return true;
}

/**
 * One extra 320×180 plate in the sky band, chosen by stage.
 * Campus ground layers (depth 4 and 5) stay on top of this strip.
 * Does not replace bg-campus-* or the five cataloged M2 plates.
 * @param {Phaser.Scene} scene
 * @param {number} [stage]
 * @returns {boolean}
 */
export function drawExtraM2Sky(scene, stage) {
  if (!scene?.add?.image || !scene.textures?.exists) return false;
  const ready = M2_SKY_CYCLE.filter((key) => scene.textures.exists(key));
  if (!ready.length) return false;
  const n = Math.max(1, Math.floor(Number(stage) || 1));
  const key = ready[(n - 1) % ready.length];
  scene.add
    .image(WORLD_SHIFT_X, 0, key)
    .setOrigin(0, 0)
    .setDepth(3.2)
    .setDisplaySize(GAME_WIDTH, HORIZON_Y);
  return true;
}

/**
 * Draw or cross-fade one of the 4 curated PixelLab apocalyptic 320×180
 * backgrounds into the sky band (depth 3.3, below campus ground layers 4–5).
 * Used on Stages 2–5 and rotated every 45s in Endless Survival mode.
 * @param {Phaser.Scene} scene
 * @param {number} index
 * @param {Phaser.GameObjects.Image|null} [prevImg]
 * @returns {{ img: Phaser.GameObjects.Image|null, titleZh: string }|null}
 */
export function drawPixellabSky(scene, index = 0, prevImg = null) {
  if (!scene?.add?.image || !scene.textures?.exists) return null;
  const ready = PIXELLAB_ENDLESS_SCENES.filter((s) => scene.textures.exists(s.key));
  if (!ready.length) return null;
  const entry = ready[((Math.floor(Number(index) || 0) % ready.length) + ready.length) % ready.length];
  const img = scene.add
    .image(WORLD_SHIFT_X, 0, entry.key)
    .setOrigin(0, 0)
    .setDepth(3.3)
    .setDisplaySize(GAME_WIDTH, HORIZON_Y);
  if (prevImg && prevImg.active !== false && scene.tweens?.add) {
    img.setAlpha(0);
    scene.tweens.add({
      targets: img,
      alpha: 1,
      duration: 650,
      onComplete: () => {
        if (prevImg.active !== false) prevImg.destroy?.();
      },
    });
  } else if (prevImg && prevImg.active !== false) {
    prevImg.destroy?.();
  }
  return { img, titleZh: entry.titleZh };
}
