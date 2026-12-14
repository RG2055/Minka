import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); }
  };
}
if (typeof globalThis.window === 'undefined') {
  globalThis.window = {
    addEventListener() {}, removeEventListener() {},
    location: { href: 'http://127.0.0.1:8048/kalendars/index.html', search: '' }
  };
}
if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    hidden: false,
    createElement: (tag) => {
      if (tag === 'canvas') {
        const ctx = {
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          globalAlpha: 1, imageSmoothingQuality: 'high', shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
          fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, closePath() {},
          moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, roundRect() {}, bezierCurveTo() {}, quadraticCurveTo() {},
          fill() {}, stroke() {}, fillText() {}, strokeText() {},
          createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
          save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, drawImage() {}
        };
        return { width: 420, height: 420, getContext: () => ctx, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 420, height: 420 }) };
      }
      return { className: '', innerHTML: '', style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, querySelector() { return null; }, querySelectorAll() { return []; }, appendChild() {}, remove() {} };
    },
    addEventListener() {},
    removeEventListener() {}
  };
}
if (typeof globalThis.Image === 'undefined') {
  globalThis.Image = class { set src(_) {} };
}

import { KonfektesBoard, CANDY_TYPES } from '../js/gallery/features/konfektes-board.js';
import { GalleryAudio, RAT_SPEC } from '../js/gallery/systems/audio.js';
import { getRoyalLevelSpec, MissionTracker } from '../js/gallery/features/royal-levels.js';
import {
  ClubState, renderNamePickerModalHtml, renderRatingModalHtml, renderRadioModalHtml
} from '../js/gallery/features/activities.js';
import {
  BADGES, loadClubPlayer, saveClubPlayer, loadClubRating, recordClubScore
} from '../js/gallery/integration/persistence.js';

test('KonfektesBoard initializes 7x7 match-free grid, executes valid hint swaps, emits chute candies & disposes cleanly', () => {
  const cv = document.createElement('canvas');
  const events = [];
  const dropped = [];
  const board = new KonfektesBoard(cv, {
    isMuted: () => true,
    onMatch: (ev) => events.push(ev),
    onChuteDrop: (c) => dropped.push(...c)
  });
  assert.equal(CANDY_TYPES.length, 6);
  assert.equal(board.board.length, 7);
  assert.equal(board.board[0].length, 7);

  const ok = board.playHintMove();
  assert.equal(ok, true);
  // Step swap + gravity animations to completion
  for (let i = 0; i < 40; i++) board.update(0.05, performance.now() + i * 50);
  assert.ok(events.length >= 1, 'Expected at least 1 match event');
  assert.ok(dropped.length >= 3, 'Expected matched candies dropped to conveyor chute');
  assert.ok(board.score >= 300, 'Expected positive Konfektes score');

  board.dispose();
  assert.equal(board.disposed, true);
});

test('Candy Club Player Name Picker & Separate Rating Leaderboard preserve standalone Konfektes saves', () => {
  localStorage.clear();
  assert.equal(loadClubPlayer(), '');
  saveClubPlayer('Alpha Test');
  assert.equal(loadClubPlayer(), 'Alpha Test');

  const res = recordClubScore('Alpha Test', 5200, 5200, 5, 4);
  assert.equal(res.rank, 1);
  assert.equal(res.climbed, true);
  assert.equal(res.rows[0].name, 'Alpha Test');
  assert.equal(res.rows[0].bestScore, 5200);

  // Confirm standalone Konfektes keys are completely untouched
  assert.equal(localStorage.getItem('minkaCandyLevelsV1'), null);

  const pickerHtml = renderNamePickerModalHtml(['Beta Test', 'Alpha Test'], 'Alpha Test');
  assert.match(pickerHtml, /data-pick-name="Alpha Test"/);
  const rateHtml = renderRatingModalHtml(loadClubRating(), 'Alpha Test');
  assert.match(rateHtml, /Alpha Test/);
  assert.match(rateHtml, /5 200/);
});

test('ClubState economy, cinnamon XP, goldenFish purchase, and 10 single-view badges', () => {
  localStorage.clear();
  const c = new ClubState();
  c.coins = 200;
  const xp0 = c.xp;
  const cin = c.takeDrink('cinnamon');
  assert.ok(cin);
  assert.equal(c.xp, xp0 + 20);

  const esp = c.takeDrink('espresso');
  assert.ok(esp);
  for (let i = 0; i < esp.sips; i++) c.sip();
  assert.equal(c.heldDrink, null);
  assert.ok(c.speedBoost > 1);

  const gf = c.buyTreat('goldenFish');
  assert.ok(gf);
  assert.equal(c.inv.goldenFish, 1);
  assert.equal(BADGES.length, 10);
});

