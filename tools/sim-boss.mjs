#!/usr/bin/env node
/* BOSS ENGINE 3.0 — Deterministic Headless Balance Laboratory
 * Usage: node tools/sim-boss.mjs --boss espresso --runs 10000 --seed 42
 *        node tools/sim-boss.mjs --all --runs 10000 --seed 42
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import path from 'node:path';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const BossEngine = require(path.join(ROOT, 'kalendars/js/page/boss-engine.js'));
const levelsData = JSON.parse(readFileSync(path.join(ROOT, 'kalendars/assets/bubble/levels.json'), 'utf8'));

const { createRng, BOSS_STATES, BossBrain, SquadDirector, BOSS_DEFS } = BossEngine;

/* ── Exact 20-Column Hex Grid Physics (mirrors mk-bubble.js) ── */
const COLS = 20;
const W = 400;
const H = 274;
const PAD_X = 4;
const PAD_TOP = 28; // Boss HP bar clearance
const R = (W - PAD_X * 2) / (2 * COLS);
const ROW_H = R * Math.sqrt(3);
const MAX_ROWS = 30;
const CANNON_X = W / 2;
const CANNON_Y = H - 30;
const DANGER_Y = CANNON_Y - Math.max(14 * 2.2, R * 3.0);
const DANGER_ROW = Math.floor((DANGER_Y - PAD_TOP - R) / ROW_H);
const HIT_RAD = 1.62;
const COLORS = ['red', 'green', 'blue', 'yellow', 'pink', 'purple'];
const MIN_ANG = -78 * Math.PI / 180;
const MAX_ANG = 78 * Math.PI / 180;

function rowCols(r, rowShift) { return ((r + rowShift) & 1) ? COLS - 1 : COLS; }
function cellX(r, c, rowShift) { return PAD_X + R + c * (2 * R) + (((r + rowShift) & 1) ? R : 0); }
function cellY(r, scrollY) { return PAD_TOP + R + r * ROW_H - (scrollY || 0); }
function updateScroll(sim, init) {
  let maxR = 0;
  for (let r = 0; r < MAX_ROWS; r++) {
    for (let c = 0; c < rowCols(r, sim.rowShift); c++) if (sim.grid[r][c] && r > maxR) maxR = r;
  }
  const safeBottomY = PAD_TOP + R + ROW_H * 7;
  const lowestY = PAD_TOP + R + maxR * ROW_H;
  const want = Math.max(0, lowestY - safeBottomY);
  if (init) { sim.maxScrollY = want; sim.scrollY = want; }
  else { sim.scrollY = Math.min(sim.maxScrollY || 0, want); sim.maxScrollY = sim.scrollY; }
}

function hexNeighbors(r, c, rowShift) {
  const odd = ((r + rowShift) & 1) === 1;
  const dirs = odd
    ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
    : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
  const out = [];
  for (let i = 0; i < dirs.length; i++) {
    const nr = r + dirs[i][0], nc = c + dirs[i][1];
    if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < rowCols(nr, rowShift)) out.push([nr, nc]);
  }
  return out;
}

/* ── Headless Board State ── */
function createBoardFromLevel(lvDef, bossDef) {
  const grid = [];
  for (let r = 0; r < MAX_ROWS; r++) grid.push(new Array(rowCols(r, 0)).fill(null));
  const rows = lvDef.rows || [];
  let pets = 0;
  for (let r = 0; r < rows.length && r < MAX_ROWS; r++) {
    const str = rows[r];
    const cols = rowCols(r, 0);
    for (let c = 0; c < cols && c < str.length; c++) {
      const ch = str[c];
      if (ch === '.' || ch === ' ') continue;
      if (ch >= '0' && ch <= '5') grid[r][c] = { kind: 'color', color: COLORS[+ch] };
      else if (ch === 'I') grid[r][c] = { kind: 'ice', hp: 2 };
      else if (ch === 'P') { grid[r][c] = { kind: 'pet', pet: ['pet-orange', 'pet-pink', 'pet-green'][pets++ % 3] }; }
      else if (ch === 'S') grid[r][c] = { kind: 'special', sp: 'stripe' };
      else if (ch === 'M') grid[r][c] = { kind: 'special', sp: 'mint' };
      else if (ch === 'B') grid[r][c] = { kind: 'special', sp: 'bomb' };
      else if (ch === 'W') grid[r][c] = { kind: 'special', sp: 'star' };
      else if (ch === 'C') grid[r][c] = { kind: 'special', sp: 'caramel' };
    }
  }
  // Place 1 rocket & 1 timer deterministically like live game
  let colorSlots = [];
  for (let r = 2; r < Math.min(10, rows.length); r++) {
    for (let c = 2; c < rowCols(r, 0) - 2; c++) {
      if (grid[r][c] && grid[r][c].kind === 'color') colorSlots.push([r, c]);
    }
  }
  if (colorSlots.length >= 4) {
    const rk = colorSlots[Math.floor(colorSlots.length * 0.45)];
    grid[rk[0]][rk[1]] = { kind: 'special', sp: 'rocket' };
    const tm = colorSlots[Math.floor(colorSlots.length * 0.25)];
    grid[tm[0]][tm[1]] = { kind: 'special', sp: 'timer' };
  }
  const shotsInit = bossDef.shotsTarget || Math.max(20, (lvDef.shots || 18) + 4);
  const simObj = {
    grid,
    rowShift: 0,
    scrollY: 0,
    maxScrollY: 0,
    snapCache: null,
    colors: lvDef.colors || 5,
    shotsLeft: shotsInit,
    maxShots: shotsInit,
    inv: { bomb: 1, flame: 1, aim: 2 },
    activeWild: false,
    superAimTurns: 0,
    chillAimTurns: 0,
    streak: 0,
    freeFlame: false
  };
  updateScroll(simObj, true);
  return simObj;
}

function getExposedColors(sim) {
  const pool = [];
  for (let c = 0; c < COLS; c++) {
    for (let r = MAX_ROWS - 1; r >= 0; r--) {
      if (c >= rowCols(r, sim.rowShift)) continue;
      const cell = sim.grid[r][c];
      if (!cell) continue;
      if (cell.kind === 'color' && pool.indexOf(cell.color) < 0) pool.push(cell.color);
      break;
    }
  }
  if (pool.length) return pool;
  for (let r = 0; r < MAX_ROWS; r++) {
    for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
      const cell = sim.grid[r][c];
      if (cell && cell.kind === 'color' && pool.indexOf(cell.color) < 0) pool.push(cell.color);
    }
  }
  return pool.length ? pool : COLORS.slice(0, sim.colors);
}

