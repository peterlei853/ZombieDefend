import { GAME_CONFIG } from '../data/GameConfig.js';
import { grassYMax, grassYMin, layoutPx } from './DepthView.js';

/**
 * Occupied footprints for zombies and pets.
 *
 * Phaser is started without Arcade physics (see src/main.js). Bodies are
 * moved by the march and the pet stepper, then this pass pushes overlaps
 * apart. Enabling Arcade now would fight that stepper and the barricade
 * halt, so the separator stays a post-step push. Barricade HP is not read.
 *
 * Sprites are feet-origin. A circle at the soles ignores the body above
 * them, so a pet can stand on a zombie's chest. Boxes use the full display
 * height. A pet is dropped below the head and torso (the upper 64% of the
 * zombie) instead of sharing that column. Same-kind pairs separate on the
 * full box. A hurt-locked body reports shift() === false and stays planted;
 * the other body takes the full push.
 */

/**
 * Share of the zombie sprite, measured from the crown, that pets must not
 * cover. 0.72 leaves the transparent foot padding plus the legs, and keeps
 * the stand inside the melee lane. A circle at the soles was letting the
 * pet sit on the chest.
 */
export const TORSO_FROM_TOP = 0.72;

/**
 * Share of the on-screen sprite width that is the legs.
 * Walk frame 0, bottom 28% opaque span: office-worker-v2 median 22/84,
 * sprinter 17/64, construction 16/88. 0.28 matches the profession legs
 * and stays well under the 64–88 canvas, so a pack can stand closer
 * without two pairs of feet occupying the same sole.
 */
export const FEET_WIDTH_RATIO = 0.28;

/**
 * Balun's 128px cell. The bottom 12% sole is about 47px (0.37).
 * 0.40 keeps the boss feet honest without using the whole canvas.
 */
export const BOSS_FEET_WIDTH_RATIO = 0.4;

/**
 * Lower-leg band for zombie-versus-zombie soles. Lane centers are ~60px
 * apart, so a short sole lets a neighbor lane pass without a body-height
 * shove. Pet torso tests still use the full sprite height.
 */
export const FEET_HEIGHT_RATIO = 0.2;

/** Cell (or display, if the cell is unknown) under this box cannot march while hurt. */
export const HURT_LOCK_CELL = 100;

/** Monsters 128px or larger are unstoppable: no hurt flinch, slow, or knockback retreat. */
export const GIANT_UNSTOPPABLE_PX = 128;

/**
 * @param {number} displayWidth
 * @param {number} [ratio]
 */
export function feetWidthFromDisplay(displayWidth, ratio = FEET_WIDTH_RATIO) {
  const full = Math.abs(Number(displayWidth) || 0);
  if (!(full > 8)) return full;
  const band = Number(ratio) > 0 ? Number(ratio) : FEET_WIDTH_RATIO;
  return Math.max(layoutPx(8), full * band);
}

/**
 * Authored cell when the texture frame is loaded. Profession rule sheets
 * are 84×84. Brute's body cell is 96×96. Both are under 100, so both lock.
 * A 128px boss cell does not.
 * @param {{ body?: { frame?: { width?: number, realWidth?: number, height?: number, realHeight?: number }, displayWidth?: number, displayHeight?: number }, skin?: { id?: string, ruleAnims?: object|null } }|null|undefined} monster
 * @returns {{ w: number, h: number }|null}
 */
export function monsterCellSize(monster) {
  // Authored cell wins over the current frame. A hurt strip is 84×N
  // on the sheet; reading that sheet width would skip the lock and
  // leave the ×0.5 march, which still creeps during the flash.
  if (monster?.skin?.ruleAnims) return { w: 84, h: 84 };
  if (monster?.skin?.id === 'brute') return { w: 96, h: 96 };
  const sw = Number(monster?.skin?.frameWidth || 0);
  const sh = Number(monster?.skin?.frameHeight || 0);
  if (sw > 0 && sh > 0) return { w: sw, h: sh };
  const frame = monster?.body?.frame;
  const fw = Number(frame?.realWidth || frame?.width);
  const fh = Number(frame?.realHeight || frame?.height);
  if (fw > 0 && fh > 0 && fw < 400 && fh < 400) return { w: fw, h: fh };
  const dw = Math.abs(Number(monster?.body?.displayWidth) || 0);
  const dh = Math.abs(Number(monster?.body?.displayHeight) || 0);
  if (dw > 0 && dh > 0) return { w: dw, h: dh };
  return null;
}

/**
 * True when this monster is larger than 128px (authored frame OR on-screen display box)
 * or marked noHurtKnockback. Unstoppable giants never flinch, slow, or retreat when hit.
 * @param {Parameters<typeof monsterCellSize>[0]} monster
 */