test('GalleryAudio tempo, sfxMuted toggle, and radio modal mute button', () => {
  assert.equal(RAT_SPEC.bpm, 100);
  const a = new GalleryAudio();
  a.setSfxMuted(true);
  assert.equal(a.sfxMuted, true);
  const html = renderRadioModalHtml('lofi', false, true);
  assert.match(html, /data-sfx-mute/);
  a.stop();
  assert.equal(a.ctx, null);
});

test('Single-view architecture: obsolete POV/south-wing/Needle files purged and RG guards intact', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'kalendars/js/gallery/world/world3d.js')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'kalendars/js/gallery/systems/fps-controller.js')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'kalendars/js/gallery/engine/needle-adapter.js')), false);

  const htmlSrc = fs.readFileSync(path.join(ROOT, 'kalendars/index.html'), 'utf8');
  assert.match(htmlSrc, /MinkaGallery3D\.isOpen\(\)/);

  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(swSrc, /m\?js\|css\|html/);
  assert.match(swSrc, /scene_manifest\\\.json/);

  const studioSrc = fs.readFileSync(path.join(ROOT, 'kalendars/js/gallery/features/art-studio.js'), 'utf8');
  assert.match(studioSrc, /Atsaukt/);
  assert.match(studioSrc, /data-mclose/);
});

test('AUDIT REGRESSION #1: x3 cascade on 1 swap deducts exactly 1 move (22->21), invalid swap costs 0, final cascade wins before retry', () => {
  const m = new MissionTracker(1);
  assert.equal(m.movesLeft, 22);

  // Single player swap produces 3 consecutive cascade match steps
  m.commitSwap();
  assert.equal(m.movesLeft, 21);
  m.applyMatch({ count: 3, fishCount: 0, isBig: false });
  m.applyMatch({ count: 3, fishCount: 3, isBig: false });
  m.applyMatch({ count: 4, fishCount: 0, isBig: true });
  assert.equal(m.movesLeft, 21, 'Cascade steps must NEVER deduct extra moves');
  assert.equal(m.bossHits, 7, 'Non-fish matches immediately credit Coffee Boss');
  assert.equal(m.fishFed, 3, 'Fish matches immediately credit Big Aquarium');

  // Verify combo x2 decrements per player swap, NOT per cascade step
  m.comboX2Moves = 3;
  const swapInfo = m.commitSwap();
  assert.equal(swapInfo.x2Mult, 2);
  assert.equal(m.comboX2Moves, 2);
  m.applyMatch({ count: 3, fishCount: 0 });
  m.applyMatch({ count: 3, fishCount: 0 });
  assert.equal(m.comboX2Moves, 2, 'Cascades must not burn extra combo x2 turns');

  // Final move cascade wins BEFORE checkTurnEnd triggers retry
  const mEnd = new MissionTracker(1, { movesLeft: 1, bossHits: 7, fishFed: 2 });
  mEnd.commitSwap();
  assert.equal(mEnd.movesLeft, 0);
  const r1 = mEnd.applyMatch({ count: 3, fishCount: 0 });
  assert.equal(r1.levelJustCompleted, false);
  const r2 = mEnd.applyMatch({ count: 3, fishCount: 3 });
  assert.equal(r2.levelJustCompleted, true);
  assert.deepEqual(mEnd.checkTurnEnd(), { retry: false, won: true });

  // Out of moves without completing BOTH goals triggers clean mission retry + bumps missionToken
  const mLose = new MissionTracker(1, { movesLeft: 1, bossHits: 10, fishFed: 4 });
  const oldTok = mLose.missionToken;
  mLose.commitSwap();
  const te = mLose.checkTurnEnd();
  assert.equal(te.retry, true);
  assert.equal(mLose.movesLeft, 22);
  assert.equal(mLose.bossHits, 0);
  assert.equal(mLose.fishFed, 0);
  assert.equal(mLose.missionToken, oldTok + 1);
});

test('AUDIT REGRESSION #2: Dual-goal completion required (Boss alone does NOT finish level), instant FPS-independent accounting, stale token blocked', () => {
  const m = new MissionTracker(1);
  // Fill Boss 10/10 while Aquarium Fish is still 0/5 -> MUST NOT complete!
  const resBossOnly = m.applyMatch({ count: 12, fishCount: 0, isBig: true });
  assert.equal(m.bossHits, 10);
  assert.equal(m.fishFed, 0);
  assert.equal(resBossOnly.bossJustCompleted, true);
  assert.equal(resBossOnly.levelJustCompleted, false, 'Boss alone must NEVER complete the level');
  assert.equal(m.completed, false);

  // Now feed 5 fish -> BOTH goals met -> level completes immediately!
  const resFish = m.applyMatch({ count: 5, fishCount: 5, isBig: true });
  assert.equal(m.fishFed, 5);
  assert.equal(resFish.fishJustCompleted, true);
  assert.equal(resFish.levelJustCompleted, true);
  assert.equal(m.completed, true);

  // Advance to Mission 2: stale token 1 events MUST be ignored (zero leak into Mission 2!)
  const staleTok = m.missionToken;
  m.advanceMission();
  assert.equal(m.level, 2);
  assert.equal(m.spec.bossGoal, 13);
  assert.equal(m.spec.fishGoal, 7);
  const staleRes = m.applyMatch({ count: 6, fishCount: 3 }, staleTok);
  assert.equal(staleRes.ignored, true);
  assert.equal(m.bossHits, 0);
  assert.equal(m.fishFed, 0);
});

