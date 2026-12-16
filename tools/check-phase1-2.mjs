/**
 * Automated verification for Phase 1 + Phase 2 (Demo Gate #1).
 * Run: node tools/check-phase1-2.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Stub Phaser minimal global so Scene modules can be imported in Node
globalThis.Phaser = globalThis.Phaser || {
  Scene: class { constructor(key) { this.sceneKey = key; } },
  AUTO: 0,
  Scale: { FIT: 1, CENTER_BOTH: 1 },
  BlendModes: { ADD: 1 },
  Input: { Keyboard: { KeyCodes: { SPACE: 32, Q: 81, H: 72, L: 76, V: 86, E: 69, U: 85 } } },
  Math: { Distance: { Between: (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1) } },
  Game: class {},
};

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;

function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error(`FAIL: ${msg}`);
  }
}

// 1. Import every JS module under src/ (except main.js which instantiates Phaser.Game)
function collectJs(dir, list = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) collectJs(full, list);
    else if (e.name.endsWith('.js') && e.name !== 'main.js') list.push(full);
  }
  return list;
}

const srcFiles = collectJs(path.join(rootDir, 'src'));
for (const file of srcFiles) {
  await import(`file:///${file.replace(/\\/g, '/')}`);
}
console.log(`Imported all ${srcFiles.length} src modules cleanly.`);

// 2. Verify boot payload reduction
const indexData = JSON.parse(fs.readFileSync(path.join(rootDir, 'assets/library/asset-index.json'), 'utf8'));
const { stageLibraryFilter } = await import('../src/assets/petLineup.js');
const { STAGE_LIBRARY_CATEGORIES } = await import('../src/assets/libraryAssets.js');
const libSrc = fs.readFileSync(path.join(rootDir, 'src/assets/libraryAssets.js'), 'utf8');
assert(!libSrc.includes('XMLHttpRequest'), 'blocking sync XMLHttpRequest removed from libraryAssets.js');

let bootTexCount = 0;
let bootTexBytes = 0;
for (const asset of indexData.assets) {
  if (!STAGE_LIBRARY_CATEGORIES.includes(asset.category)) continue;
  if (!stageLibraryFilter(asset)) continue;
  bootTexCount++;
  bootTexBytes += fs.statSync(path.join(rootDir, asset.path)).size;
}
console.log(`Filtered BootScene textures: ${bootTexCount} files (${(bootTexBytes / 1024 / 1024).toFixed(2)} MB) — down from 1167 files!`);
assert(bootTexCount < 760, `boot textures significantly reduced (${bootTexCount})`);

// 3. Verify SaveManager persistence & resetRunProgress
const { SaveManager } = await import('../src/data/SaveManager.js');
const bag = new Map();
const storage = {
  getItem: (k) => (bag.has(k) ? bag.get(k) : null),
  setItem: (k, v) => bag.set(k, String(v)),
};
const save = new SaveManager(storage).bind('playtest-user');
save.setSelectedPetId('dragon');
save.saveRunProgress({ stage: 3, gold: 280, ownedWeapons: ['water', 'sling'], upgrades: { water: 2 } });

const reloaded = new SaveManager(storage).bind('playtest-user');
assert(reloaded.getSelectedPetId() === 'dragon', 'selectedPetId persists');
assert(reloaded.getStage() === 3, 'stage persists across reload');
assert(reloaded.getGold() === 280, 'gold persists across reload');
assert(reloaded.getOwnedWeapons().join(',') === 'water,sling', 'ownedWeapons persist');
assert(reloaded.getUpgrades().water === 2, 'weapon upgrades persist');

reloaded.resetRunProgress();
assert(reloaded.getGold() === 0 && reloaded.getStage() === 1, 'resetRunProgress clears gold & stage');
assert(reloaded.getSelectedPetId() === 'dragon', 'resetRunProgress preserves chosen pet');

// 4. Verify all 7 Zombie Role mechanics + post-90s barricade damage
const { applyZombieRoleToSpawn, getZombieRoleSpec } = await import('../src/data/zombieRoles.js');
const { Zombie } = await import('../src/entities/Zombie.js');
const { LootDropManager } = await import('../src/systems/LootDropManager.js');
const StageSceneMod = await import('../src/scenes/StageScene.js');
const StageScene = StageSceneMod.default;

const sprinterSpawn = applyZombieRoleToSpawn({ hp: 100, speed: 40, dps: 8, gold: 20, skin: 'sprinter' });
assert(sprinterSpawn.speed > 70 && sprinterSpawn.hp < 70 && sprinterSpawn.variant === 'runner', 'sprinter is fast light runner');

const mechSpawn = applyZombieRoleToSpawn({ hp: 100, speed: 40, dps: 8, gold: 20, skin: 'mech-giant' });
assert(mechSpawn.hp >= 300 && mechSpawn.roleSpec.noHurtKnockback === true, 'mech-giant is heavy unstoppable elite');

function makeMockScene() {
  const scene = {
    ended: false,
    zombies: [],
    _roleKillGold: 0,
    _laneCycle: { order: [] },
    waveManager: { isTimeUp: () => true },
    barricade: {
      hp: 1440,
      contactXAt: () => 900,
      flashAtY() {},
      spawnImpact() {},
    },
    expOrbs: { onZombieDeath() {} },
    audio: { playEnemyCue() {}, playZombieHurt() {}, playZombieDeath() {}, playHitImpact() {}, playProfessionDeath: () => false, playS4Vocal: () => false },
    anims: { exists: () => false, get: () => null },
    textures: { exists: () => false },
    tweens: { killTweensOf() {}, add() {} },
    time: { delayedCall() {} },
    add: {
      rectangle: (x, y, w, h) => ({
        x, y, width: w, height: h, displayWidth: w, displayHeight: h, active: true,
        setStrokeStyle() { return this; },
        setScale() { return this; },
        setDepth() { return this; },
        setOrigin() { return this; },
        setVisible() { return this; },
        setPosition(nx, ny) { this.x = nx; this.y = ny; return this; },
        setFillStyle() { return this; },
        destroy() { this.active = false; },
      }),
      circle: () => ({ setStrokeStyle() { return this; }, setDepth() { return this; }, destroy() {} }),
      text: () => ({ setOrigin() { return this; }, setDepth() { return this; }, destroy() {} }),
    },
  };
  scene.lootDrops = new LootDropManager(scene);
  scene.onZombieRoleDeath = StageScene.prototype.onZombieRoleDeath.bind(scene);
  return scene;
}

const mockScene = makeMockScene();

// 4a. Post-90s real barricade damage
const walker = new Zombie(mockScene, { x: 890, y: 460, hp: 50, speed: 30, dps: 12, skin: 'office-worker-v2' });
walker.atBarricade = true;
assert(walker.contactDamage(1) === 12, 'zombies still deal real barricade DPS after 90s clock!');

// 4b. Riot armor shield absorption & L2 shatter
const riotCfg = applyZombieRoleToSpawn({ hp: 100, speed: 40, dps: 10, gold: 20, skin: 'riot' });
const riot = new Zombie(mockScene, { x: 600, y: 460, ...riotCfg });
const initialArmor = riot.armorHp;
assert(initialArmor > 40, `riot spawns with armor (${initialArmor})`);
riot.takeDamage(10, { kind: 'water', charge: 1 });
assert(riot.armorHp > 0 && riot.hp > riot.maxHp - 5, 'light L1 shot is mostly absorbed by riot shield');
riot.takeDamage(35, { kind: 'water', charge: 3 });
assert(riot.armorHp === 0, 'charged L3 wave shatters riot armor!');

// 4c. Slime splits into 2 slime-mini on death
const slimeCfg = applyZombieRoleToSpawn({ hp: 60, speed: 32, dps: 6, gold: 14, skin: 'slime' });
const slime = new Zombie(mockScene, { x: 550, y: 460, ...slimeCfg });
mockScene.zombies.push(slime);
slime.takeDamage(999, { kind: 'water', charge: 1 });
const minis = mockScene.zombies.filter((z) => z.alive && z.roleSpec?.id === 'slime-mini');
assert(minis.length === 2, `slime death spawns 2 living slime-mini (got ${minis.length})`);

// 4d. Mid-lane Exploder kill blasts nearby zombies & awards chain gold
const victim = new Zombie(mockScene, { x: 520, y: 460, hp: 30, speed: 30, dps: 5, gold: 18, skin: 'office-worker-v2' });
const expCfg = applyZombieRoleToSpawn({ hp: 80, speed: 38, dps: 8, gold: 20, skin: 'exploder' });
const exploder = new Zombie(mockScene, { x: 530, y: 460, ...expCfg });
mockScene.zombies.push(victim, exploder);
exploder.takeDamage(999, { kind: 'water', charge: 1 });
assert(!victim.alive && minis.every((m) => !m.alive), 'mid-lane exploder kill blasts nearby victim + slime-minis!');
assert(mockScene._roleKillGold === 28, `chain kill awards victim (18G) + 2 slime-minis (10G) = 28G (${mockScene._roleKillGold})`);

// 4e. Nurse heals wounded nearby zombie
const hurtAlly = new Zombie(mockScene, { x: 500, y: 460, hp: 100, speed: 30, dps: 5, skin: 'chef' });
hurtAlly.hp = 40;
const nurseCfg = applyZombieRoleToSpawn({ hp: 90, speed: 30, dps: 5, skin: 'nurse' });
const nurse = new Zombie(mockScene, { x: 470, y: 460, ...nurseCfg });
nurse._healCd = 0.01;
mockScene.zombies.push(hurtAlly, nurse);
nurse.update(0.1, 900, null);
assert(hurtAlly.hp > 40, `nurse healed wounded ally from 40 to ${hurtAlly.hp}`);

// 4f. Treasure Clown bursts coins/gems & awards gold on pickup
const clownCfg = applyZombieRoleToSpawn({ hp: 90, speed: 40, dps: 5, gold: 30, skin: 'clown' });
const clown = new Zombie(mockScene, { x: 700, y: 460, ...clownCfg });
mockScene.zombies.push(clown);
clown.takeDamage(999, { kind: 'water', charge: 1 });
assert(mockScene.lootDrops._drops.length === 6, 'clown death spawns 6 loot pickups');
let collectedGold = 0;
for (let step = 0; step < 30; step++) {
  collectedGold += mockScene.lootDrops.update(100, { x: 710, y: 460 });
}
assert(collectedGold >= 50, `hero collects clown coin/gem burst (${collectedGold}G)`);

// 5. Verify Breakable Props & Oil Barrel Mega-Explosion + Chain Reaction
const { BreakablePropManager } = await import('../src/systems/BreakablePropManager.js');
const { BreakableProp } = await import('../src/entities/BreakableProp.js');
const propScene = makeMockScene();
propScene.add.ellipse = (x, y, w, h) => ({
  x, y, width: w, height: h, active: true,
  setStrokeStyle() { return this; },
  setDepth() { return this; },
  destroy() { this.active = false; },
});
propScene.breakableProps = new BreakablePropManager(propScene);
const spawnedProps = propScene.breakableProps.spawnForStage(2);
const barrels = spawnedProps.filter((p) => p.explosive);
const clutters = spawnedProps.filter((p) => !p.explosive);
assert(spawnedProps.length >= 5 && spawnedProps.length <= 7, `stage spawns 5-7 random props (got ${spawnedProps.length})`);
assert(barrels.length === 2, `stage guarantees 2 explosive oil barrels (got ${barrels.length})`);
assert(clutters.length >= 3, `stage spawns 3+ breakable clutter props (got ${clutters.length})`);

// Test oil barrel big explosion + chain reaction into adjacent barrel & zombie kill
propScene.breakableProps.clearAll();
const b1 = new BreakableProp(propScene, {
  typeId: 'oil-barrel', x: 560, y: 460, stage: 1,
  onDestroyed: (p) => propScene.breakableProps._onPropBroken(p),
});
const b2 = new BreakableProp(propScene, {
  typeId: 'barrel', x: 610, y: 465, stage: 1,
  onDestroyed: (p) => propScene.breakableProps._onPropBroken(p),
});
const nearbyMob = new Zombie(propScene, { x: 590, y: 460, hp: 90, speed: 30, dps: 5, gold: 22, skin: 'office-worker-v2' });
propScene.breakableProps.props.push(b1, b2);
propScene.zombies.push(nearbyMob);
propScene.time.delayedCall = (_ms, fn) => fn(); // run chain synchronously in test

b1.takeDamage(10);
assert(b1.alive && b1.hp === b1.maxHp - 10, 'barrel takes partial damage before breaking');
b1.takeDamage(999);
assert(!b1.alive, 'barrel 1 explodes when HP reaches 0');
assert(!b2.alive, 'barrel 1 triggers chain explosion on nearby barrel 2!');
assert(!nearbyMob.alive, 'barrel mega-explosion kills nearby zombie');
assert(propScene.breakableProps.consumePendingGold() === 22, 'barrel explosion kill awards zombie gold');

// Test clutter break drops bonus coins
const crate = new BreakableProp(propScene, {
  typeId: 'wood-crate', x: 520, y: 470, stage: 1,
  onDestroyed: (p) => propScene.breakableProps._onPropBroken(p),
});
const dropsBefore = propScene.lootDrops._drops.length;
crate.takeDamage(999);
assert(!crate.alive && propScene.lootDrops._drops.length > dropsBefore, 'breaking wood crate drops bonus coins');

// --- Pet Melee Attack Feel Checks ---
const { PetCombat, meleeStandPoint } = await import('../src/systems/PetCombat.js');
const { layoutPx } = await import('../src/systems/DepthView.js');
const { GAME_CONFIG } = await import('../src/data/GameConfig.js');

// 1. meleeStandPoint places pet close in front of zombie (not far out at full range)
const stand = meleeStandPoint(600, 420, 300, 420);
assert(!stand.hold, 'distant pet should walk to melee stand point');
assert(stand.x > 300 && stand.x <= 300 + layoutPx(46) + 0.5, `meleeStandPoint stands close in front of zombie (got dx=${stand.x - 300})`);

// 2. Small hurt-locked zombie actually slides backward on beginPetSlide (not cancelled to 0!)
const smallZ = new Zombie(propScene, { x: 400, y: 440, hp: 120, speed: 30, dps: 10, skin: 'office-worker-v2' });
smallZ.hurtMarchLocked = () => true;
const startX = smallZ.body.x;
smallZ.beginPetSlide(layoutPx(14), 130);
smallZ.update(0.13, 900);
assert(smallZ.body.x <= startX - 2 && smallZ.body.x >= startX - 8, `hurt-locked zombie slides back 2..8px on pet hit (start=${startX}, after=${smallZ.body.x})`);

// 3. Forward lunge moves pet forward at impact and returns cleanly to start X with real crit multiplier
const petCombat = new PetCombat(propScene);
const startPetX = 520;
const mockSprite = {
  x: startPetX,
  y: 440,
  active: true,
  scaleX: 1,
  scaleY: 1,
  setScale(sx, sy = sx) { this.scaleX = sx; this.scaleY = sy; },
  setDepth() {},
  setFlipX() {},
  setFlipY() {},
};
const mockActor = {
  sprite: mockSprite,
  role: { id: 'dragon', element: 'fire', attack: 'pet-dragon-attack' },
  x: startPetX,
  y: 440,
  hp: 100,
  maxHp: 100,
  phase: 'field',
  state: 'idle',
  meleePhase: null,
  meleeLeft: 0,
  meleeGap: 0,
  meleeOffsetX: 0,
  meleeSquash: 0,
};
const targetZ = new Zombie(propScene, { x: startPetX - layoutPx(36), y: 440, hp: 200, speed: 30, dps: 10, skin: 'office-worker-v2' });
const started = petCombat.tryBasic(mockActor, [targetZ]);
assert(started && mockActor.meleePhase === 'windup', 'pet tryBasic starts melee windup when zombie is in range');

// Advance halfway through windup -> impact
const origRandom = Math.random;
Math.random = () => 0.01; // force crit!
try {
  petCombat._advanceMelee(mockActor, GAME_CONFIG.PETS.MELEE.WINDUP_MS, [targetZ]);
} finally {
  Math.random = origRandom;
}
assert(mockSprite.x < startPetX - layoutPx(8), `pet lunges forward toward zombie on impact (start=${startPetX}, impactX=${mockSprite.x})`);
assert(mockActor.meleePhase === 'recover', 'pet enters recover phase after melee impact');
const critDmgDealt = 200 - targetZ.hp;
assert(critDmgDealt >= Math.round(GAME_CONFIG.PETS.MELEE.DAMAGE * 1.5), `pet crit deals boosted damage (dealt=${critDmgDealt})`);

// Finish recovery -> pet returns cleanly to startPetX (zero drift)
petCombat._advanceMelee(mockActor, GAME_CONFIG.PETS.MELEE.RECOVER_MS + 10, [targetZ]);
assert(Math.abs(mockSprite.x - startPetX) < 0.01, `pet returns cleanly to start X after recovery (start=${startPetX}, end=${mockSprite.x})`);
assert(mockActor.meleeSquash === 0, 'pet meleeSquash resets to 0 after recovery');

// --- Phase 3: Dual Weapons, Water Scaling & Elemental Combos ---
const { WEAPON_TRAITS, grantStageWeapons } = await import('../src/assets/heroDeploy.js');
const { WeaponSystem } = await import('../src/systems/WeaponSystem.js');
const { WATER_AOE_TICK_DMG } = await import('../src/assets/waterMounts.js');

assert(WEAPON_TRAITS.water.label === 'Water Cannon', 'water weapon renamed to Water Cannon');
const startGuns = grantStageWeapons(1, []);
assert(startGuns.length === 1 && startGuns[0] === 'water', `Stage 1 starts with ONLY hero main gun Water Cannon (got ${startGuns.join(',')})`);

// Water L2/L3 AOE tick scales with upgrades.water
const ws = new WeaponSystem(propScene);
ws.setOwnedWeapons(['water', 'sling', 'bubble', 'lightning', 'frost', 'flame']);
ws.setUpgrades({ water: 5 }); // +100% damage -> 2x WATER_AOE_TICK_DMG
const waterVictim = new Zombie(propScene, { x: 400, y: 440, hp: 100, speed: 30, dps: 10, skin: 'office-worker-v2' });
ws._payAoeTick(waterVictim, { x: 400, y: 440 }, false, 2);
assert(waterVictim.isWet(), 'Water Cannon AOE tick marks zombie wet');
assert(100 - waterVictim.hp >= WATER_AOE_TICK_DMG * 2, `Water L2/L3 tick scales with upgrades (dealt=${100 - waterVictim.hp})`);

// Dual loadout auto-fire sub-weapon without SPACE held
const dualBullets = [];
const dualTarget = new Zombie(propScene, { x: 380, y: 440, hp: 100, speed: 30, dps: 10, skin: 'office-worker-v2' });
ws._cooldowns.sling = 0;
const autoFired = ws._updateFrontFire(16, [dualTarget], dualBullets, {
  canFire: true,
  dualMode: true,
  subWeaponId: 'sling',
  waterCharge: true,
  waterHeld: false,
  triggerHeld: false,
  muzzles: [
    { id: 'water', x: 700, y: 410 },
    { id: 'sling', x: 710, y: 440 },
  ],
  waterMount: { muzzleX: 700, muzzleY: 410 },
});
assert(autoFired === 'sling' && dualBullets.length === 1, 'Dual mode auto-fires active sub-weapon even when SPACE is up');

// Combo 1: Water (Wet) + Lightning => SHOCK! (+2 chain jumps & stun)
const shockMob = [0, 1, 2, 3, 4].map((i) =>
  new Zombie(propScene, { x: 300 + i * 40, y: 440, hp: 200, speed: 30, dps: 10, skin: 'office-worker-v2' })
);
shockMob[0].applyWet(3000);
ws.armHits(shockMob, []);
ws._applyFrontHit(shockMob[0], { weaponId: 'lightning', damage: 14, impact: WEAPON_TRAITS.lightning.impact });
const stunnedCount = shockMob.filter((z) => z.isFrozen()).length;
assert(stunnedCount >= 4, `Water + Lightning SHOCK chains +2 jumps and stuns targets (stunned=${stunnedCount})`);

// Combo 2: Frost (Frozen) + Sling => SHATTER! (2.0x heavy crit & clears freeze)
const iceMob = new Zombie(propScene, { x: 400, y: 440, hp: 200, speed: 30, dps: 10, skin: 'office-worker-v2' });
iceMob.applyRoot(1200);
ws._queueSlingImpact(iceMob, { weaponId: 'sling', damage: 20, knockbackBodies: 2 });
assert(!iceMob.isFrozen(), 'Shatter consumes freeze on Sling impact');
ws._stepSlingBeats(500);
assert(200 - iceMob.hp >= 40, `Frost + Sling SHATTER deals 2.0x damage (dealt=${200 - iceMob.hp})`);

// Combo 3: Flame (Burning) + Bubble => STEAM! (AoE burst hits neighbor)
const burnPrimary = new Zombie(propScene, { x: 400, y: 440, hp: 200, speed: 30, dps: 10, skin: 'office-worker-v2' });
const burnNeighbor = new Zombie(propScene, { x: 440, y: 445, hp: 200, speed: 30, dps: 10, skin: 'office-worker-v2' });
burnPrimary.applyBurn(5, 400, 1500);
ws.armHits([burnPrimary, burnNeighbor], []);
ws._applyFrontHit(burnPrimary, { weaponId: 'bubble', damage: 12, split: false, impact: WEAPON_TRAITS.bubble.impact });
assert(burnNeighbor.hp < 200, `Flame + Bubble STEAM AoE damages nearby zombie (neighbor hp=${burnNeighbor.hp})`);

// --- Phase 4: Pet 3-Tier Evolution, Skills, 4 Distinct Roles & Charge HUD ---
const { PET_LINEUP, PET_STAGE_KEYS, petRole } = await import('../src/assets/petLineup.js');
const { PetEvolve } = await import('../src/systems/PetEvolve.js');

assert(petRole('panda')?.maxHp === 170, 'Panda tank starts at 170 maxHp');
assert(petRole('lion')?.critBonus >= 0.15, 'Lion assassin has elevated critBonus');
for (const pet of PET_LINEUP) {
  assert(PET_STAGE_KEYS.has(pet.youngIdle) && PET_STAGE_KEYS.has(pet.ancientIdle), `${pet.id} young & ancient idle keys loaded`);
}

// Verify Defender keeps clunky legacy pet skill casts disabled
const defenderSrc = fs.readFileSync(path.join(rootDir, 'src/entities/Defender.js'), 'utf8');
assert(defenderSrc.includes('skillsEnabled: false'), 'Defender keeps legacy pet skill casts disabled');

// Verify PetCombat keeps consistent baby sprite + portraitViews micro-HUD data
const evolve = new PetEvolve();
const p4Combat = new PetCombat(propScene, { skillsEnabled: false });
p4Combat.evolve = evolve;
const pandaActor = p4Combat._actors.find((a) => a.role.id === 'panda');
assert(pandaActor?.maxHp === 170, 'Panda actor spawns with 170 maxHp');
assert(p4Combat._babyIdleKey(pandaActor) === 'pet-panda-baby-idle', 'Tier 1 uses consistent baby idle');
evolve.addExp('panda', 45);
assert(p4Combat._babyIdleKey(pandaActor) === 'pet-panda-baby-idle', 'Tier 2 keeps consistent sprite without pop');
evolve.addExp('panda', 90);
const views = p4Combat.portraitViews();
const pandaView = views.find((v) => v.id === 'panda');
assert(pandaView && pandaView.tier === 3 && pandaView.hpMax === 170 && typeof pandaView.reviveSec === 'number', 'portraitViews exposes tier, hpMax, and reviveSec');

// Verify Water Cannon charge HUD info
ws._charge = { ms: 2000, up: 0, ready: true };
assert(ws.getWaterChargeInfo().tier === 2, 'Water charge HUD reports L2 at 2000ms');
ws._charge = { ms: 4200, up: 0, ready: true };
assert(ws.getWaterChargeInfo().tier === 3 && ws.getWaterChargeInfo().ratio === 1, 'Water charge HUD reports L3 MAX at 4200ms');

// --- Phase 5: Roguelike Perks & Battlefield Supply Pickups ---
const { PERK_POOL, rollPerkChoices, computePerkModifiers } = await import('../src/data/roguelikePerks.js');

assert(PERK_POOL.length === 12, `PERK_POOL has 12 tactical perks (got ${PERK_POOL.length})`);
const rolled3 = rollPerkChoices(['turbo-charge'], 3);
assert(rolled3.length === 3 && !rolled3.some((p) => p.id === 'turbo-charge'), 'rollPerkChoices returns 3 unique unowned perks');
const mods = computePerkModifiers(['turbo-charge', 'heavy-wall', 'gold-rush', 'oil-master']);
assert(mods.chargeSpeedMult > 1.3 && mods.wallBonusHp === 300 && mods.goldMult === 1.3 && mods.extraBarrels === 2, 'computePerkModifiers aggregates perk bonuses accurately');

// SaveManager persists & resets perks
const perkSave = new SaveManager();
perkSave.bind('perk-tester');
perkSave.saveRunProgress({ stage: 2, gold: 80, perks: ['turbo-charge', 'split-water'] });
assert(perkSave.getPerks().length === 2 && perkSave.getPerks()[0] === 'turbo-charge', 'SaveManager persists perks');
perkSave.resetRunProgress();
assert(perkSave.getPerks().length === 0, 'SaveManager.resetRunProgress clears perks');

// Battlefield Pickups: heal (+180 wall), speed (8s hyper), bomb (55 dmg AoE)
propScene.barricade.maxHp = 1440;
propScene.barricade.hp = 1000;
propScene.lootDrops._triggerBattlePickup({ kind: 'heal', label: '+180 WALL', accent: '#69f0ae', color: 0x69f0ae }, 400, 440);
assert(propScene.barricade.hp === 1180, 'Battle pickup heal restores +180 Wall HP');

propScene.hyperBuffMs = 0;
propScene.lootDrops._triggerBattlePickup({ kind: 'speed', label: 'HYPER 8s!', accent: '#80deea', color: 0x4fc3f7 }, 400, 440);
assert(propScene.hyperBuffMs === 8000, 'Battle pickup speed grants 8000ms hyperBuffMs');

const bombMob = new Zombie(propScene, { x: 400, y: 440, hp: 100, speed: 30, dps: 10, skin: 'office-worker-v2' });
propScene.zombies = [bombMob];
propScene.lootDrops._triggerBattlePickup({ kind: 'bomb', label: 'MEGA BOMB!', accent: '#ff8a80', color: 0xff7043 }, 400, 440);
assert(bombMob.hp === 45, `Battle pickup bomb deals 55 AoE damage (remaining hp=${bombMob.hp})`);

// --- Polish Checks: >128px Unstoppable Giants, Smooth Knockback, Pet Auto-Retreat Heal ---
const { isGiantUnstoppable } = await import('../src/systems/footprints.js');

// 1. >=128px giant ignores knockback, hurt slow, and hurt strip
const giant = new Zombie(propScene, { x: 420, y: 440, hp: 500, speed: 24, dps: 20, skin: 'office-worker-v2' });
giant.body.displayWidth = 128;
giant.body.displayHeight = 128;
assert(isGiantUnstoppable(giant), '128px monster is recognized as unstoppable giant');
const gx0 = giant.body.x;
giant.applyKnockback(60);
giant.beginPetSlide(20, 120);
giant._beginHurtSlow();
assert(!(giant._petSlideMs > 0) && !(giant._hurtMs > 0) && giant.body.x === gx0, '128px giant never slows or retreats when hit');

// 2. Normal zombie knockback scales strictly within 2..8 px (no big teleport)
const normalZ = new Zombie(propScene, { x: 420, y: 440, hp: 120, speed: 30, dps: 10, skin: 'office-worker-v2' });
const nx0 = normalZ.body.x;
normalZ.applyKnockback(140);
assert(normalZ.body.x === nx0 && normalZ._petSlideMs > 0 && normalZ._petSlidePx >= 2 && normalZ._petSlidePx <= 8, `normal zombie knockback stays in 2..8px (got ${normalZ._petSlidePx})`);

// 3. Pet retreats to heal behind fence for 30s when HP runs out, then auto-wakes at full HP
pandaActor.phase = 'field';
pandaActor.sprite = mockSprite;
pandaActor.hp = 10;
p4Combat._damage(pandaActor, 50);
assert(pandaActor.retreatHeal === true && pandaActor.phase === 'field', 'depleted pet triggers retreatHeal behind fence instead of vanishing');
assert(!p4Combat.fieldPets().some((p) => p.id === 'panda'), 'retreating pet is untargetable while running back to heal');
pandaActor.rest = 'sleep';
p4Combat._tickField(pandaActor, 15000, [], null, null);
assert(pandaActor.retreatHeal === true && pandaActor.hp < pandaActor.maxHp, 'pet is still healing halfway through 30s rest');
p4Combat._tickField(pandaActor, 16000, [], null, null);
assert(pandaActor.retreatHeal === false && pandaActor.hp === pandaActor.maxHp, 'pet heals to 100% after 30s behind fence and auto-wakes');

// 4. Strict face-to-face front-only combat (no hitting from behind!)
const { inForwardBox } = await import('../src/systems/PetCombat.js');
assert(inForwardBox(500, 440, 460, 440, layoutPx(64), layoutPx(30)), 'pet hits monster strictly in front (west)');
assert(!inForwardBox(500, 440, 520, 440, layoutPx(64), layoutPx(30)), 'pet NEVER hits monster behind it (east)');
assert(!inForwardBox(500, 440, 500, 440, layoutPx(64), layoutPx(30)), 'pet does not hit overlapping monster at dx=0');

const facingZ = new Zombie(propScene, { x: 440, y: 440, hp: 100, speed: 30, dps: 10, skin: 'office-worker-v2' });
const behindPet = { x: 400, y: 440, hp: 100, alive: true, radius: 16 };
const frontPet = { x: 480, y: 440, hp: 100, alive: true, radius: 16 };
assert(!facingZ._chasePet(0.016, behindPet, 900), 'east-facing monster NEVER bites pet behind it (west)');
assert(facingZ._chasePet(0.016, frontPet, 900), 'east-facing monster bites pet strictly in front (east)');

// 5. Stage 5 Boss spawns promptly (~1.8s) after Boss Warning (wave 2 startSec=17)
const { WaveManager } = await import('../src/systems/WaveManager.js');
const wm5 = new WaveManager({ stage: 5 });
const bossEntry = wm5.queue.find((q) => q.archetype?.boss);
assert(bossEntry && bossEntry.time <= 19.5, `Stage 5 Boss spawns promptly after warning (t=${bossEntry?.time}s)`);

// 6. Newly wired unused monsters: steel-balam, brute, s4-delivery, and boss castAuras
const { ZOMBIE_LIBRARY_SKINS, ZOMBIE_BOSS_SKINS } = await import('../src/assets/zombieSprites.js');
assert(ZOMBIE_LIBRARY_SKINS['s4-delivery']?.actions?.walk === 'zombie-s4-delivery-walk', 's4-delivery skin wired');
assert(ZOMBIE_BOSS_SKINS['steel-balam']?.bossSkills?.length === 3, 'steel-balam has 3 bossSkills wired');
assert(ZOMBIE_BOSS_SKINS['steel-balam']?.castAura === 'vfx-boss-balam-skill', 'steel-balam castAura wired');
assert(ZOMBIE_BOSS_SKINS['lava-balon']?.castAura === 'vfx-boss-balun-skill', 'lava-balon castAura wired');
const bruteRole = applyZombieRoleToSpawn({ hp: 150, speed: 36, dps: 16, gold: 30, skin: 'brute' });
assert(bruteRole.roleSpec?.role === 'elite' && bruteRole.hp > 240, 'brute elite role stats wired');

// 7. Escalating shop economy & Stage 3 / Stage 5 Boss armor walls
const { weaponBuyCost, weaponUpgradeCost } = await import('../src/data/shopList.js');
assert(weaponBuyCost('bubble') === 380 && weaponBuyCost('flame') === 1100, 'tiered weapon buy costs active');
assert(weaponUpgradeCost(0) === 140 && weaponUpgradeCost(2) === 400 && weaponUpgradeCost(4) === 1050, 'escalating upgrade cost curve active');
const steelRole = applyZombieRoleToSpawn({ hp: 3200, speed: 26, dps: 28, gold: 50, skin: 'steel-balam' });
const balunRole = applyZombieRoleToSpawn({ hp: 4700, speed: 28, dps: 42, gold: 50, skin: 'lava-balon' });
assert(steelRole.roleSpec?.armorRatio >= 0.25 && balunRole.roleSpec?.armorRatio >= 0.45, 'Stage 3 & Stage 5 bosses have armor shields');

// 8. All 4 Player-Pet Co-op Mechanics
// #1: Water Cannon heals pet + grants 4s HYPE
pandaActor.phase = 'field';
pandaActor.retreatHeal = false;
pandaActor.sprite = mockSprite;
pandaActor.hp = 80;
pandaActor.hypeMs = 0;
const waterBulletMock = { weaponId: 'water', charge: 2 };
assert(p4Combat.boostFromWater(2, mockSprite.x, mockSprite.y - 10, waterBulletMock), 'Water Cannon L2 boosts friendly pet');
assert(pandaActor.hp === 120 && pandaActor.hypeMs === 4000, 'Water Cannon L2 heals +40 HP and grants 4000ms HYPE');
assert(!p4Combat.boostFromWater(2, mockSprite.x, mockSprite.y - 10, waterBulletMock), 'Same water bullet does not double-heal pet');

// #2: Pet x Wet elemental synergy (Panda FREEZE!)
const wetTarget = new Zombie(propScene, { x: mockSprite.x - layoutPx(36), y: mockSprite.y, hp: 200, speed: 30, dps: 10, skin: 'office-worker-v2' });
wetTarget.applyWet(3000);
p4Combat._applyPetWaterSynergy(pandaActor, [wetTarget], 15, [wetTarget]);
assert(wetTarget.isFrozen() && !wetTarget.isWet(), 'Panda hitting wet zombie triggers FREEZE! and consumes wet');

// #3: Companion quick-heal (2x speed when hero stands on same lane behind fence)
pandaActor.retreatHeal = true;
pandaActor.rest = 'sleep';
pandaActor.hp = 50;
p4Combat._tickField(pandaActor, 3000, [], null, { x: 850, y: mockSprite.y });
assert(pandaActor.hp >= 80, `Companion quick-heal boosts recovery to 2x (hp=${pandaActor.hp})`);

// #5: Shop Pet Max HP upgrade
const { tryShopAction, PET_HP_UPGRADE_ID, PET_HP_UPGRADE_STEP } = await import('../src/data/shopList.js');
const petUp = tryShopAction({ gold: 200, ownedWeapons: ['water'], upgrades: {} }, 'upgrade', PET_HP_UPGRADE_ID, (c) => ({ ok: true, gold: 200 - c }));
assert(petUp.ok && petUp.upgrades[PET_HP_UPGRADE_ID] === 1 && petUp.gold === 70, 'Shop Pet Max HP upgrade costs 130G for Lv1');
const boostedCombat = new PetCombat(propScene, { skillsEnabled: false, petHpBonus: PET_HP_UPGRADE_STEP * 2 });
assert(boostedCombat._actors.find((a) => a.role.id === 'panda')?.maxHp === 170 + PET_HP_UPGRADE_STEP * 2, 'PetCombat applies shop petHpBonus to maxHp');

// #4: L3 Water Cannon SYNC! slash
pandaActor.retreatHeal = false;
pandaActor.hp = pandaActor.maxHp;
const syncTarget = new Zombie(propScene, { x: mockSprite.x - layoutPx(40), y: mockSprite.y, hp: 200, speed: 30, dps: 10, skin: 'office-worker-v2' });
p4Combat.triggerSyncSlash([syncTarget]);
assert(syncTarget.hp < 180, `L3 Water Cannon SYNC! slash hits target for crit damage (remaining hp=${syncTarget.hp})`);

// 9. WeaponHotbar & direct selectSubWeapon (keys 1-6)
const { DefenderGroup } = await import('../src/entities/Defender.js');
const mockDef = {
  _dualLoadout: true,
  _subWeapons: ['sling', 'lightning'],
  _subIndex: 0,
  subWeaponId: 'sling',
  floats: { setSubWeapon() {} },
  weapons: { selectOwned: () => false },
};
const selOk = DefenderGroup.prototype.selectSubWeapon.call(mockDef, 'lightning');
assert(selOk.ok && mockDef.subWeaponId === 'lightning', 'selectSubWeapon switches directly to owned weapon slot');
const selLocked = DefenderGroup.prototype.selectSubWeapon.call(mockDef, 'flame');
assert(!selLocked.ok && selLocked.reason === 'locked', 'selectSubWeapon rejects unowned locked weapon slot');

// 10. P0-P2 Arcade Systems: Achievements, S/A/B Stage Rank, and Arcade Stats Persistence
const { ACHIEVEMENTS, computeStageRank } = await import('../src/data/achievements.js');
assert(ACHIEVEMENTS.length === 8, `8 achievements defined (got ${ACHIEVEMENTS.length})`);
assert(computeStageRank({ wallRatio: 0.92, maxCombo: 12 }).rank === 'S', 'high wall + combo awards S rank');
assert(computeStageRank({ wallRatio: 0.65, maxCombo: 4 }).rank === 'A', 'mid wall awards A rank');
assert(computeStageRank({ wallRatio: 0.25, maxCombo: 2 }).rank === 'B', 'low wall awards B rank');

const achSave = new SaveManager();
achSave.bind('arcade-tester');
assert(achSave.unlockAchievement('pyro-king') === true, 'unlockAchievement succeeds first time');
assert(achSave.unlockAchievement('pyro-king') === false, 'unlockAchievement deduplicates');
achSave.recordArcadeStats({ endlessSec: 95, maxCombo: 24 });
assert(achSave.getArcadeStats().bestEndlessSec === 95 && achSave.getArcadeStats().bestCombo === 24, 'recordArcadeStats persists best endless time and combo');
achSave.resetRunProgress();
assert(achSave.getAchievements().includes('pyro-king') && achSave.getArcadeStats().bestEndlessSec === 95, 'resetRunProgress preserves permanent achievements and arcade records');

// 11. PixelLab 18 Imported Assets & Street Prop Mechanics (gas-pump mega blast + water-cooler splash)
const { PIXELLAB_ASSET_LIST } = await import('../src/assets/pixellabImported.js');
assert(PIXELLAB_ASSET_LIST.length === 18, `18 PixelLab imported assets registered (got ${PIXELLAB_ASSET_LIST.length})`);
for (const item of PIXELLAB_ASSET_LIST) {
  const fullPath = path.join(rootDir, item.path);
  assert(fs.existsSync(fullPath) && fs.statSync(fullPath).size > 200, `PixelLab PNG exists on disk: ${item.path}`);
}
const { BREAKABLE_PROP_TYPES } = await import('../src/entities/BreakableProp.js');
assert(BREAKABLE_PROP_TYPES['gas-pump']?.explosive === true && BREAKABLE_PROP_TYPES['gas-pump']?.blastBaseDamage >= 200, 'gas-pump is mega-explosive prop');
const dryZ = new Zombie(propScene, { x: 525, y: 465, hp: 100, speed: 30, dps: 5, skin: 'office-worker-v2' });
propScene.zombies = [dryZ];
const cooler = new BreakableProp(propScene, {
  typeId: 'water-cooler', x: 520, y: 465, stage: 1,
  onDestroyed: (p) => propScene.breakableProps._onPropBroken(p),
});
cooler.takeDamage(999);
assert(dryZ.isWet(), 'breaking water-cooler drenches nearby zombie for elemental combos');

// 12. Left-side static clutter cleared, monster prop-blocking/breaking, & distance-scaled parabolic blast
const { drawCampusFill } = await import('../src/assets/campusFill.js');
assert(drawCampusFill(propScene) === false, 'left-side static decorative clutter is disabled');

propScene.breakableProps.clearAll();
const blocker = new BreakableProp(propScene, {
  typeId: 'wood-crate', x: 520, y: 460, stage: 1,
  onDestroyed: (p) => propScene.breakableProps._onPropBroken(p),
});
propScene.breakableProps.props.push(blocker);
const blockedZ = new Zombie(propScene, { x: 470, y: 460, hp: 200, speed: 40, dps: 20, skin: 'office-worker-v2' });
for (let i = 0; i < 4; i++) blockedZ.update(0.3, 900, null);
assert(blockedZ.x < blocker.x, `monster is blocked by prop instead of walking past it (zx=${blockedZ.x}, px=${blocker.x})`);
assert(blocker.hp < blocker.maxHp || !blocker.alive, 'blocked monster attacks and damages the prop');
for (let i = 0; i < 6 && blocker.alive; i++) blockedZ.update(0.5, 900, null);
assert(!blocker.alive, 'monster successfully smashes through the blocking prop');

// Parabolic blast launch: closer zombie flies further & higher than farther zombie
propScene.breakableProps.clearAll();
const blastBarrel = new BreakableProp(propScene, {
  typeId: 'oil-barrel', x: 560, y: 460, stage: 1,
  onDestroyed: (p) => propScene.breakableProps._onPropBroken(p),
});
const nearZ = new Zombie(propScene, { x: 540, y: 460, hp: 500, speed: 30, dps: 5, skin: 'office-worker-v2' });
const farZ = new Zombie(propScene, { x: 455, y: 460, hp: 500, speed: 30, dps: 5, skin: 'office-worker-v2' });
propScene.breakableProps.props.push(blastBarrel);
propScene.zombies = [nearZ, farZ];
const nearStartX = nearZ.x;
const farStartX = farZ.x;
blastBarrel.takeDamage(999);
assert(!!nearZ._blastArc && !!farZ._blastArc, 'both surviving zombies enter parabolic blast flight');
assert(nearZ._blastArc.heightPx > farZ._blastArc.heightPx, 'closer zombie arcs higher than farther zombie');
nearZ.update(0.22, 900, null);
assert(nearZ.body.y < nearZ._blastArc.baseY - 10, `airborne zombie rises in parabolic arc (y=${nearZ.body.y}, base=${nearZ._blastArc.baseY})`);
for (let i = 0; i < 10; i++) {
  nearZ.update(0.1, 900, null);
  farZ.update(0.1, 900, null);
}
assert(!nearZ._blastArc && nearZ.body.y === 460, 'zombie lands cleanly back on its lane after parabolic arc');
assert((nearStartX - nearZ.x) > (farStartX - farZ.x), `closer zombie knocked further back (${Math.round(nearStartX - nearZ.x)}px vs ${Math.round(farStartX - farZ.x)}px)`);

// 13. Periodic 2s random prop spawn & rationalized pet damage intake
propScene.breakableProps.clearAll();
const beforeCount = propScene.breakableProps.livingProps().length;
propScene.breakableProps.update(1.0);
assert(propScene.breakableProps.livingProps().length === beforeCount, 'does not spawn prop before 2s interval');
propScene.breakableProps.update(1.05);
assert(propScene.breakableProps.livingProps().length === beforeCount + 1, 'spawns 1 random breakable prop at 2.0s');

const biterZ = new Zombie(propScene, { x: 480, y: 460, hp: 100, speed: 30, dps: 10, skin: 'office-worker-v2' });
biterZ.petBiteTarget = { x: 510, y: 460 };
const biteDmg = biterZ.petContactDamage(0.3);
assert(biteDmg >= 4 && biteDmg <= 22, `discrete pet bite damage is rationalized integer (got ${biteDmg})`);
pandaActor.phase = 'field';
pandaActor.retreatHeal = false;
pandaActor.invulnLeft = 0;
pandaActor.hp = pandaActor.maxHp;
p4Combat._damage(pandaActor, 200);
assert(pandaActor.hp >= pandaActor.maxHp - Math.round(pandaActor.maxHp * 0.35), `single-hit cap prevents 1-shotting pet (hp=${pandaActor.hp}/${pandaActor.maxHp})`);

// 14. 10-Stage Expansion, Hero ATK% Guns, Crit/Aspeed/HP Shop Items, Shop Pets & Tight Pet Alignment
const { STAGE_COUNT, PLAYABLE_STAGE_CAP } = await import('../src/data/stageRoster.js');
const { EARLY_STAGE_WAVES } = await import('../src/data/stageBalance.js');
assert(STAGE_COUNT === 10 && PLAYABLE_STAGE_CAP === 10, `10 playable stages configured (got ${STAGE_COUNT}/${PLAYABLE_STAGE_CAP})`);
for (let s = 6; s <= 10; s++) {
  assert(Array.isArray(EARLY_STAGE_WAVES[s]) && EARLY_STAGE_WAVES[s].length === 4, `Stage ${s} has 4 wave definitions`);
}
const {
  HERO_ATK_ID, HERO_CRIT_ID, HERO_ASPEED_ID, WALL_HP_ID,
  weaponDamageFromHero, heroCritBonus, heroAttackSpeedMult, shopBonusWallHp,
} = await import('../src/data/shopList.js');
const slingLv0 = weaponDamageFromHero('sling', {});
const slingLv2 = weaponDamageFromHero('sling', { [HERO_ATK_ID]: 2 });
assert(slingLv2 > slingLv0, `gun damage scales with Hero ATK % (${slingLv0} -> ${slingLv2})`);
assert(heroCritBonus({ [HERO_CRIT_ID]: 3 }) >= 0.24, 'shop crit upgrade grants +8% per level');
assert(heroAttackSpeedMult({ [HERO_ASPEED_ID]: 2 }) >= 1.3, 'shop attack speed upgrade speeds up fire & charge');
assert(shopBonusWallHp({ [WALL_HP_ID]: 2 }) === 600, 'shop wall HP item grants +300 HP per level');

const petBuyRes = tryShopAction({ gold: 500, ownedWeapons: ['water'], ownedPets: [], upgrades: {} }, 'buyPet', 'panda', (c) => ({ ok: true, gold: 500 - c }));
assert(petBuyRes.ok && petBuyRes.ownedPets.includes('panda'), 'pets can be purchased in Shop');
const petSave = new SaveManager();
petSave.bind('pet-buyer');
petSave.saveRunProgress({ stage: 2, gold: 100, ownedPets: ['panda', 'dragon'] });
assert(petSave.getOwnedPets().join(',') === 'panda,dragon', 'SaveManager persists ownedPets');

const offLaneStand = meleeStandPoint(500, 480, 460, 440, 20);
assert(!offLaneStand.hold && offLaneStand.y === 440, 'pet aligns tightly onto monster Y-lane before swinging');

// 15. Verify summonPetById deploys bought/unlocked pets onto the field
const deployMock = {
  player: { x: 880, y: 450 },
  petCombat: new PetCombat(propScene, { skillsEnabled: false }),
  summonPet(idx, zs) { return this.petCombat.summon(idx, this.player, zs); },
};
for (const pid of ['phoenix', 'panda', 'lion', 'dragon']) {
  const res = DefenderGroup.prototype.summonPetById.call(deployMock, pid, []);
  assert(res.ok && res.id === pid, `summonPetById deploys ${pid}`);
}
assert(deployMock.petCombat._actors.every((a) => a.phase === 'field'), 'all 4 bought/secret pets deploy into field phase');

// 16. Top 1-10 Upgrade Checks: BossHazardSystem BREAK!, Aegis Shield, Stage-Scaled Rank, resetAllProgress, Smart Sub-Aim
{
  const { BossHazardSystem } = await import('../src/systems/BossHazardSystem.js');
  const { WALL_REPAIR_ID: wrId, shopAegisShieldMax, shopWallDamageMult } = await import('../src/data/shopList.js');
  const { WeaponSystem: WS } = await import('../src/systems/WeaponSystem.js');
  const { ExpOrbManager: EOM } = await import('../src/systems/ExpOrbManager.js');
  const { PetEvolve: PE } = await import('../src/systems/PetEvolve.js');

  // Top 1: Paced 4-pet orb absorption does not instant-evolve Tier 2 on a single small mob kill
  const paceEvolve = new PE({ events: { emit() {} }, audio: {} });
  const paceScene = {
    defenders: { fieldPets: () => [{ id: 'phoenix' }, { id: 'panda' }, { id: 'lion' }, { id: 'dragon' }] },
    audio: {},
  };
  const paceOrbs = new EOM(paceScene, paceEvolve);
  paceOrbs._pickup({ node: null, amount: 40 }, { id: 'dragon' });
  assert(paceEvolve.getExp('dragon') < 40 && paceEvolve.getTier('dragon') === 1, `4-pet paced orb pickup keeps Tier 1 after 1 mob (exp=${paceEvolve.getExp('dragon')})`);
  assert(paceEvolve.getExp('phoenix') > 0 && paceEvolve.getExp('phoenix') < paceEvolve.getExp('dragon'), 'teammate pets receive scaled squad EXP share');

  // Top 2: BossHazardSystem channels red-line telegraph and shatters on charged L2/L3 Water Cannon hit (`BREAK!`)
  const bossMockScene = makeMockScene();
  bossMockScene.gold = 100;
  bossMockScene.registry = { set() {} };
  bossMockScene.comboHud = { addFever() {}, recordKills() {} };
  bossMockScene.defenders = { player: { x: 880, y: 460, active: true }, bullets: [] };
  bossMockScene.add.graphics = () => ({
    clear() {}, setDepth() {}, fillStyle() {}, fillRect() {}, lineStyle() {}, strokeRect() {},
    beginPath() {}, moveTo() {}, lineTo() {}, strokePath() {}, strokeCircle() {}, destroy() {},
  });
  const bossHaz = new BossHazardSystem(bossMockScene);
  const bossZ = new Zombie(bossMockScene, { x: 500, y: 460, hp: 3000, speed: 26, dps: 28, gold: 50, skin: 'lava-balon' });
  bossHaz.update(5000, [bossZ]);
  assert(!!bossHaz._cast && bossHaz._cast.boss === bossZ, 'BossHazardSystem starts cross-lane telegraph cast');
  const broke = bossHaz.onChargedWaterHit(bossZ, 3, { x: 500, y: 460 });
  assert(broke === true && bossHaz._cast === null && bossZ.isFrozen(), 'Charged L3 Water hit triggers BREAK! interrupt and stuns Boss');
  assert(bossMockScene.gold === 165, `Boss BREAK! awards +65G bonus gold (gold=${bossMockScene.gold})`);

  // Top 4: Differentiated Aegis Shield vs Wall Max HP
  assert(shopAegisShieldMax({ [wrId]: 2 }) === 520, 'Aegis Shield grants +260 regenerating shield per rank');
  assert(shopWallDamageMult({ [wrId]: 2 }) < 0.9, 'Aegis Shield reduces incoming wall damage');

  // Top 6: SaveManager.resetAllProgress wipes achievements & arcade stats (while resetRunProgress preserves them)
  achSave.resetAllProgress();
  assert(achSave.getAchievements().length === 0 && achSave.getArcadeStats().bestEndlessSec === 0, 'resetAllProgress clears achievements and endless/combo records');

  // Top 7: Smart cross-lane sub-weapon aim pitches toward off-lane wall threat
  const wsAim = new WS(propScene);
  const offLaneMob = new Zombie(propScene, { x: 700, y: 560, hp: 100, speed: 30, dps: 10, skin: 'office-worker-v2' });
  const aimedVel = wsAim._subWeaponSmartAim(880, 420, [offLaneMob], 400, 28);
  assert(aimedVel.vx < 0 && aimedVel.vy > 80, `sub-weapon smart aim tilts downward toward lower-lane threat (vy=${Math.round(aimedVel.vy)})`);

  // Top 8: Stage-scaled S-rank clear bonus
  assert(computeStageRank({ wallRatio: 0.95, maxCombo: 15, stage: 1 }).bonusGold === 80, 'Stage 1 S-rank bonus stays 80G');
  assert(computeStageRank({ wallRatio: 0.95, maxCombo: 15, stage: 10 }).bonusGold > 900, 'Stage 10 S-rank bonus scales >900G');
}

if (failed) {
  console.error(`${failed} Phase 1-5 check(s) failed`);
  process.exit(1);
}
console.log('ALL Phase 1-5 + Combat Polish checks passed!');
