import { INGREDIENTS, menuAt, flavorFace } from './flavors.js';
import { planLength, makeRecipe } from './recipe.js';
// WELL WELL WELL! POP — 1000-Level Seeded 3D Cube Architecture (20 Worlds, 10-Level Wave Rhythm,
// Cutout Shapes, 4-Face Prisms, Boss Cubes, Progressive Mechanics & 12 Glossy Fruits — ZERO FISH!)

export const COLS = 10;
export const ROWS = 7;
export const NUM_TYPES = 5;
export const FACES_PER_CUBE = 6;
export const MAX_LEVELS = 1000;

export const ALL_FRUITS = [
  { id: 'watermelon',  name: 'Arbūzs',    emoji: '🍉', hex: '#ff2e58', color: 0xff2e58, emissive: 0x5c0618, glow: '#ff8aa3', icon: './assets/fruits/fruit_watermelon.png' },
  { id: 'blueberry',   name: 'Mellenes',  emoji: '🫐', hex: '#1a8cff', color: 0x1a8cff, emissive: 0x05285c, glow: '#78d4ff', icon: './assets/fruits/fruit_blueberry.png' },
  { id: 'pineapple',   name: 'Ananāss',   emoji: '🍍', hex: '#ffbe14', color: 0xffbe14, emissive: 0x5c3400, glow: '#fff08a', icon: './assets/fruits/fruit_pineapple.png' },
  { id: 'strawberry',  name: 'Zemene',    emoji: '🍓', hex: '#ff1f3a', color: 0xff1f3a, emissive: 0x5c040e, glow: '#ff8a96', icon: './assets/fruits/fruit_strawberry.png' },
  { id: 'kiwi',        name: 'Kivi',      emoji: '🥝', hex: '#38e83c', color: 0x38e83c, emissive: 0x084a10, glow: '#a8ff8c', icon: './assets/fruits/fruit_kiwi.png' },
  { id: 'grapes',      name: 'Vīnogas',   emoji: '🍇', hex: '#b03eff', color: 0xb03eff, emissive: 0x32065c, glow: '#e0a6ff', icon: './assets/fruits/fruit_grapes.png' },
  { id: 'banana',      name: 'Banāns',    emoji: '🍌', hex: '#ffe12b', color: 0xffe12b, emissive: 0x5c4600, glow: '#fff69e', icon: './assets/fruits/fruit_banana.png' },
  { id: 'apple',       name: 'Ābols',     emoji: '🍎', hex: '#e82632', color: 0xe82632, emissive: 0x52080d, glow: '#ff858c', icon: './assets/fruits/fruit_apple.png' },
  { id: 'mango',       name: 'Mango',     emoji: '🥭', hex: '#ff8c24', color: 0xff8c24, emissive: 0x5c2600, glow: '#ffc785', icon: './assets/fruits/fruit_mango.png' },
  { id: 'lemon',       name: 'Citrons',   emoji: '🍋', hex: '#fff036', color: 0xfff036, emissive: 0x5c4c00, glow: '#ffffa6', icon: './assets/fruits/fruit_lemon.png' },
  { id: 'dragonfruit', name: 'Pūķauglis', emoji: '🐉', hex: '#ff2b9c', color: 0xff2b9c, emissive: 0x5c0635, glow: '#ff96d0', icon: './assets/fruits/fruit_dragonfruit.png' },
  { id: 'carrot',      name: 'Burkāns',   emoji: '🥕', hex: '#ff6e1a', color: 0xff6e1a, emissive: 0x5c1e00, glow: '#ffb380', icon: './assets/fruits/fruit_carrot.png' },
];

export const FRUIT_BY_ID = {...INGREDIENTS, ...Object.fromEntries(ALL_FRUITS.map(f => [f.id, f]))};

export const CANDY_TYPES = [
  FRUIT_BY_ID.blueberry,
  FRUIT_BY_ID.grapes,
  FRUIT_BY_ID.watermelon,
  FRUIT_BY_ID.banana,
  FRUIT_BY_ID.kiwi,
];