export function isGiantUnstoppable(monster) {
  if (!monster) return false;
  if (monster.skin?.noHurtKnockback === true) return true;
  const sw = Number(monster.skin?.frameWidth || 0);
  const sh = Number(monster.skin?.frameHeight || 0);
  if (sw >= GIANT_UNSTOPPABLE_PX || sh >= GIANT_UNSTOPPABLE_PX) return true;
  const cell = monsterCellSize(monster);
  if (cell && (cell.w >= GIANT_UNSTOPPABLE_PX || cell.h >= GIANT_UNSTOPPABLE_PX)) return true;
  const dw = Math.abs(Number(monster.body?.displayWidth) || 0);
  const dh = Math.abs(Number(monster.body?.displayHeight) || 0);
  if (dw >= GIANT_UNSTOPPABLE_PX || dh >= GIANT_UNSTOPPABLE_PX) return true;
  return false;
}

/**
 * True when this monster's cell (or display box) is under 100×100.
 * 84×84 profession zombies qualify. Hurt march then drops to 0.
 * @param {Parameters<typeof monsterCellSize>[0]} monster
 */
export function smallHurtLocksMove(monster) {
  const cell = monsterCellSize(monster);
  if (!cell) return false;
  return cell.w < HURT_LOCK_CELL && cell.h < HURT_LOCK_CELL;
}

/** Furthest a pet's feet may sit below a zombie's feet and still melee. */
export function meleeLaneCap() {
  return layoutPx(GAME_CONFIG.PETS.MELEE.Y_HALF) - layoutPx(2);
}

/**
 * How far below a zombie's feet a pet's feet must sit so the pet sprite
 * stays under the head and torso. `maxDrop` caps the lane so melee still
 * reaches (canvas px). Defaults to the melee lane. The uncapped drop is
 * returned when maxDrop is 0.
 * @param {number} petHeight
 * @param {number} zombieHeight
 * @param {number} [maxDrop]
 */
export function petLaneDrop(petHeight, zombieHeight, maxDrop = meleeLaneCap()) {
  const petH = Math.max(layoutPx(28), Number(petHeight) || 0);
  const zH = Math.max(layoutPx(48), Number(zombieHeight) || 0);
  const hipsFromFeet = zH * (1 - TORSO_FROM_TOP);
  const drop = Math.max(layoutPx(18), petH - hipsFromFeet + layoutPx(8));
  if (Number(maxDrop) > 0) return Math.min(maxDrop, drop);
  return drop;
}

/**
 * @param {{ footprintWidth?: () => number, footprintHeight?: () => number, displayWidth?: number, displayHeight?: number }} body
 */
function spriteSpan(body) {
  const wRaw = typeof body.footprintWidth === 'function' ? body.footprintWidth() : body.displayWidth;
  const hRaw = typeof body.footprintHeight === 'function' ? body.footprintHeight() : body.displayHeight;
  const w = Number(wRaw);
  const width = w > 8 ? w : layoutPx(28);
  let height = Number(hRaw);
  if (!(height > 8)) height = width;
  return { w: width, h: height };
}

/**
 * Feet-origin display box.
 * @param {{ x: number, y: number }} body
 */
function spriteBox(body) {
  const { w, h } = spriteSpan(body);
  return {
    l: body.x - w / 2,
    r: body.x + w / 2,
    t: body.y - h,
    b: body.y,
    w,
    h,
  };
}

/**
 * Head and torso: the upper TORSO_FROM_TOP of the sprite, plus a pad.
 * Legs below that line may share a column with a pet.
 * @param {{ x: number, y: number }} zombie
 * @param {number} pad
 */
function upperBody(zombie, pad) {
  const box = spriteBox(zombie);
  const torsoH = box.h * TORSO_FROM_TOP;
  return {
    l: box.l - pad,
    r: box.r + pad,
    t: box.t - pad,
    b: box.t + torsoH + pad,
  };
}

/**
 * @param {{ x: number, y: number, shift: (dx: number, dy: number) => boolean|void }} body
 * @param {number} dx
 * @param {number} dy
 */
function nudge(body, dx, dy) {
  return body.shift(dx, dy) !== false;
}

/**
 * @param {{ x: number, y: number, shift: (dx: number, dy: number) => boolean|void }} a
 * @param {{ x: number, y: number, shift: (dx: number, dy: number) => boolean|void }} b
 */