function pickQueueColor(sim, queueRng, avoid) {
  let pool = getExposedColors(sim);
  if (avoid && pool.length > 1) pool = pool.filter(c => c !== avoid);
  return pool[Math.floor(queueRng() * pool.length)];
}

function buildSnapshot(sim) {
  const colorCells = [];
  const exposedColorCells = [];
  let lowestRow = 0;
  let activePods = 0, activeAnchors = 0, activeEmbers = 0, activePrisms = 0, activeCrates = 0;

  for (let r = 0; r < MAX_ROWS; r++) {
    const cols = rowCols(r, sim.rowShift);
    for (let c = 0; c < cols; c++) {
      const cell = sim.grid[r][c];
      if (!cell) continue;
      if (r > lowestRow) lowestRow = r;
      if (cell.pod) activePods++;
      if (cell.anchor) activeAnchors++;
      if (cell.ember) activeEmbers++;
      if (cell.kind === 'prism') activePrisms++;
      if (cell.crate) activeCrates++;
      if (cell.kind === 'color') {
        const hasHazard = !!(cell.pod || cell.anchor || cell.ember || cell.jelly || cell.chain || cell.choco || cell.crate);
        const entry = { r, c, color: cell.color, hasHazard };
        colorCells.push(entry);
        // Check if reachable (has an empty neighbor below or beside)
        const nbs = hexNeighbors(r, c, sim.rowShift);
        let open = false;
        for (let i = 0; i < nbs.length; i++) {
          if (nbs[i][0] >= r && !sim.grid[nbs[i][0]][nbs[i][1]]) { open = true; break; }
        }
        if (open) exposedColorCells.push(entry);
      }
    }
  }

  const effDangerRow = Math.floor((DANGER_Y + sim.scrollY - PAD_TOP - R) / ROW_H);
  return {
    cols: COLS,
    lowestRow,
    dangerRow: effDangerRow,
    shotsLeft: sim.shotsLeft,
    maxShots: sim.maxShots,
    colorCells,
    exposedColorCells,
    activePods,
    activeAnchors,
    activeEmbers,
    activePrisms,
    activeCrates
  };
}

function findSnapSlots(sim) {
  if (sim.snapCache) return sim.snapCache;
  const slots = [];
  for (let r = 0; r < MAX_ROWS; r++) {
    const cols = rowCols(r, sim.rowShift);
    for (let c = 0; c < cols; c++) {
      if (sim.grid[r][c]) continue;
      if (r === 0) { slots.push([r, c]); continue; }
      const nbs = hexNeighbors(r, c, sim.rowShift);
      for (let i = 0; i < nbs.length; i++) {
        if (sim.grid[nbs[i][0]][nbs[i][1]]) { slots.push([r, c]); break; }
      }
    }
  }
  sim.snapCache = slots;
  return slots;
}

function castRay(sim, angle, allowBank = true) {
  let ux = Math.sin(angle), uy = -Math.cos(angle);
  let x = CANNON_X + ux * 24, y = CANNON_Y + uy * 24;
  const radius = R * HIT_RAD;
  const ceiling = cellY(0, sim.scrollY);
  let bounces = 0;
  let prismHit = false;

  for (let step = 0; step < 4; step++) {
    const wall = ux === 0 ? Infinity : ((ux < 0 ? PAD_X + R : W - PAD_X - R) - x) / ux;
    let dist = (ceiling - y) / uy;
    let hitPrism = null;
    for (let r = 0; r < MAX_ROWS; r++) {
      const dy = cellY(r, sim.scrollY) - y;
      if (dy > radius || dy < uy * Math.min(dist, wall) - radius) continue;
      const cols = rowCols(r, sim.rowShift);
      for (let c = 0; c < cols; c++) {
        const cell = sim.grid[r][c];
        if (!cell) continue;
        const dx = cellX(r, c, sim.rowShift) - x;
        const along = ux * dx + uy * dy;
        const cross = ux * dy - uy * dx;
        if (along < 0 || Math.abs(cross) > radius) continue;
        const d = Math.max(0, along - Math.sqrt(radius * radius - cross * cross));
        if (d < dist) {
          dist = d;
          hitPrism = cell.kind === 'prism' ? [r, c] : null;
        }
      }
    }
    const len = Math.min(dist, wall);
    x += ux * len; y += uy * len;
    if (hitPrism && !prismHit) {
      // Prism Bank-Shot! Bounce off crystal prism and supercharge into Piercing Frost Lance!
      prismHit = true;
      ux = -ux;
      bounces++;
      continue;
    }
    if (dist <= wall) break;
    if (!allowBank && bounces >= 0) return null;
    ux = -ux;
    bounces++;
  }

  // Snap to closest valid frontier slot
  const slots = findSnapSlots(sim);
  let best = null, bestD = Infinity;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const dx = cellX(s[0], s[1], sim.rowShift) - x;
    const dy = cellY(s[0], sim.scrollY) - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best ? { slot: best, bounces, prismHit } : null;
}

function findMatchGroup(sim, r, c, matchCol) {
  const matched = [[r, c]];
  const seen = { [r + ',' + c]: 1 };
  let qi = 0;
  while (qi < matched.length) {
    const cur = matched[qi++];
    const nbs = hexNeighbors(cur[0], cur[1], sim.rowShift);
    for (let i = 0; i < nbs.length; i++) {
      const [nr, nc] = nbs[i];
      const k = nr + ',' + nc;
      if (seen[k]) continue;
      const cell = sim.grid[nr][nc];
      if (!cell) continue;
      if ((cell.kind === 'color' && !cell.chain && !cell.choco && cell.color === matchCol) ||
          (cell.kind === 'special' && cell.sp === 'star')) {
        seen[k] = 1;
        matched.push([nr, nc]);
      }
    }
  }
  return { cells: matched, seen };
}