export function setActiveFruitPalette(ids) {
  for (let i = 0; i < NUM_TYPES; i++) {
    const f = FRUIT_BY_ID[ids[i]] || ALL_FRUITS[i];
    CANDY_TYPES[i] = f;
  }
}

export const CHARGE_MAX = 100;

// 8 strictly distinct 5-color palettes (NEVER same-color fruit clash like apple+strawberry or lemon+banana!)
const DISTINCT_PALETTES = [
  ['blueberry', 'grapes', 'banana', 'kiwi', 'watermelon'],
  ['apple', 'blueberry', 'lemon', 'kiwi', 'grapes'],
  ['watermelon', 'kiwi', 'dragonfruit', 'banana', 'blueberry'],
  ['lemon', 'strawberry', 'grapes', 'blueberry', 'kiwi'],
  ['mango', 'blueberry', 'strawberry', 'kiwi', 'grapes'],
  ['dragonfruit', 'pineapple', 'blueberry', 'kiwi', 'mango'],
  ['carrot', 'blueberry', 'grapes', 'kiwi', 'lemon'],
  ['pineapple', 'apple', 'blueberry', 'grapes', 'kiwi'],
];

// All recipes use the same seven rows. Negative space shapes the islands.
export const GRID_SHAPES = {
  classic: () => true,
  scoop: (r,c) => Math.min(c,9-c) >= [2,1,0,0,1,2,3][r],
  citrus: (r,c) => Math.min(c,9-c) >= [2,1,1,0,1,1,2][r],
  hive: (r,c) => (r>0&&r<6) || ![0,3,6,9].includes(c),
  orbit: (r,c) => !([1,5].includes(r) && [4,5].includes(c)) && (r>0&&r<6 || c>0&&c<9),
  bento: (r,c) => c<4 || c>5 || r===3,
  cauldron: (r,c) => Math.min(c,9-c) >= [0,1,0,0,0,1,2][r],
  canal: (r,c) => c!==4 && c!==5,
  speed: (r,c) => c>0 && c<COLS-1 || r===3,
  no_corners: (r,c) => Math.min(r,ROWS-1-r) + Math.min(c,COLS-1-c) >= 2,
  center_hole: (r,c) => r<2 || r>4 || c<4 || c>5,
  bridge: (r,c) => r !== 3 || (c>=3 && c<=6),
  falls: (r,c) => (r!==2 && r!==4) || (c!==2 && c!==7),
  heart: (r,c) => r===0 ? ![0,4,5,9].includes(c) : Math.min(c,9-c) >= r-2,
  steps: (r,c) => Math.abs(r - Math.floor(c/2) - 1) <= 3,
};
export function getShapeMask(shapeId) {
  const active = GRID_SHAPES[shapeId] || GRID_SHAPES.classic;
  return Array.from({length:ROWS}, (_,r)=>Array.from({length:COLS},(_,c)=>active(r,c)));
}