test('AUDIT REGRESSION #3: Full Aquarium click grants 0 coins & 0 XP; manual feed consumes inventory & grants goal bonus once', () => {
  const m = new MissionTracker(1, { bossHits: 0, fishFed: 4 });
  const inv = { gummyFish: 1, dryFood: 1 };

  // Feed 4 -> 5 consumes gummyFish and awards one-time completion reward
  const f1 = m.feedAquariumManual(inv);
  assert.equal(f1.status, 'fed');
  assert.equal(f1.consumed, 'gummyFish');
  assert.equal(inv.gummyFish, 0);
  assert.equal(m.fishFed, 5);
  assert.equal(f1.fishJustCompleted, true);
  assert.equal(f1.rewardCoins, 25);

  // Repeated clicks on full Aquarium MUST give 0 coins, 0 XP, and consume 0 inventory!
  for (let i = 0; i < 10; i++) {
    const fFull = m.feedAquariumManual(inv);
    assert.equal(fFull.status, 'full');
    assert.equal(fFull.rewardCoins, 0);
    assert.equal(fFull.rewardXp, 0);
    assert.equal(inv.dryFood, 1);
  }

  // Hungry aquarium with empty inventory grants 0 progress and 0 reward
  const mEmpty = new MissionTracker(1, { fishFed: 0 });
  const fNone = mEmpty.feedAquariumManual({ gummyFish: 0, dryFood: 0 });
  assert.equal(fNone.status, 'no_food');
  assert.equal(fNone.rewardCoins, 0);
  assert.equal(mEmpty.fishFed, 0);
});

test('AUDIT REGRESSION #4: Level 1 KonfektesBoard opens with strictly 5 colors (types 0..4) & commits 1 swap per valid move', () => {
  const noop = () => {};
  const fakeCtx = new Proxy({}, { get: () => noop });
  const fakeCanvas = {
    width: 420, height: 420,
    getContext: () => fakeCtx,
    addEventListener: noop, removeEventListener: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 420, height: 420 })
  };
  let swapCommits = 0;
  const spec1 = getRoyalLevelSpec(1);
  assert.equal(spec1.colors, 5);

  const b = new KonfektesBoard(fakeCanvas, {
    activeColors: spec1.colors,
    onSwapCommit: () => { swapCommits++; }
  });
  const types = new Set(b.board.flat().filter(Boolean).map((c) => c.t));
  assert.equal(types.has(5), false, 'Level 1 opening board must NEVER contain 6th candy color (type 5)');
  assert.ok(types.size <= 5);

  // Invalid swap must NOT invoke onSwapCommit (deterministic match-free checkerboard!)
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) b.board[r][c] = { t: (r * 2 + c) % 5, s: '' };
  const okBad = b.trySwap(0, 0, 0, 1);
  assert.equal(okBad, false);
  assert.equal(swapCommits, 0);
  b.busy = false; b.swapAnim = null;
  b._initBoard();

  // Valid swap commits strictly once
  const okGood = b.playHintMove();
  assert.equal(okGood, true);
  assert.equal(swapCommits, 1);
  b.dispose();
});

test('EPISODE 1 MECHANIC: Brass Boiler Valve pressure build, vent choice, and dual-goal synergy', () => {
  const m = new MissionTracker(1);
  // Below 40% pressure cannot turn
  assert.equal(m.turnBrassValve().ok, false);
  // 2 matches build pressure >= 40%
  m.applyMatch({ count: 3, fishCount: 0 });
  m.applyMatch({ count: 4, fishCount: 0, isBig: true });
  assert.ok(m.valvePressure >= 40);

  const v1 = m.turnBrassValve('auto');
  assert.equal(v1.ok, true);
  assert.ok(v1.boostArmed || v1.bossDelta > 0);
  if (v1.boostArmed) {
    const surged = m.applyMatch({ count: 3, fishCount: 0 });
    assert.equal(surged.valveSurge, 2, 'Armed valve boost adds +2 containment hits on next match');
  }
});