function countFloating(sim, extraRemovedKeys) {
  const attached = {};
  const q = [];
  for (let c = 0; c < rowCols(0, sim.rowShift); c++) {
    if (sim.grid[0][c] && !extraRemovedKeys['0,' + c]) { attached['0,' + c] = 1; q.push([0, c]); }
  }
  // Sticky jelly & jelly anchors hold clusters until severed!
  for (let r = 1; r < MAX_ROWS; r++) {
    for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
      const cl = sim.grid[r][c];
      const k = r + ',' + c;
      if (cl && !extraRemovedKeys[k] && (cl.jelly || cl.anchor) && !attached[k]) {
        attached[k] = 1; q.push([r, c]);
      }
    }
  }
  let qi = 0;
  while (qi < q.length) {
    const cur = q[qi++];
    const nbs = hexNeighbors(cur[0], cur[1], sim.rowShift);
    for (let i = 0; i < nbs.length; i++) {
      const k = nbs[i][0] + ',' + nbs[i][1];
      if (!attached[k] && sim.grid[nbs[i][0]][nbs[i][1]] && !extraRemovedKeys[k]) {
        attached[k] = 1; q.push(nbs[i]);
      }
    }
  }
  let drops = 0;
  for (let r = 1; r < MAX_ROWS; r++) {
    for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
      const k = r + ',' + c;
      if (sim.grid[r][c] && !extraRemovedKeys[k] && !attached[k]) drops++;
    }
  }
  return drops;
}

/* ── Apply Boss Attack Mutations to Headless Board ── */
function applyBossMutation(sim, mutation, bossRng) {
  if (!mutation) return;
  const pal = getExposedColors(sim);
  function tossFair(count, preferFlanks) {
    const slots = findSnapSlots(sim).filter(s => cellY(s[0], sim.scrollY) < DANGER_Y - ROW_H * 3);
    if (!slots.length) return;
    if (preferFlanks) slots.sort((a, b) => Math.min(a[1], COLS - a[1]) - Math.min(b[1], COLS - b[1]));
    for (let i = 0; i < count && slots.length; i++) {
      const idx = preferFlanks ? Math.min(slots.length - 1, Math.floor(bossRng() * Math.min(6, slots.length))) : Math.floor(bossRng() * slots.length);
      const sl = slots.splice(idx, 1)[0];
      if (!sim.grid[sl[0]][sl[1]]) {
        sim.grid[sl[0]][sl[1]] = { kind: 'color', color: pal[Math.floor(bossRng() * pal.length)] };
      }
    }
  }

  switch (mutation.action) {
    case 'SPAWN_POD':
      (mutation.targets || []).forEach(t => {
        const cl = sim.grid[t.r] && sim.grid[t.r][t.c];
        if (cl && cl.kind === 'color') { cl.pod = mutation.fuseTurns || 2; cl.podDmg = mutation.reflectDamage || 1500; }
      });
      break;
    case 'SPAWN_POD_AND_ROCK':
      (mutation.podTargets || []).forEach(t => {
        const cl = sim.grid[t.r] && sim.grid[t.r][t.c];
        if (cl && cl.kind === 'color') { cl.pod = mutation.fuseTurns || 2; cl.podDmg = mutation.reflectDamage || 1500; }
      });
      (mutation.rockTargets || []).forEach(t => {
        if (sim.grid[t.r]) sim.grid[t.r][t.c] = { kind: 'rock' };
      });
      break;
    case 'ROCK_AND_TOSS':
      (mutation.rockTargets || []).forEach(t => {
        if (sim.grid[t.r]) sim.grid[t.r][t.c] = { kind: 'rock' };
      });
      tossFair(mutation.tossCount || 2, false);
      break;
    case 'TOSS_FAIR_BUBBLES':
      tossFair(mutation.tossCount || 2, !!mutation.preferFlanks);
      break;
    case 'SPAWN_JELLY_WEB':
      (mutation.anchorTargets || []).forEach(t => {
        const cl = sim.grid[t.r] && sim.grid[t.r][t.c];
        if (cl && cl.kind === 'color') { cl.anchor = true; cl.anchorDmg = mutation.reflectDamage || 1800; }
      });
      (mutation.jellyTargets || []).forEach(t => {
        const cl = sim.grid[t.r] && sim.grid[t.r][t.c];
        if (cl && cl.kind === 'color') cl.jelly = true;
      });
      break;
    case 'SPAWN_EMBERS':
      (mutation.targets || []).forEach(t => {
        const cl = sim.grid[t.r] && sim.grid[t.r][t.c];
        if (cl && cl.kind === 'color') { cl.ember = mutation.fuseTurns || 2; cl.emberFresh = true; cl.emberDmg = mutation.reflectDamage || 1600; }
      });
      if (mutation.tossCount) tossFair(mutation.tossCount, false);
      break;
    case 'SPAWN_PRISMS':
      (mutation.targets || []).forEach(t => {
        if (sim.grid[t.r]) sim.grid[t.r][t.c] = { kind: 'prism', hp: 2 };
      });
      if (mutation.chillTurns) sim.chillAimTurns = mutation.chillTurns;
      if (mutation.tossCount) tossFair(mutation.tossCount, false);
      break;
    case 'SPAWN_CHAINS':
      (mutation.targets || []).forEach(t => {
        const cl = sim.grid[t.r] && sim.grid[t.r][t.c];
        if (cl && cl.kind === 'color') cl.chain = 1;
      });
      if (mutation.tossCount) tossFair(mutation.tossCount, false);
      break;
    case 'SPAWN_BANANA_CRATES':
      (mutation.crateTargets || []).forEach(t => {
        const cl = sim.grid[t.r] && sim.grid[t.r][t.c];
        if (cl && cl.kind === 'color') { cl.crate = mutation.fuseTurns || 2; cl.crateDmg = mutation.reflectDamage || 2000; }
      });
      (mutation.chocoTargets || []).forEach(t => {
        const cl = sim.grid[t.r] && sim.grid[t.r][t.c];
        if (cl && cl.kind === 'color') cl.choco = 2;
      });
      if (mutation.tossCount) tossFair(mutation.tossCount, false);
      break;
  }
}