// 20 Distinct Worlds across 1000 Levels (rotates every 50 levels: 20 x 50 = 1000!)
export const CUBE_WORLDS = [
  { id: 'berry_night',   name: 'Ogu Nakts',          themeHex: '#8b5cf6', accentHex: '#a78bfa', sceneBg: '#271f47', fillColor: 0xc4b5fd, brassColor: 0xe6b553 },
  { id: 'tropic_bar',    name: 'Tropu Bārs',         themeHex: '#f97316', accentHex: '#fb923c', sceneBg: '#3a2216', fillColor: 0xfdba74, brassColor: 0xf0a848 },
  { id: 'ice_gelato',    name: 'Ledus Saldējums',    themeHex: '#38bdf8', accentHex: '#7dd3fc', sceneBg: '#132a40', fillColor: 0x7dd3fc, brassColor: 0x9cd8ff },
  { id: 'neon_citrus',   name: 'Neona Citrusi',      themeHex: '#facc15', accentHex: '#fde047', sceneBg: '#2b2614', fillColor: 0xfef08a, brassColor: 0xffd24c },
  { id: 'coffee_shift',  name: 'Kafijas Maiņa',      themeHex: '#d97706', accentHex: '#fbbf24', sceneBg: '#281d18', fillColor: 0xfde68a, brassColor: 0xd4a359 },
  { id: 'cosmic_melon',  name: 'Kosmosa Melones',    themeHex: '#10b981', accentHex: '#34d399', sceneBg: '#122c2a', fillColor: 0x6ee7b7, brassColor: 0x68d391 },
  { id: 'winter_punch',  name: 'Ziemas Punšs',       themeHex: '#ec4899', accentHex: '#f472b6', sceneBg: '#32182b', fillColor: 0xf9a8d4, brassColor: 0xf6ad55 },
  { id: 'sakura_tea',    name: 'Sakuras Tēja',       themeHex: '#fb7185', accentHex: '#fda4af', sceneBg: '#341c28', fillColor: 0xfecdd3, brassColor: 0xfbd38d },
  { id: 'gold_mango',    name: 'Zelta Mango',        themeHex: '#f59e0b', accentHex: '#fcd34d', sceneBg: '#302114', fillColor: 0xfde68a, brassColor: 0xffd84c },
  { id: 'moon_grapes',   name: 'Mēness Vīnogas',     themeHex: '#a855f7', accentHex: '#c084fc', sceneBg: '#24173b', fillColor: 0xd8b4fe, brassColor: 0xd6bcfa },
  { id: 'kiwi_jungle',   name: 'Kivi Džungļi',       themeHex: '#22c55e', accentHex: '#4ade80', sceneBg: '#142d1e', fillColor: 0x86efac, brassColor: 0xe6b553 },
  { id: 'berry_velvet',  name: 'Zemeņu Samts',       themeHex: '#e11d48', accentHex: '#fb7185', sceneBg: '#341521', fillColor: 0xfda4af, brassColor: 0xffcf5c },
  { id: 'emerald_lime',  name: 'Smaragda Laims',     themeHex: '#14b8a6', accentHex: '#2dd4bf', sceneBg: '#112b2c', fillColor: 0x5eead4, brassColor: 0xf0c05a },
  { id: 'peach_dawn',    name: 'Persiku Rītausma',   themeHex: '#fb923c', accentHex: '#fdba74', sceneBg: '#36211c', fillColor: 0xfed7aa, brassColor: 0xffbe55 },
  { id: 'ruby_garnet',   name: 'Rubīna Granāts',     themeHex: '#dc2626', accentHex: '#f87171', sceneBg: '#331618', fillColor: 0xfca5a5, brassColor: 0xfacc15 },
  { id: 'sapphire_blue', name: 'Safīra Mellenes',    themeHex: '#2563eb', accentHex: '#60a5fa', sceneBg: '#14203c', fillColor: 0x93c5fd, brassColor: 0x9cd8ff },
  { id: 'caramel_pear',  name: 'Karameļu Bumbieris', themeHex: '#ca8a04', accentHex: '#facc15', sceneBg: '#2c2313', fillColor: 0xfef08a, brassColor: 0xe6b553 },
  { id: 'coral_pine',    name: 'Koraļļu Ananass',    themeHex: '#f43f5e', accentHex: '#fb7185', sceneBg: '#341a24', fillColor: 0xfecdd3, brassColor: 0xffd24c },
  { id: 'amethyst_plum', name: 'Ametista Plūmes',    themeHex: '#9333ea', accentHex: '#c084fc', sceneBg: '#26143a', fillColor: 0xe9d5ff, brassColor: 0xfde047 },
  { id: 'diamond_mix',   name: 'Dimanta Kokteilis',  themeHex: '#eab308', accentHex: '#fef08a', sceneBg: '#231b35', fillColor: 0xfef08a, brassColor: 0xffe478 },
];