function pushAabb(a, b) {
  const pad = layoutPx(4);
  const A = spriteBox(a);
  const B = spriteBox(b);
  const overlapX = Math.min(A.r, B.r) - Math.max(A.l, B.l) + pad;
  const overlapY = Math.min(A.b, B.b) - Math.max(A.t, B.t) + pad;
  if (overlapX <= 0 || overlapY <= 0) return;
  if (overlapX <= overlapY) {
    const dir = b.x >= a.x ? 1 : -1;
    const half = overlapX / 2;
    const movedA = nudge(a, -dir * half, 0);
    const movedB = nudge(b, dir * half, 0);
    if (movedA && !movedB) nudge(a, -dir * half, 0);
    else if (movedB && !movedA) nudge(b, dir * half, 0);
    return;
  }
  const dir = b.y >= a.y ? 1 : -1;
  const half = overlapY / 2;
  const movedA = nudge(a, 0, -dir * half);
  const movedB = nudge(b, 0, dir * half);
  if (movedA && !movedB) nudge(a, 0, -dir * half);
  else if (movedB && !movedA) nudge(b, 0, dir * half);
}

/**
 * Drop the pet below the zombie's head and torso when the two are on the
 * same lane. A pet crossing the field toward its stand is left alone, so
 * a far torso cannot pin it to the grass edge. If the grass refuses the
 * drop, slide out on the shorter side instead of throwing the pet across
 * the whole sprite.
 * @param {{ x: number, y: number, kind?: string, shift: (dx: number, dy: number) => boolean|void }} pet
 * @param {{ x: number, y: number, shift: (dx: number, dy: number) => boolean|void }} zombie
 */
function pushPetOffTorso(pet, zombie) {
  if (Math.abs(pet.y - zombie.y) > layoutPx(40)) return;
  const laneDx = pet.x - zombie.x;
  const yHalf = layoutPx(GAME_CONFIG.PETS.MELEE.Y_HALF);
  // East of the zombie and still on its road lane. A drop from here parks
  // the pet on the grass edge, outside the forward box, so the swing never
  // starts. Leave the approach and the stand alone.
  if (laneDx >= -layoutPx(6) && Math.abs(pet.y - zombie.y) <= yHalf) return;
  // No extra pad here. The stand already sits layoutPx(8) below the torso,
  // and a pad on this test was shoving the pet sideways out of melee.
  const petBox = spriteBox(pet);
  const upper = upperBody(zombie, 0);
  const overlapX = Math.min(petBox.r, upper.r) - Math.max(petBox.l, upper.l);
  const overlapY = Math.min(petBox.b, upper.b) - Math.max(petBox.t, upper.t);
  if (overlapX <= 0 || overlapY <= 0) return;
  const room = zombie.y + meleeLaneCap() - pet.y;
  const drop = Math.min(upper.b - petBox.t, room);
  if (drop > 0.5 && nudge(pet, 0, drop)) return;
  // Feet are already on the melee lane. A sideways slide parks the body
  // past MELEE.RANGE, so the basic swing never starts and the attack
  // strip stays on idle. The stand may share the legs.
  if (!(room > 0.5)) return;
  const exitRight = upper.r - petBox.l;
  const exitLeft = petBox.r - upper.l;
  if (exitLeft <= exitRight) {
    if (exitLeft > 0.5 && !nudge(pet, -exitLeft, 0)) nudge(zombie, exitLeft, 0);
    return;
  }
  if (exitRight > 0.5 && !nudge(pet, exitRight, 0)) nudge(zombie, -exitRight, 0);
}

/**
 * Feet-only box. Width is whatever `footprintWidth` reported (the leg
 * band on a zombie). Height is the lower leg, not the canvas.
 * @param {{ x: number, y: number }} body
 */
function soleBox(body) {
  const { w, h } = spriteSpan(body);
  const soleH = Math.max(layoutPx(10), h * FEET_HEIGHT_RATIO);
  return {
    l: body.x - w / 2,
    r: body.x + w / 2,
    t: body.y - soleH,
    b: body.y,
    w,
    h: soleH,
  };
}

/**
 * Which way a rear marcher steps off a blocked lane.
 * Negative is up the screen (smaller Y, toward the horizon).
 * Both grass edges can take the step: split away from the front body,
 * or by a stable parity when the two soles share a Y.
 * @param {{ x: number, y: number, id?: number }} rear
 * @param {{ x: number, y: number }} front
 * @param {number} upRoom
 * @param {number} downRoom
 * @param {number} need
 */
export function laneDodgeDir(rear, front, upRoom, downRoom, need) {
  const upOk = upRoom >= need * 0.5;
  const downOk = downRoom >= need * 0.5;
  if (upOk && downOk) {
    if (Math.abs(rear.y - front.y) >= 1) return rear.y <= front.y ? -1 : 1;
    const parity = Math.abs(Math.round(Number(rear.id) || rear.x || 0));
    return parity % 2 === 0 ? -1 : 1;
  }
  if (upRoom >= downRoom) return -1;
  return 1;
}