/* ── Tick Active Board Hazards (Pods, Embers, Crates) ── */
function tickBoardHazards(sim, bossRng) {
  let ceilingPushes = 0;
  let extraChoco = 0;
  for (let r = 0; r < MAX_ROWS; r++) {
    for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
      const cl = sim.grid[r][c];
      if (!cl) continue;
      if (cl.pod) {
        cl.pod--;
        if (cl.pod <= 0) {
          delete cl.pod;
          sim.grid[r][c] = { kind: 'rock' };
          extraChoco++;
        }
      }
      if (cl.ember) {
        if (cl.emberFresh) { cl.emberFresh = false; }
        else {
          cl.ember--;
          if (cl.ember <= 0) {
            delete cl.ember;
            ceilingPushes++;
          }
        }
      }
      if (cl.crate) {
        cl.crate--;
        if (cl.crate <= 0) {
          delete cl.crate;
          cl.choco = 2;
          extraChoco++;
        }
      }
    }
  }
  if (extraChoco > 0) {
    const slots = findSnapSlots(sim).filter(s => cellY(s[0], sim.scrollY) < DANGER_Y - ROW_H * 3);
    if (slots.length) {
      const sl = slots[Math.floor(bossRng() * slots.length)];
      const pal = getExposedColors(sim);
      sim.grid[sl[0]][sl[1]] = { kind: 'color', color: pal[Math.floor(bossRng() * pal.length)] };
    }
  }
  if (ceilingPushes > 0) {
    // Push 1 row max per turn (read palette BEFORE mutating grid length!)
    const pal = getExposedColors(sim);
    sim.rowShift = (sim.rowShift + 1) & 1;
    sim.grid.pop();
    const cols = rowCols(0, sim.rowShift);
    const row = new Array(cols).fill(null);
    for (let c = 0; c < cols; c++) row[c] = { kind: 'color', color: pal[Math.floor(bossRng() * pal.length)] };
    sim.grid.unshift(row);
  }
}