// Deterministic seeded PRNG (Mulberry32) so Level N (1..1000) is 100% identical for every player!
function makeSeededRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 10-Level Wave Rhythm definitions
const WAVE_META = {
  1:  { id: 'warmup', label: 'Iesildīšanās',     movesDelta: +2, targetDelta: -1, startSpecials: 0 },
  2:  { id: 'warmup', label: 'Plūstošs ritms',   movesDelta: +1, targetDelta:  0, startSpecials: 0 },
  3:  { id: 'warmup', label: 'Kombo vilnis',     movesDelta: +1, targetDelta:  0, startSpecials: 1 },
  4:  { id: 'trick',  label: 'Trika kubs',       movesDelta:  0, targetDelta:  0, startSpecials: 0 },
  5:  { id: 'rush',   label: 'Blender Rush ⚡',   movesDelta: -2, targetDelta: -1, startSpecials: 1 },
  6:  { id: 'prism',  label: '4-Skaldņu Prizma', movesDelta: +1, targetDelta: -1, startSpecials: 0 },
  7:  { id: 'shapes', label: 'Formu Kubs',       movesDelta:  0, targetDelta:  0, startSpecials: 0 },
  8:  { id: 'chill',  label: 'Chill Dopamīns ✨', movesDelta: +3, targetDelta: -1, startSpecials: 2 },
  9:  { id: 'hard',   label: 'Taktiskais Kubs',  movesDelta: -1, targetDelta: +2, startSpecials: 0 },
  10: { id: 'boss',   label: 'BOSS KUBS 👑',     movesDelta:  0, targetDelta: +2, startSpecials: 1 },
};

const FACE_STYLE_SLOTS = [
  { shortName: 'Ogas',    themeHex: '#8c4cff', panelHex: '#633898', tileTint: 'rgba(138, 76, 226, 0.56)', frameHex: '#e6b85c', fillColor: 0xd8b4ff },
  { shortName: 'Āboli',   themeHex: '#ef3252', panelHex: '#8f2c3f', tileTint: 'rgba(226, 72, 96, 0.44)',  frameHex: '#ffd178', fillColor: 0xffb894 },
  { shortName: 'Arbūzi',  themeHex: '#28c76f', panelHex: '#70492b', tileTint: 'rgba(156, 102, 56, 0.48)', frameHex: '#ffd86b', fillColor: 0x88e4ff },
  { shortName: 'Citroni', themeHex: '#f5c71a', panelHex: '#3c6e78', tileTint: 'rgba(92, 178, 198, 0.44)', frameHex: '#ffe985', fillColor: 0xa4f4ff },
  { shortName: 'Citruss', themeHex: '#ff8024', panelHex: '#8a461e', tileTint: 'rgba(232, 134, 48, 0.46)', frameHex: '#ffca7a', fillColor: 0xffcf7a },
  { shortName: 'Boss',    themeHex: '#ffbe24', panelHex: '#5e1e48', tileTint: 'rgba(176, 62, 134, 0.46)', frameHex: '#ffe478', fillColor: 0xffe070 },
];

// Determine unlocked mechanics pool based on levelId (1..1000) per the progressive 1000-level roadmap!
function getUnlockedMechanics(lv) {
  const pool = ['classic', 'melon_splash'];
  if (lv >= 21) pool.push('ice');
  if (lv >= 41) pool.push('crates');
  if (lv >= 61) pool.push('dropdown');
  if (lv >= 81) pool.push('syrup');
  if (lv >= 101) pool.push('gravity');
  if (lv >= 131) pool.push('locks');
  if (lv >= 161) pool.push('portals');
  return pool;
}