/**
 * Two marchers whose soles overlap. The rear body (smaller X, further
 * from the right-hand fence) steps up or down the road instead of being
 * pushed back down the march. A hurt-locked `shift` returns false and
 * the other sole takes that Y step. X separation is only the fallback
 * when the grass has no room left, so the no-overlap rule still holds.
 * @param {{ x: number, y: number, kind?: string, id?: number, shift: (dx: number, dy: number) => boolean|void }} a
 * @param {{ x: number, y: number, kind?: string, id?: number, shift: (dx: number, dy: number) => boolean|void }} b
 */
/** Canvas X past which a column is treated as packed against the fence. */
const FENCE_PACK_X = layoutPx(560);
/** Minimum sole-center gap for two marchers in one column. */
const COLUMN_LANE_GAP = layoutPx(20);
/** Wider gap once both bodies are in the fence pack, so sprites don't stack. */
const FENCE_LANE_GAP = layoutPx(36);

/**
 * @param {{ x: number, y: number, kind?: string, id?: number, shift: (dx: number, dy: number) => boolean|void }} a
 * @param {{ x: number, y: number, kind?: string, id?: number, shift: (dx: number, dy: number) => boolean|void }} b
 */
function pushMarchDodge(a, b) {
  const pad = layoutPx(2);
  const A = soleBox(a);
  const B = soleBox(b);
  const overlapX = Math.min(A.r, B.r) - Math.max(A.l, B.l) + pad;
  const overlapY = Math.min(A.b, B.b) - Math.max(A.t, B.t) + pad;
  const column = overlapX > -layoutPx(8);
  const dy = Math.abs(a.y - b.y);
  const nearFence = a.x >= FENCE_PACK_X && b.x >= FENCE_PACK_X;
  const minLane = nearFence ? FENCE_LANE_GAP : COLUMN_LANE_GAP;
  const laneShort = column && dy + 0.5 < minLane;
  if (!laneShort && (overlapX <= 0 || overlapY <= 0)) return;
  const rear = a.x <= b.x ? a : b;
  const front = rear === a ? b : a;
  const need = Math.max(overlapY > 0 ? overlapY : 0, laneShort ? minLane - dy : 0);
  const upRoom = rear.y - grassYMin();
  const downRoom = grassYMax() - rear.y;
  const dir = laneDodgeDir(rear, front, upRoom, downRoom, need);
  const room = dir < 0 ? upRoom : downRoom;
  const push = Math.min(need, Math.max(0, room));
  if (push > 0.5 && nudge(rear, 0, dir * push)) return;
  const frontUp = front.y - grassYMin();
  const frontDown = grassYMax() - front.y;
  const frontRoom = dir < 0 ? frontDown : frontUp;
  const frontPush = Math.min(need, Math.max(0, frontRoom));
  if (frontPush > 0.5 && nudge(front, 0, -dir * frontPush)) return;
  const dirX = front.x >= rear.x ? 1 : -1;
  const half = overlapX / 2;
  const movedRear = nudge(rear, -dirX * half, 0);
  const movedFront = nudge(front, dirX * half, 0);
  if (movedRear && !movedFront) nudge(rear, -dirX * half, 0);
  else if (movedFront && !movedRear) nudge(front, dirX * half, 0);
}

/**
 * @param {{ x: number, y: number, kind?: string, shift: (dx: number, dy: number) => void }} a
 * @param {{ x: number, y: number, kind?: string, shift: (dx: number, dy: number) => void }} b
 */
function pushApart(a, b) {
  const aPet = a.kind === 'pet';
  const bPet = b.kind === 'pet';
  if (aPet !== bPet) {
    pushPetOffTorso(aPet ? a : b, aPet ? b : a);
    return;
  }
  if (!aPet && a.kind === 'zombie' && b.kind === 'zombie') {
    pushMarchDodge(a, b);
    return;
  }
  pushAabb(a, b);
}

/**
 * @param {Array<{ x: number, y: number, shift?: (dx: number, dy: number) => void }>|null|undefined} bodies
 * @param {{ rounds?: number, clamp?: (body: object) => void }} [opts]
 */
export function separateFootprints(bodies, opts = {}) {
  const items = (Array.isArray(bodies) ? bodies : []).filter(
    (body) => body && Number.isFinite(body.x) && Number.isFinite(body.y) && typeof body.shift === 'function'
  );
  const rounds = opts.rounds > 0 ? opts.rounds : 6;
  for (let n = 0; n < rounds; n += 1) {
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) pushApart(items[i], items[j]);
    }
  }
  if (typeof opts.clamp === 'function') {
    for (const body of items) opts.clamp(body);
  }
  return items.length;
}

/** Keep a pet sole on the grass after a push. */
export function clampPetFoot(y) {
  return Math.min(grassYMax(), Math.max(grassYMin(), y));
}