/* ── Execute a Shot Action on Headless Board ── */
function resolveShot(sim, brain, squad, action, bossRng, queueRng) {
  let useColor = action.swap ? sim.next : sim.active;
  if (action.swap) { const tmp = sim.active; sim.active = sim.next; sim.next = tmp; }

  const usedBooster = action.booster || null;
  if (usedBooster === 'bomb' && sim.inv.bomb > 0) sim.inv.bomb--;
  else if (usedBooster === 'flame' && (sim.inv.flame > 0 || sim.freeFlame)) {
    if (sim.freeFlame) sim.freeFlame = false;
    else sim.inv.flame--;
  }
  const isWild = sim.activeWild;
  sim.activeWild = false;
  sim.shotsLeft--;

  const damageBreakdown = { match: 0, drop: 0, special: 0, booster: 0, counterplay: 0 };
  let matchedCount = 0;
  let droppedCount = 0;
  let counterplayTriggered = false;
  let counterplayData = null;
  let rescuedPet = false;

  const weakMap = {};
  if (brain.state === BOSS_STATES.TELEGRAPH_WINDUP && brain.activeIntent && brain.activeIntent.weakNodes) {
    brain.activeIntent.weakNodes.forEach(w => { weakMap[w.r + ',' + w.c] = true; });
  }

  function popCell(r, c, source) {
    const cl = sim.grid[r] && sim.grid[r][c];
    if (!cl) return;
    const k = r + ',' + c;
    if (weakMap[k] && !counterplayTriggered) {
      counterplayTriggered = true;
      counterplayData = {
        reflectDamage: (brain.activeIntent && brain.activeIntent.reflectDamage) || 1200,
        source: brain.activeIntent ? brain.activeIntent.counterplayType : 'weak_node'
      };
    }
    if (cl.pod) {
      counterplayTriggered = true;
      counterplayData = { reflectDamage: cl.podDmg || 1500, source: 'FOAM_REDIRECT' };
    }
    if (cl.anchor) {
      counterplayTriggered = true;
      counterplayData = { reflectDamage: cl.anchorDmg || 1800, source: 'ELASTIC_SNAPBACK' };
      // Release all jelly tethers on snapback!
      for (let rr = 0; rr < MAX_ROWS; rr++) {
        for (let cc = 0; cc < rowCols(rr, sim.rowShift); cc++) {
          if (sim.grid[rr][cc] && sim.grid[rr][cc].jelly) delete sim.grid[rr][cc].jelly;
        }
      }
    }
    if (cl.ember && cl.ember >= 1) {
      counterplayTriggered = true;
      counterplayData = { reflectDamage: cl.emberDmg || 1600, source: 'THERMAL_DETONATION' };
    }
    if (cl.crate) {
      counterplayTriggered = true;
      counterplayData = { reflectDamage: cl.crateDmg || 2000, source: 'MUNITIONS_HIJACK' };
    }
    if (cl.kind === 'pet') { rescuedPet = true; damageBreakdown.special += 400; }
    if (cl.kind === 'special') {
      if (cl.sp === 'timer') sim.shotsLeft += 3;
      else if (cl.sp === 'rocket') damageBreakdown.special += 950;
      else if (cl.sp === 'bomb' || cl.sp === 'mint') damageBreakdown.special += 750;
      else if (cl.sp === 'stripe') damageBreakdown.special += 700;
    }
    sim.grid[r][c] = null;
    damageBreakdown[source] = (damageBreakdown[source] || 0) + 115;
  }

  const ray = castRay(sim, action.angle, true);
  if (usedBooster === 'flame') {
    // Piercing flame line destroys everything along ray
    const ux = Math.sin(action.angle), uy = -Math.cos(action.angle);
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
        if (!sim.grid[r][c]) continue;
        const dx = cellX(r, c, sim.rowShift) - CANNON_X;
        const dy = cellY(r, sim.scrollY) - CANNON_Y;
        const cross = Math.abs(ux * dy - uy * dx);
        if (cross <= R * 1.95) { popCell(r, c, 'booster'); matchedCount++; }
      }
    }
    damageBreakdown.booster += 700;
  } else if (ray) {
    const [sr, sc] = ray.slot;
    if (ray.prismHit) {
      // Prism Bank-Shot supercharges into Piercing Frost Lance!
      counterplayTriggered = true;
      counterplayData = { reflectDamage: 1650, source: 'PRISM_BANK_SHOT' };
      sim.chillAimTurns = 0;
    }
    if (usedBooster === 'bomb') {
      for (let r = Math.max(0, sr - 2); r <= Math.min(MAX_ROWS - 1, sr + 2); r++) {
        for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
          if (!sim.grid[r][c]) continue;
          const d = Math.hypot(cellX(r, c, sim.rowShift) - cellX(sr, sc, sim.rowShift), cellY(r, sim.scrollY) - cellY(sr, sim.scrollY));
          if (d <= R * 4.2) { popCell(r, c, 'booster'); matchedCount++; }
        }
      }
      damageBreakdown.booster += 600;
    } else {
      sim.grid[sr][sc] = isWild ? { kind: 'special', sp: 'star' } : { kind: 'color', color: useColor };
      let group;
      if (isWild) {
        // Wild matches the largest adjacent color group!
        let bestCells = [[sr, sc]];
        const nbs = hexNeighbors(sr, sc, sim.rowShift);
        const tried = {};
        for (let i = 0; i < nbs.length; i++) {
          const nc = sim.grid[nbs[i][0]][nbs[i][1]];
          if (nc && nc.kind === 'color' && !tried[nc.color]) {
            tried[nc.color] = 1;
            const g = findMatchGroup(sim, sr, sc, nc.color);
            if (g.cells.length > bestCells.length) bestCells = g.cells;
          }
        }
        group = { cells: bestCells };
      } else {
        group = findMatchGroup(sim, sr, sc, useColor);
      }

      if (group.cells.length >= 3 || (isWild && group.cells.length >= 2)) {
        matchedCount = group.cells.length;
        sim.streak = (sim.streak % 4) + 1;
        if (sim.streak === 4 && !sim.freeFlame) sim.freeFlame = true;
        const adjChecked = {};
        group.cells.forEach(([r, c]) => {
          hexNeighbors(r, c, sim.rowShift).forEach(([nr, nc]) => {
            const k = nr + ',' + nc;
            if (adjChecked[k]) return;
            adjChecked[k] = 1;
            const nb = sim.grid[nr][nc];
            if (!nb) return;
            if (nb.kind === 'ice') { nb.hp--; if (nb.hp <= 0) popCell(nr, nc, 'match'); }
            else if (nb.kind === 'prism') { nb.hp--; if (nb.hp <= 0) popCell(nr, nc, 'match'); }
            else if (nb.chain) { nb.chain--; if (nb.chain <= 0) delete nb.chain; }
            else if (nb.choco) { nb.choco--; if (nb.choco <= 0) delete nb.choco; }
            else if (nb.kind === 'special') { popCell(nr, nc, 'special'); }
            else if (nb.kind === 'pet') { popCell(nr, nc, 'special'); }
          });
        });
        group.cells.forEach(([r, c]) => popCell(r, c, 'match'));
      } else {
        sim.streak = 0;
      }
    }
  }

  // Drop floating bubbles
  const attached = {};
  const q = [];
  for (let c = 0; c < rowCols(0, sim.rowShift); c++) {
    if (sim.grid[0][c]) { attached['0,' + c] = 1; q.push([0, c]); }
  }
  for (let r = 1; r < MAX_ROWS; r++) {
    for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
      const cl = sim.grid[r][c];
      if (cl && (cl.jelly || cl.anchor) && !attached[r + ',' + c]) { attached[r + ',' + c] = 1; q.push([r, c]); }
    }
  }
  let qi = 0;
  while (qi < q.length) {
    const cur = q[qi++];
    const nbs = hexNeighbors(cur[0], cur[1], sim.rowShift);
    for (let i = 0; i < nbs.length; i++) {
      const k = nbs[i][0] + ',' + nbs[i][1];
      if (!attached[k] && sim.grid[nbs[i][0]][nbs[i][1]]) { attached[k] = 1; q.push(nbs[i]); }
    }
  }
  for (let r = 1; r < MAX_ROWS; r++) {
    for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
      const cl = sim.grid[r][c];
      if (!cl || attached[r + ',' + c]) continue;
      if (cl.kind === 'pet') rescuedPet = true;
      if (cl.kind === 'special' && cl.sp === 'timer') sim.shotsLeft += 4;
      if (cl.pod || cl.anchor || cl.crate) {
        counterplayTriggered = true;
        counterplayData = { reflectDamage: cl.podDmg || cl.anchorDmg || cl.crateDmg || 1500, source: 'DROP_COUNTERPLAY' };
      }
      sim.grid[r][c] = null;
      droppedCount++;
    }
  }
  sim.snapCache = null;
  if (droppedCount > 0) {
    const dropBonus = sim.superAimTurns > 0 ? 1.25 : 1.0;
    damageBreakdown.drop = Math.min(1650, Math.round(droppedCount * 110 * dropBonus));
  }
  if (sim.superAimTurns > 0) sim.superAimTurns--;
  if (sim.chillAimTurns > 0) sim.chillAimTurns--;

  // Refill ammo ONLY from independent queueRng (zero boss tampering!)
  sim.active = sim.next;
  sim.next = pickQueueColor(sim, queueRng, sim.active);
  const aliveColors = getExposedColors(sim);
  if (aliveColors.indexOf(sim.active) < 0) sim.active = pickQueueColor(sim, queueRng, sim.next);

  // Squad energy charge
  squad.onTurn({ matchedCount, droppedCount, counterplayTriggered, rescuedPet });

  // Fire Boss Brain event!
  const snap = buildSnapshot(sim);
  const events = brain.onGameplayEvent({
    type: 'SHOT_RESOLVED',
    matchedCount,
    droppedCount,
    usedBankShot: !!(ray && ray.bounces > 0),
    usedBooster: !!usedBooster,
    damageBreakdown,
    counterplayTriggered,
    counterplayData
  }, snap);

  // Execute any boss mutation from event stream
  let bossAttacked = false;
  for (let i = 0; i < events.length; i++) {
    if (events[i].type === 'BOSS_ATTACK_EXECUTED') {
      applyBossMutation(sim, events[i].mutation, bossRng);
      bossAttacked = true;
    }
  }
  // Tick hazards only when boss didn't consume the turn token (Attack Token Arbiter!)
  if (!bossAttacked && brain.state !== BOSS_STATES.DEFEATED) {
    tickBoardHazards(sim, bossRng);
  }
  // If board emptied completely while boss still alive, drop a fresh 4-row wave so fight never soft-locks!
  let remaining = 0;
  for (let r = 0; r < MAX_ROWS; r++) for (let c = 0; c < rowCols(r, sim.rowShift); c++) if (sim.grid[r][c]) remaining++;
  if (remaining === 0 && brain.state !== BOSS_STATES.DEFEATED) {
    for (let w = 0; w < 4; w++) {
      sim.rowShift = (sim.rowShift + 1) & 1;
      sim.grid.pop();
      const cols = rowCols(0, sim.rowShift);
      const row = new Array(cols).fill(null);
      for (let c = 0; c < cols; c++) row[c] = { kind: 'color', color: COLORS[Math.floor(queueRng() * sim.colors)] };
      sim.grid.unshift(row);
    }
  }

  updateScroll(sim, false);
  sim.snapCache = null;
  return { events, matchedCount, droppedCount, counterplayTriggered };
}