// Primary signature mechanic introduced in the current level band
function getBandMechanic(lv) {
  if (lv <= 20) return 'classic';
  if (lv <= 40) return 'ice';
  if (lv <= 60) return 'crates';
  if (lv <= 80) return 'dropdown';
  if (lv <= 100) return 'syrup';
  if (lv <= 130) return 'gravity';
  if (lv <= 160) return 'locks';
  if (lv <= 200) return 'portals';
  return 'multi';
}

export function getCubeLevelConfig(cubeLevel) {
  const lv = Math.max(1, Math.min(MAX_LEVELS, Math.floor(Number(cubeLevel) || 1)));
  const rng = makeSeededRng((lv * 2654435761) ^ 0x9e3779b9);

  const worldIdx = Math.floor((lv - 1) / 50) % CUBE_WORLDS.length;
  const world = CUBE_WORLDS[worldIdx];
  const wavePos = ((lv - 1) % 10) + 1;
  const wave = WAVE_META[wavePos];
  const menu = menuAt(lv);
  const faceCount = lv===42 || lv===68 ? 4 : planLength(lv, wave.id);
  const tierRamp = Math.min(8, Math.floor((lv - 1) / 115)); // gentle sustainable ramp across 1000 levels
  const unlocked = getUnlockedMechanics(lv);
  const bandMech = getBandMechanic(lv);
  const carryoverSpecials = lv >= 200 || wave.id === 'boss';

  const cutoutPool = ['no_corners', 'center_hole', 'bridge', 'speed', 'heart', 'steps'];
  const gravPool = ['up', 'left', 'right'];

  const faces = [];
  for (let i = 0; i < faceCount; i++) {
    const isLastFace = i === faceCount - 1;
    const slot = isLastFace && faceCount === 6 ? FACE_STYLE_SLOTS[5] : FACE_STYLE_SLOTS[i % FACE_STYLE_SLOTS.length];

    // Pick curated 5-color palette deterministically (Level 1 preserves the iconic familiar start!)
    const palIdx = lv === 1
      ? i % DISTINCT_PALETTES.length
      : (worldIdx + lv + i + Math.floor(rng() * 3)) % DISTINCT_PALETTES.length;
    const fruits = DISTINCT_PALETTES[palIdx];
    const targetFruit = lv === 1
      ? fruits[0]
      : fruits[Math.floor(rng() * fruits.length)];
    const tf = FRUIT_BY_ID[targetFruit] || FRUIT_BY_ID.blueberry;

    // Decide Grid Shape for this face
    let shapeId = 'classic';
    if (lv===3 && i===1) shapeId='heart';
    else if (lv===4 && i===1) shapeId='no_corners';
    else if (wave.id === 'shapes') {
      shapeId = cutoutPool[(Math.floor(lv/10) + i) % cutoutPool.length];
    } else if (wave.id === 'prism' && i === 0) {
      shapeId = 'speed';
    } else if (wave.id === 'boss' && i === 3) {
      shapeId = 'no_corners';
    } else if (lv >= 12 && i === 2 && rng() < 0.35) {
      shapeId = cutoutPool[Math.floor(rng() * cutoutPool.length)];
    }

    // Decide Mechanic(s) for this face
    let mechanic = 'classic';
    let iceCount = 0;
    let iceLayers = 1;
    let crateCount = 0;
    let dropCount = 0;
    let syrupCount = 0;
    let lockCount = 0;
    let gravityDir = 'down';
    let portalMode = false;

    if (lv >= 4) {
      // Pick mechanic based on level band + wave type
      const pickMech = (allowMulti) => {
        if (wave.id === 'chill') return 'melon_splash';
        if (bandMech !== 'classic' && bandMech !== 'multi' && (wave.id === 'trick' || i >= 2)) {
          return bandMech;
        }
        if (allowMulti && unlocked.length > 2) {
          return unlocked[2 + Math.floor(rng() * (unlocked.length - 2))];
        }
        return unlocked[Math.floor(rng() * unlocked.length)];
      };

      const m1 = isLastFace && wave.id === 'boss' ? 'boss' : pickMech(i >= 1);
      mechanic = m1;

      const applyMech = (m, weight = 1) => {
        if (m === 'ice') {
          iceCount = Math.max(iceCount, Math.min(8, Math.round((3 + tierRamp * 0.6) * weight)));
          iceLayers = lv >= 30 && (isLastFace || rng() < 0.45) ? 2 : 1;
        } else if (m === 'crates') {
          crateCount = Math.max(crateCount, Math.min(6, Math.round((2 + tierRamp * 0.45) * weight)));
        } else if (m === 'dropdown') {
          dropCount = Math.max(dropCount, Math.min(3, 1 + (isLastFace || lv >= 72 ? 1 : 0)));
        } else if (m === 'syrup') {
          syrupCount = Math.max(syrupCount, Math.min(4, Math.round((2 + (lv >= 92 ? 1 : 0)) * weight)));
        } else if (m === 'gravity') {
          gravityDir = gravPool[(lv + i) % gravPool.length];
        } else if (m === 'locks') {
          lockCount = Math.max(lockCount, Math.min(5, Math.round((2 + tierRamp * 0.4) * weight)));
        } else if (m === 'portals') {
          portalMode = true;
        } else if (m === 'boss') {
          iceCount = Math.max(iceCount, Math.min(6, 3 + Math.floor(tierRamp * 0.5)));
          if (lv >= 41) crateCount = Math.max(crateCount, 2);
          if (lv >= 131) lockCount = Math.max(lockCount, 2);
        }
      };

      applyMech(m1, 1.0);
      // Level 200+ & Boss Finale: mix 2 mechanics cleanly!
      if ((lv >= 200 || (wave.id === 'hard' && lv >= 45)) && i >= 2 && unlocked.length > 3) {
        const m2 = unlocked[2 + Math.floor(rng() * (unlocked.length - 2))];
        if (m2 !== m1) applyMech(m2, 0.65);
      }
      if (lv >= 6 && lv <= 20 && isLastFace && lv % 2 === 0) iceCount = 2;
    }
    // A star needs a continuous lane to its exit. Don't strand it behind a cutout.
    if (portalMode && !dropCount) shapeId = "falls";
    if (dropCount) {
      shapeId = 'classic';
      dropCount = lv < 350 ? 1 : Math.min(dropCount, 2);
      crateCount = lockCount = 0;
    }
    if (shapeId !== 'classic') {
      crateCount = Math.min(2, crateCount);
      lockCount = Math.min(1, lockCount);
    }
    if (dropCount) portalMode = false;
    if (lockCount && crateCount) crateCount = Math.min(2, crateCount);
    // Alternate buoyant and falling faces. Stars retain their fixed exit.
    if (i > 0 && i % 2 && !dropCount && gravityDir === 'down' && !portalMode) gravityDir = 'up';
    if (lv === 2 && i === 1) iceCount = 3;
    if (wave.id === 'prism' && !dropCount) {
      shapeId = ['classic','bridge','no_corners','falls'][i];
      gravityDir = ['down','right','up','left'][i];
      portalMode = i === 3;
    }
    const boss = isLastFace && wave.id === 'boss';
    let { goals, moves, targetCount } = makeRecipe(lv, i, wave, targetFruit, fruits, shapeId === 'speed', dropCount, boss);

    // Each rescue is a separate puzzle. Keep the centre clear for the raft.
    const rescue = (!menu || lv>8&&lv!==42&&lv!==68) && i===1 && (lv===1 || lv%4===0 || lv%10===5) && wave.id!=='prism';
    const bottles = rescue ? Math.min(6,3+Math.floor(lv/270)) : 0;
    if(rescue){
      mechanic='rescue';
      shapeId='canal';
      goals=[];
      targetCount=bottles;
      moves=lv===1 ? 14 : 16+Math.floor(lv/250);
      gravityDir=lv>=100 && lv%3===0 ? 'up' : 'down';
      dropCount=crateCount=syrupCount=lockCount=0;
      iceCount=lv>=120 ? Math.min(6,tierRamp) : 0;
      portalMode=false;
    }

    const mechTag = rescue ? '⚑' : dropCount > 0 ? '⭐'
      : crateCount > 0 ? '📦'
      : syrupCount > 0 ? '🍯'
      : lockCount > 0 ? '⛓️'
      : gravityDir !== 'down' ? (gravityDir === 'up' ? '↑' : gravityDir === 'left' ? '←' : '→')
      : portalMode ? '🌀'
      : iceCount > 0 ? '❄️'
      : shapeId === 'speed' ? '⚡'
      : shapeId !== 'classic' ? '◇'
      : wave.id === 'rush' ? '⚡'
      : '';

    faces.push({
      index: i, level: lv,
      bottles, startPrism: lv === 2 && i === 0,
      shortName: rescue ? 'Pacel Muri' : boss ? 'Boss' : tf.name,
      title: rescue ? 'Pacel Muri līdz karogam!' : `${i + 1}. skaldne · ${tf.name}${mechTag ? ` (${mechTag})` : ''}`,
      mechTag,
      lore: isLastFace
        ? 'Pēdējā kuba puse! Izpildi un sablenderē kokteili!'
        : `${world.name} — savāc ${tf.name.toLowerCase()}!`,
      themeHex: slot.themeHex,
      panelHex: slot.panelHex,
      tileTint: slot.tileTint,
      frameHex: slot.frameHex,
      bgTint: '#ffffff',
      sceneBg: world.sceneBg,
      fillColor: slot.fillColor,
      targetFruit, goals, boss, starDistance: lv < 150 ? 2 : lv < 500 ? 3 : 4,
      targetCount,
      moves,
      shapeId,
      iceCount,
      iceLayers,
      crateCount,
      dropCount,
      syrupCount,
      lockCount,
      gravityDir,
      portalMode,
      startSpecials: wave.startSpecials,
      mechanic,
      fruits,
    });
    flavorFace(faces[i],menu);
  }

  return {
    level: lv,
    maxLevels: MAX_LEVELS,
    title: `Kubs #${lv} · ${world.name}`,
    wave,
    world,
    worldIndex: worldIdx,
    menu, faceCount,
    carryoverSpecials,
    faces,
  };
}