/* ── 4 Bot Personas (ZERO peeking at future queueRng!) ── */
const ANGLE_SAMPLES_DIRECT = [];
for (let a = -68; a <= 68; a += 8) ANGLE_SAMPLES_DIRECT.push(a * Math.PI / 180);
const ANGLE_SAMPLES_FULL = [];
for (let a = -76; a <= 76; a += 4.5) ANGLE_SAMPLES_FULL.push(a * Math.PI / 180);

function scoreRayForBot(sim, brain, angle, color, botType, casualReadsTelegraph) {
  const allowBank = botType !== 'casual';
  const ray = castRay(sim, angle, allowBank);
  if (!ray) return -1e9;
  const [sr, sc] = ray.slot;
  if (cellY(sr, sim.scrollY) >= DANGER_Y) return -500;

  // Temporarily place bubble to score visible immediate match + drop + counterplay
  sim.grid[sr][sc] = { kind: 'color', color };
  const grp = findMatchGroup(sim, sr, sc, color);
  let score = 0;
  const weakSet = {};
  if (brain.state === BOSS_STATES.TELEGRAPH_WINDUP && brain.activeIntent && brain.activeIntent.weakNodes) {
    brain.activeIntent.weakNodes.forEach(w => { weakSet[w.r + ',' + w.c] = 1; });
  }

  if (grp.cells.length >= 3) {
    score += grp.cells.length * 10;
    const remKeys = {};
    let hitCounter = false;
    grp.cells.forEach(([r, c]) => {
      remKeys[r + ',' + c] = 1;
      const cl = sim.grid[r][c];
      if (cl && (cl.pod || cl.anchor || cl.ember || cl.crate)) {
        hitCounter = true;
        if (botType === 'expert') score += 135;
        else if (botType === 'greedy') score += 28;
        else if (casualReadsTelegraph) score += 24;
      }
      if (weakSet[r + ',' + c]) {
        hitCounter = true;
        if (botType === 'expert') score += 125;
        else if (botType === 'greedy') score += 22;
        else if (casualReadsTelegraph) score += 18;
      }
    });
    if (botType === 'greedy' || botType === 'expert') {
      const drops = countFloating(sim, remKeys);
      score += drops * (botType === 'expert' ? 16 : 11);
    }
    if (hitCounter && botType === 'expert' && brain.state === BOSS_STATES.STAGGER) score += 30;
  } else {
    let sameNb = 0;
    const nbs = hexNeighbors(sr, sc, sim.rowShift);
    for (let i = 0; i < nbs.length; i++) {
      const cl = sim.grid[nbs[i][0]][nbs[i][1]];
      if (cl && cl.kind === 'color' && cl.color === color) sameNb++;
    }
    score += sameNb * (botType === 'expert' ? 4 : 2.5) - sr * 0.6;
  }
  if (ray.prismHit) score += botType === 'expert' ? 140 : botType === 'greedy' ? 40 : (casualReadsTelegraph ? 25 : 0);
  if (ray.bounces > 0 && botType === 'greedy') score -= 1;
  sim.grid[sr][sc] = null;
  return score;
}

function chooseBotAction(sim, brain, squad, botType, botRng) {
  if (botType === 'expert') {
    if (squad.canUse('green') && (brain.state === BOSS_STATES.TELEGRAPH_WINDUP || brain.state === BOSS_STATES.STAGGER || brain.state === BOSS_STATES.FINISHER_VULNERABLE)) {
      return { creature: 'green' };
    }
    const snap = buildSnapshot(sim);
    if (squad.canUse('pink') && (snap.activePods + snap.activeAnchors + snap.activeEmbers + snap.activeCrates) >= 1) {
      return { creature: 'pink' };
    }
    if (squad.canUse('orange') && (sim.shotsLeft <= Math.max(5, Math.floor(sim.maxShots * 0.30)) && !squad.emergencyUsed)) {
      return { creature: 'orange' };
    }
    if (squad.canUse('blue') && sim.superAimTurns <= 0 && (brain.state === BOSS_STATES.RECOVERY || brain.state === BOSS_STATES.STAGGER)) {
      return { creature: 'blue' };
    }
  } else if (botType === 'greedy') {
    if (squad.canUse('green') && botRng() < 0.45) return { creature: 'green' };
    if (squad.canUse('orange') && sim.shotsLeft <= 4 && botRng() < 0.5) return { creature: 'orange' };
  } else if (botType === 'casual') {
    if (squad.canUse('green') && botRng() < 0.15) return { creature: 'green' };
  }

  if (botType === 'random') {
    const a = MIN_ANG + botRng() * (MAX_ANG - MIN_ANG);
    return { angle: a, swap: botRng() < 0.2, booster: null };
  }

  const angles = botType === 'casual' ? ANGLE_SAMPLES_DIRECT : ANGLE_SAMPLES_FULL;
  let best = { angle: 0, swap: false, score: -1e9, booster: null };

  const trySwap = botType === 'casual' ? (botRng() < 0.20) : true;
  const casualReadsTelegraph = botType === 'casual' ? (botRng() < 0.30) : true;
  const modes = trySwap ? [false, true] : [false];

  for (let m = 0; m < modes.length; m++) {
    const swap = modes[m];
    const col = swap ? sim.next : sim.active;
    for (let i = 0; i < angles.length; i++) {
      const a = angles[i];
      const sc = scoreRayForBot(sim, brain, a, col, botType, casualReadsTelegraph);
      if (sc > best.score) best = { angle: a, swap, score: sc, booster: null };
    }
  }

  if (botType === 'casual') {
    best.angle = Math.max(MIN_ANG, Math.min(MAX_ANG, best.angle + (botRng() - 0.5) * 0.20));
  }

  if (botType === 'expert') {
    const highWindow = brain.state === BOSS_STATES.STAGGER || brain.state === BOSS_STATES.RECOVERY || brain.phaseActiveTurns > 0;
    if ((sim.freeFlame || sim.inv.flame > 0) && (highWindow || best.score < 22)) best.booster = 'flame';
    else if (sim.inv.bomb > 0 && (highWindow || best.score < 16)) best.booster = 'bomb';
  } else if (botType === 'greedy') {
    if (sim.freeFlame && best.score < 32) best.booster = 'flame';
    else if (sim.inv.bomb > 0 && best.score < 16 && botRng() < 0.55) best.booster = 'bomb';
    else if (sim.inv.flame > 0 && best.score < 14 && botRng() < 0.55) best.booster = 'flame';
  } else if (botType === 'casual') {
    if (sim.freeFlame && botRng() < 0.30) best.booster = 'flame';
    else if (sim.inv.bomb > 0 && best.score < 10 && botRng() < 0.20) best.booster = 'bomb';
  }

  return best;
}

/* ── Simulate One Full Seeded Encounter ── */
function runOneEncounter(bossId, layoutLv, botType, seed) {
  const bossDef = BOSS_DEFS[bossId];
  const bossRng = createRng(seed * 2654435761 ^ 0x9e3779b9);
  const queueRng = createRng(seed * 1597334677 ^ 0x85ebca6b); // Strictly independent stream!
  const botRng = createRng(seed * 2246822519 ^ 0xc2b2ae35);

  const sim = createBoardFromLevel(layoutLv, bossDef);
  sim.active = pickQueueColor(sim, queueRng, null);
  sim.next = pickQueueColor(sim, queueRng, sim.active);

  const brain = new BossBrain(bossDef, bossRng);
  const squad = new SquadDirector();
  brain.onEncounterStart(buildSnapshot(sim));

  let turns = 0;
  let impossibleState = false;
  const maxTurns = 80;

  while (brain.state !== BOSS_STATES.DEFEATED && sim.shotsLeft > 0 && turns < maxTurns) {
    // Check loss line (with scrollY camera offset matching mk-bubble.js!)
    let breached = false;
    for (let r = 0; r < MAX_ROWS; r++) {
      if (cellY(r, sim.scrollY) <= DANGER_Y) continue;
      for (let c = 0; c < rowCols(r, sim.rowShift); c++) {
        if (sim.grid[r][c]) { breached = true; break; }
      }
      if (breached) break;
    }
    if (breached) break;

    // Check impossible color deadlock
    const alive = getExposedColors(sim);
    if (!alive.length) { impossibleState = true; break; }

    const act = chooseBotAction(sim, brain, squad, botType, botRng);
    if (act.creature) {
      const res = squad.activate(act.creature, { shotsLeft: sim.shotsLeft, maxShots: sim.maxShots });
      if (res) {
        if (res.ability === 'FORGE_WILD') {
          sim.activeWild = true;
          sim.shotsLeft += res.bonusShots || 0;
        } else if (res.ability === 'TACTICIAN_AIM') {
          sim.superAimTurns = res.turns || 2;
        } else if (res.ability === 'HAZARD_CLEANSE') {
          let stripped = 0;
          for (let r = 0; r < MAX_ROWS && stripped < res.maxStrip; r++) {
            for (let c = 0; c < rowCols(r, sim.rowShift) && stripped < res.maxStrip; c++) {
              const cl = sim.grid[r][c];
              if (cl && (cl.pod || cl.anchor || cl.jelly || cl.ember || cl.chain || cl.choco || cl.crate)) {
                delete cl.pod; delete cl.anchor; delete cl.jelly; delete cl.ember; delete cl.chain; delete cl.choco; delete cl.crate;
                stripped++;
              }
            }
          }
          brain.onGameplayEvent({ type: 'CREATURE_ABILITY', ability: 'HAZARD_CLEANSE', cleansedDamage: stripped * res.dmgPerHazard }, buildSnapshot(sim));
        } else if (res.ability === 'CATAPULT_VOLLEY') {
          brain.onGameplayEvent({ type: 'CREATURE_ABILITY', ability: 'CATAPULT_VOLLEY', baseDamage: res.baseDamage, interruptsWindup: true }, buildSnapshot(sim));
        }
      }
      continue; // Creature abilities don't cost a shot!
    }

    turns++;
    resolveShot(sim, brain, squad, act, bossRng, queueRng);
  }

  return {
    won: brain.state === BOSS_STATES.DEFEATED,
    turns,
    shotsLeft: sim.shotsLeft,
    hpLeftPct: brain.hp / brain.maxHp,
    moveCounts: brain.moveCounts,
    damageBySource: brain.damageBySource,
    counterplays: brain.counterplaysTriggered,
    impossibleState
  };
}

/* ── Worker Thread Path for 4x Faster Deterministic 10,000-Run Simulation ── */
if (!isMainThread && workerData && workerData.bot) {
  const { bossId, layoutIds, bot, botIndex, perBot, baseSeed } = workerData;
  const layouts = layoutIds.map(id => levelsData.levels[id - 1]);
  let wins = 0, winShots = 0, totalTurns = 0, totalCounters = 0, impossibleCount = 0;
  const moveCounts = {};
  const dmg = { match: 0, drop: 0, counterplay: 0, creature: 0, booster: 0, special: 0 };
  for (let i = 0; i < perBot; i++) {
    const lv = layouts[i % layouts.length];
    const res = runOneEncounter(bossId, lv, bot, baseSeed + i * 17 + botIndex * 100003);
    if (res.won) { wins++; winShots += res.shotsLeft; }
    totalTurns += res.turns;
    totalCounters += res.counterplays;
    if (res.impossibleState) impossibleCount++;
    if (bot === 'greedy' || bot === 'expert') {
      for (const [m, cnt] of Object.entries(res.moveCounts)) moveCounts[m] = (moveCounts[m] || 0) + cnt;
      for (const [k, v] of Object.entries(res.damageBySource)) dmg[k] = (dmg[k] || 0) + v;
    }
  }
  parentPort.postMessage({ bot, runs: perBot, wins, winShots, totalTurns, totalCounters, impossibleCount, moveCounts, dmg });
  process.exit(0);
}