export function getLevelConfig(levelNum) {
  const cube = getCubeLevelConfig(levelNum);
  const f = cube.faces[0];
  return {
    level: cube.level,
    title: cube.title,
    lore: f.lore,
    moves: f.moves,
    bowlTarget: 60,
    iceCount: f.iceCount,
    bonusFruit: f.targetFruit,
    fruits: f.fruits,
  };
}

export const DEADPAN_QUOTES = {
  wellPush: [
    'Tieši blenderī. Cik ērti.',
    'Mana krātuve, mans kokteilis.',
    'Nogrūdu. Un ko tu padarīsi?',
  ],
  petCat: [
    'Neaiztiec manu kažoku.',
    'Spēlē, nevis glāsti!',
    'Vēl viens pieskāriens un nometīšu ananāsu.',
    'Es te esmu boss, nevis mīļkaķītis.',
  ],
  judgeCombo: [
    'Nu tā... nav slikti.',
    'Paskatīsimies, vai tas pietiks.',
    'Kubs vēl tikai iesilst.',
    'Skaisti sprāgst. Turpini.',
  ],
  iceBreak: [
    'Ledus salauzts! Vairāk sulas!',
    'Auksts smūtijs — kā man patīk.',
  ],
  faceClear: [
    'Viena puse gatava! Griežam kubu!',
    'Nav slikti... paskatīsimies nākamo pusi.',
    'Kubs griežas! Vēl pāris skaldnes līdz kokteilim.',
  ],
};

export function pickRandom(arr) {
  return arr[(Math.random() * arr.length) | 0];
}