/* ── Aggregate 10,000 Runs & Automated Fairness Verdicts ── */
async function evaluateBoss(bossId, totalRuns, baseSeed) {
  const bossDef = BOSS_DEFS[bossId];
  const layoutIds = [bossDef.bossLv, 10, 25].filter((v, i, a) => a.indexOf(v) === i);
  const bots = ['random', 'casual', 'greedy', 'expert'];
  const perBot = Math.floor(totalRuns / bots.length);

  const report = { bossId, name: bossDef.name, totalRuns: perBot * bots.length, bots: {}, flags: [] };
  const allMoves = {};
  const allDmg = { match: 0, drop: 0, counterplay: 0, creature: 0, booster: 0, special: 0 };
  let impossibleCount = 0;

  const t0 = performance.now();
  const selfUrl = new URL(import.meta.url);
  const results = await Promise.all(bots.map((bot, botIndex) => new Promise((resolve, reject) => {
    const w = new Worker(selfUrl, { workerData: { bossId, layoutIds, bot, botIndex, perBot, baseSeed } });
    w.on('message', resolve);
    w.on('error', reject);
  })));
  for (const r of results) {
    report.bots[r.bot] = {
      runs: r.runs,
      winRate: +(r.wins / r.runs * 100).toFixed(2),
      avgWinShots: r.wins ? +(r.winShots / r.wins).toFixed(2) : 0,
      avgTurns: +(r.totalTurns / r.runs).toFixed(2),
      avgCounterplays: +(r.totalCounters / r.runs).toFixed(2)
    };
    impossibleCount += r.impossibleCount;
    for (const [m, cnt] of Object.entries(r.moveCounts)) allMoves[m] = (allMoves[m] || 0) + cnt;
    for (const [k, v] of Object.entries(r.dmg)) allDmg[k] = (allDmg[k] || 0) + v;
  }
  report.elapsedMs = Math.round(performance.now() - t0);

  // Normalized Shannon Entropy of attack pool
  const moveVals = Object.values(allMoves);
  const totalExecs = moveVals.reduce((a, b) => a + b, 0) || 1;
  const kMoves = bossDef.moves.length;
  let H = 0, maxMoveShare = 0;
  for (const v of moveVals) {
    const p = v / totalExecs;
    if (p > 0) H -= p * Math.log2(p);
    if (p > maxMoveShare) maxMoveShare = p;
  }
  const normEntropy = kMoves > 1 ? +(H / Math.log2(kMoves)).toFixed(3) : 1;
  report.attackDiversity = { normEntropy, maxMoveShare: +(maxMoveShare * 100).toFixed(1), moveCounts: allMoves };

  // Damage distribution & dominant strategy check
  const totalDmg = Object.values(allDmg).reduce((a, b) => a + b, 0) || 1;
  const dmgPct = {};
  let maxSrc = '', maxSrcPct = 0;
  for (const [k, v] of Object.entries(allDmg)) {
    const pct = +(v / totalDmg * 100).toFixed(1);
    dmgPct[k] = pct;
    if (pct > maxSrcPct) { maxSrcPct = pct; maxSrc = k; }
  }
  report.damageDistribution = dmgPct;
  report.impossiblePct = +(impossibleCount / report.totalRuns * 100).toFixed(3);

  // Automated Fairness Flags
  if (report.bots.random.winRate > 8) report.flags.push(`FLAG: Random bot win rate too high (${report.bots.random.winRate}% > 8%)`);
  if (report.bots.casual.winRate > 55) report.flags.push(`FLAG: Casual bot win rate too trivial (${report.bots.casual.winRate}% > 55%)`);
  if (report.bots.expert.winRate < 75) report.flags.push(`FLAG: Expert bot win rate too low/overtuned (${report.bots.expert.winRate}% < 75%)`);
  if (report.bots.greedy.winRate < 45) report.flags.push(`FLAG: Greedy bot win rate too low (${report.bots.greedy.winRate}% < 45%)`);
  if (report.bots.greedy.avgWinShots > 0 && report.bots.greedy.avgWinShots < 2) report.flags.push(`FLAG: Greedy remaining shots too tight (${report.bots.greedy.avgWinShots})`);
  if (report.bots.expert.avgWinShots > 18) report.flags.push(`FLAG: Expert remaining shots bloated (${report.bots.expert.avgWinShots})`);
  if (normEntropy < 0.72) report.flags.push(`FLAG: Attack entropy too low (${normEntropy} < 0.72)`);
  if (maxMoveShare > 0.45) report.flags.push(`FLAG: Single move dominates (${(maxMoveShare * 100).toFixed(1)}% > 45%)`);
  if (report.bots.expert.avgCounterplays < 1.0) report.flags.push(`FLAG: Expert counterplay rate too low (${report.bots.expert.avgCounterplays} < 1.0)`);
  if (impossibleCount > 0) report.flags.push(`HARD FAIL: ${impossibleCount} impossible/soft-locked states detected!`);
  if (maxSrcPct > 60) report.flags.push(`FLAG: Dominant damage source '${maxSrc}' (${maxSrcPct}% > 60%)`);

  return report;
}

/* ── CLI Entrypoint ── */
if (isMainThread) {
  const args = process.argv.slice(2);
  const runsIdx = args.indexOf('--runs');
  const seedIdx = args.indexOf('--seed');
  const bossIdx = args.indexOf('--boss');
  const runAll = args.includes('--all');
  const totalRuns = runsIdx >= 0 ? Math.max(40, parseInt(args[runsIdx + 1], 10) || 10000) : 10000;
  const seed = seedIdx >= 0 ? (parseInt(args[seedIdx + 1], 10) || 42) : 42;
  const targets = runAll ? Object.keys(BOSS_DEFS) : [bossIdx >= 0 ? args[bossIdx + 1] : 'espresso'];

  let anyFailed = false;
  for (const bid of targets) {
    if (!BOSS_DEFS[bid]) { console.error('Unknown boss:', bid); process.exit(1); }
    const r = await evaluateBoss(bid, totalRuns, seed);
    console.log('\n============================================================');
    console.log(`BOSS ENGINE 3.0 SIMULATION REPORT: ${r.name} (${r.bossId}) — ${r.totalRuns} runs in ${r.elapsedMs}ms`);
    console.log('============================================================');
    console.log('Bot      | WinRate | AvgWinShots | AvgTurns | AvgCounterplays');
    console.log('---------|---------|-------------|----------|----------------');
    for (const [b, s] of Object.entries(r.bots)) {
      console.log(`${b.padEnd(8)} | ${String(s.winRate + '%').padStart(7)} | ${String(s.avgWinShots).padStart(11)} | ${String(s.avgTurns).padStart(8)} | ${String(s.avgCounterplays).padStart(15)}`);
    }
    console.log(`Attack Diversity: Entropy=${r.attackDiversity.normEntropy} (target >=0.72), MaxMoveShare=${r.attackDiversity.maxMoveShare}% (target <=45%)`);
    console.log('Move Executions:', JSON.stringify(r.attackDiversity.moveCounts));
    console.log('Damage Share (%):', JSON.stringify(r.damageDistribution));
    console.log(`Impossible States: ${r.impossiblePct}%`);
    if (r.flags.length) {
      anyFailed = true;
      console.log('FAIRNESS FLAGS:');
      r.flags.forEach(f => console.log('  - ' + f));
    } else {
      console.log('ALL FAIRNESS & BALANCE GATES PASSED!');
    }
  }
  if (anyFailed) process.exitCode = 2;
}
