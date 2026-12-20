// WELL WELL WELL! POP — 10x7 3D Cube Match-3 Engine (1000-Level Mechanics Suite!)
// Strictly ZERO fish!
// Supports:
//  - Cutout Grid Shapes (classic 10x7, speed 4x4, no_corners, center_hole, bridge)
//  - Specials: Striped H/V, Wrapped 3x3, 2x2 Devil Horn Popper, 5-in-a-row Prismatic Bomb
//  - Ice Cubes (1-2 layers), Wooden Crates (1-2 HP adjacent-break), Locked Chains,
//    Spreading Sticky Syrup, Golden Drop-Down Cocktail Garnishes, 4-Way Gravity (down/up/left/right),
//    Portal Refills, and Multi-Face Carryover Specials!

import { COLS, ROWS, NUM_TYPES, CANDY_TYPES, getShapeMask } from './constants.js';

let _nextId = 1;

export class Match3Engine {
  constructor(opts = {}) {
    this.onEvent = opts.onEvent || (() => {});
    this.seed = opts.seed ?? ((Math.random() * 0xffffffff) >>> 0);
    this._rngState = this.seed >>> 0;
    this.board = [];
    this.mask = getShapeMask('classic');
    this.gravityDir = 'down';
    this.portalMode = false;
    this.dropsRemaining = 0;
    this.syrupClearedThisTurn = 0;
    this.score = 0;
    this.moves = 0;
    this.movesLimit = opts.movesLimit ?? null;
    this.combo = 0;
    this.maxCombo = 0;
    this.bestMoveScore = 0;
    this.turnScore = 0;
    this.busy = false;
    this.selected = null;
    this.hint = null;
    this.idleMs = 0;
    this.gameOver = false;

    this.initBoard(this.seed);
  }

  // A delayed refill must never mutate a new board.
  _after(fn, ms) {
    const generation = this.generation;
    setTimeout(() => { if (this.generation === generation) fn(); }, ms);
  }

  _rand() {
    this._rngState = (Math.imul(this._rngState, 1664525) + 1013904223) >>> 0;
    return this._rngState / 4294967296;
  }

  _randType() {
    return (this._rand() * NUM_TYPES) | 0;
  }

  _isActive(r, c) {
    return r >= 0 && r < ROWS && c >= 0 && c < COLS && !!this.mask[r]?.[c];
  }

  _isNormalFruit(cell) {
    return !!cell && cell.s !== 'crate' && cell.s !== 'drop' && cell.s !== 'bomb';
  }

  _canSwap(cell) {
    return !!cell && cell.s !== 'crate' && !cell.locked;
  }

  // Build base fruit grid deterministically (shared by initBoard & previewNextBoardIds for zero-pop 3D cube rotation!)
  _generateFruitTypeGrid(seed, mask) {
    let rng = (seed >>> 0);
    const rand = () => {
      rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
      return rng / 4294967296;
    };
    const randType = () => (rand() * NUM_TYPES) | 0;

    const savedBoard = this.board;
    const savedMask = this.mask;
    this.mask = mask;
    let bestTypes = null;

    for (let attempt = 0; attempt < 20; attempt++) {
      const types = Array.from({ length: ROWS }, () => Array(COLS).fill(-1));
      const tmpBoard = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!mask[r][c]) continue;
          let t = randType();
          const left = types[r][c - 1];
          const above = types[r - 1]?.[c];
          let guard = 0;
          while (
            guard++ < 8 &&
            ((t === left && types[r][c - 2] === t) ||
              (t === above && types[r - 2]?.[c] === t) ||
              (t === left && t === above && types[r - 1]?.[c - 1] === t))
          ) {
            t = (t + 1) % NUM_TYPES;
          }
          types[r][c] = t;
          tmpBoard[r][c] = { t, s: '', locked: false };
        }
      }
      bestTypes = types;
      this.board = tmpBoard;
      if (this.findHintMove()) break;
    }

    this.board = savedBoard;
    this.mask = savedMask;
    return { types: bestTypes, endRng: rng };
  }

  // Supports both legacy positional signature and rich faceConfig object!
  initBoard(seed = ((Math.random() * 0xffffffff) >>> 0), movesOrOpts = this.movesLimit, iceCountArg = 0, noDropArg = false) {
    this.generation = (this.generation || 0) + 1;
    let opts;
    if (movesOrOpts && typeof movesOrOpts === 'object') {
      opts = movesOrOpts;
    } else {
      opts = {
        moves: movesOrOpts,
        iceCount: iceCountArg,
        noDrop: noDropArg,
      };
    }

    this.seed = seed >>> 0;
    this.prop = opts.prop;
    this.pollen = opts.pollen;
    this.brew = opts.brew;
    this.bottles = opts.bottles || 0;
    this.opened = 0;
    this.mask = getShapeMask(opts.shapeId || 'classic');
    this.gravityDir = opts.gravityDir || 'down';
    this.portalMode = !!opts.portalMode;
    this.movesLimit = opts.moves ?? this.movesLimit;
    this.score = 0;
    this.moves = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.bestMoveScore = 0;
    this.turnScore = 0;
    this.busy = false;
    this.selected = null;
    this.hint = null;
    this.idleMs = 0;
    this.gameOver = false;
    this.syrupClearedThisTurn = 0;

    const noDrop = !!opts.noDrop;
    const { types, endRng } = this._generateFruitTypeGrid(this.seed, this.mask);
    this._rngState = endRng;

    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!this.mask[r][c] || types[r][c] < 0) continue;
        grid[r][c] = this._makePiece(types[r][c], '', r, c, noDrop ? 0 : -(ROWS - r) * 0.45);
      }
    }
    this.board = grid;

    // Collect active interior/playable cells for deterministic mechanic placement
    const activeCells = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.board[r][c]) activeCells.push([r, c]);
      }
    }
    const shuffleCells = (arr) => {
      const copy = arr.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = (this._rand() * (i + 1)) | 0;
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    const usedSpecialSpots = new Set();

    // 1. Drop-Down Golden Cocktail Garnishes (placed near top/entry edge!)
    const dropCount = Math.min(3, opts.dropCount || 0);
    this.dropsRemaining = 0;
    if (dropCount > 0) {
      // Start a little way down the lane. The first star is a short tutorial.
      const distance = opts.starDistance || 3;
      const topCandidates = shuffleCells(activeCells.filter(([r,c]) =>
        this.gravityDir === 'up' ? r === distance : this.gravityDir === 'left' ? c === distance :
        this.gravityDir === 'right' ? c === COLS-1-distance : r === ROWS-1-distance));
      for (let i = 0; i < Math.min(dropCount, topCandidates.length); i++) {
        const [dr, dc] = topCandidates[i];
        const p = this._makePiece(0, 'drop', dr, dc, 0);
        p.art = opts.dropIcon;
        this.board[dr][dc] = p;
        usedSpecialSpots.add(dr * COLS + dc);
        this.dropsRemaining++;
      }
    }

    // Place every bottle at the start, on both banks. Like crates they stay
    // fixed until an adjacent match or a direct hit opens them.
    if(this.bottles){
      const sides=[0,6].map(x=>shuffleCells([1,3,5].map(r=>[r,x+1+Math.floor(this._rand()*2)])));
      const spots=opts.level===1 ? [[2,2],[4,7],[1,6]]
        : Array.from({length:this.bottles},(_,i)=>sides[i%2][i>>1]);
      for(const [r,c] of spots){
        const p=this.board[r][c];
        p.s='crate'; p.bottle=true; p.hp=1;
        usedSpecialSpots.add(r*COLS+c);
      }
    }

    if (this.prop) for (const [r,c] of opts.spots) {
      Object.assign(this.board[r][c], {s:'crate',hp:opts.hp,art:this.prop});
      usedSpecialSpots.add(r*COLS+c);
    }

    // 2. Wooden Crates (placed avoiding blocking all moves!)
    const crateCount = Math.min(6, opts.crateCount || 0);
    if (crateCount > 0) {
      const crateSpots = shuffleCells(
        activeCells.filter(([r, c]) => !usedSpecialSpots.has(r * COLS + c) && r >= 1 && r <= ROWS - 2)
      );
      let placed = 0;
      for (const [cr, cc] of crateSpots) {
        if (placed >= crateCount) break;
        const prev = this.board[cr][cc];
        const crate = this._makePiece(0, 'crate', cr, cc, 0);
        crate.hp = (opts.crateHp || 1);
        this.board[cr][cc] = crate;
        if (this.findHintMove()) {
          usedSpecialSpots.add(cr * COLS + cc);
          placed++;
        } else {
          this.board[cr][cc] = prev;
        }
      }
    }

    // 3. Ice Cubes (1 or 2 layers)
    const iceCount = opts.iceCount || 0;
    const iceLayers = opts.iceLayers || 1;
    if (iceCount > 0) {
      const iceSpots = shuffleCells(activeCells.filter(([r, c]) => !usedSpecialSpots.has(r * COLS + c)));
      for (let i = 0; i < Math.min(iceCount, iceSpots.length); i++) {
        const [ir, ic] = iceSpots[i];
        if (this.board[ir][ic] && this._isNormalFruit(this.board[ir][ic])) {
          this.board[ir][ic].ice = iceLayers;
        }
      }
    }

    // 4. Locked Chains (cannot be dragged until matched with same-color neighbors!)
    const lockCount = Math.min(5, opts.lockCount || 0);
    if (lockCount > 0) {
      const lockSpots = shuffleCells(
        activeCells.filter(([r, c]) => !usedSpecialSpots.has(r * COLS + c) && this._isNormalFruit(this.board[r][c]))
      );
      let locked = 0;
      for (const [lr, lc] of lockSpots) {
        if (locked >= lockCount) break;
        this.board[lr][lc].locked = true;
        if (this.findHintMove()) {
          usedSpecialSpots.add(lr * COLS + lc);
          locked++;
        } else {
          this.board[lr][lc].locked = false;
        }
      }
    }

    // 5. Sticky Syrup (spreads +1 if none cleared on a turn)
    const syrupCount = Math.min(4, opts.syrupCount || 0);
    if (syrupCount > 0) {
      const syrupSpots = shuffleCells(
        activeCells.filter(([r, c]) => !usedSpecialSpots.has(r * COLS + c) && this._isNormalFruit(this.board[r][c]))
      );
      for (let i = 0; i < Math.min(syrupCount, syrupSpots.length); i++) {
        const [sr, sc] = syrupSpots[i];
        this.board[sr][sc].syrup = true;
      }
    }

    // 6. Starting Specials (Chill/Dopamine levels + Multi-Face Carryover!)
    const totalStartSpecials = Math.min(4, (opts.startSpecials || 0) + (opts.carryoverCount || 0));
    if (totalStartSpecials > 0) {
      const spTypes = ['h', 'v', 'w', 'horn'];
      const spSpots = shuffleCells(
        activeCells.filter(([r, c]) => {
          const p = this.board[r][c];
          return p && this._isNormalFruit(p) && !p.locked && !p.s;
        })
      );
      for (let i = 0; i < Math.min(totalStartSpecials, spSpots.length); i++) {
        const [sr, sc] = spSpots[i];
        this.board[sr][sc].s = spTypes[i % spTypes.length];
      }
    }

    if (opts.startPrism) {
      const tile=this.board[ROWS-2][Math.floor(COLS/2)];
      if (this._isNormalFruit(tile) && !tile.locked) tile.s='bomb';
    }
    if (!this.findHintMove()) this._shuffleBoard();
    this.onEvent({ type: 'board_init', board: this.board });
  }

  countRemainingSpecials() {
    let n = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = this.board[r][c];
        if (p && (p.s === 'h' || p.s === 'v' || p.s === 'w' || p.s === 'horn' || p.s === 'bomb')) n++;
      }
    }
    return n;
  }

  _makePiece(t, special, r, c, spawnOffset = 0) {
    let x = c;
    let y = r;
    if (spawnOffset !== 0) {
      if (this.gravityDir === 'up') y = r - spawnOffset;
      else if (this.gravityDir === 'left') x = c - spawnOffset;
      else if (this.gravityDir === 'right') x = c + spawnOffset;
      else y = r + spawnOffset;
    }
    return {
      id: _nextId++,
      t,
      s: special, // '', 'h', 'v', 'w', 'horn', 'bomb', 'crate', 'drop'
      hp: special === 'crate' ? 1 : 0,
      ice: 0,
      locked: false,
      syrup: false,
      r,
      c,
      x,
      y,
      vy: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
      wobble: Math.random() * Math.PI * 2,
      pop: 0,
    };
  }

  _swapCells(r1, c1, r2, c2) {
    const a = this.board[r1][c1];
    const b = this.board[r2][c2];
    this.board[r1][c1] = b;
    this.board[r2][c2] = a;
    if (a) { a.r = r2; a.c = c2; }
    if (b) { b.r = r1; b.c = c1; }
  }

  findMatches() {
    const hRuns = [];
    const vRuns = [];
    for (let r = 0; r < ROWS; r++) {
      let c = 0;
      while (c < COLS) {
        const cell = this.board[r][c];
        if (!this._isNormalFruit(cell)) { c++; continue; }
        let end = c + 1;
        while (end < COLS && this._isNormalFruit(this.board[r][end]) && this.board[r][end].t === cell.t) end++;
        if (end - c >= 3) {
          hRuns.push({ t: cell.t, dir: 'h', cells: Array.from({ length: end - c }, (_, k) => ({ r, c: c + k })) });
        }
        c = end;
      }
    }
    for (let c = 0; c < COLS; c++) {
      let r = 0;
      while (r < ROWS) {
        const cell = this.board[r][c];
        if (!this._isNormalFruit(cell)) { r++; continue; }
        let end = r + 1;
        while (end < ROWS && this._isNormalFruit(this.board[end][c]) && this.board[end][c].t === cell.t) end++;
        if (end - r >= 3) {
          vRuns.push({ t: cell.t, dir: 'v', cells: Array.from({ length: end - r }, (_, k) => ({ r: r + k, c })) });
        }
        r = end;
      }
    }
    // 2x2 square -> Devil Horn Popper (ZERO fish!)
    const squares = [];
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < COLS - 1; c++) {
        const a = this.board[r][c];
        if (!this._isNormalFruit(a)) continue;
        const b = this.board[r][c + 1];
        const d = this.board[r + 1][c];
        const e = this.board[r + 1][c + 1];
        if (
          this._isNormalFruit(b) && this._isNormalFruit(d) && this._isNormalFruit(e) &&
          b.t === a.t && d.t === a.t && e.t === a.t
        ) {
          squares.push({ t: a.t, dir: 'sq', cells: [{ r, c }, { r, c: c + 1 }, { r: r + 1, c }, { r: r + 1, c: c + 1 }] });
        }
      }
    }

    const all = [...hRuns, ...vRuns, ...squares];
    const used = new Set();
    const groups = [];
    for (let i = 0; i < all.length; i++) {
      if (used.has(i)) continue;
      const g = {
        t: all[i].t,
        hMax: all[i].dir === 'h' ? all[i].cells.length : 0,
        vMax: all[i].dir === 'v' ? all[i].cells.length : 0,
        hasSq: all[i].dir === 'sq',
        keys: new Set(),
        cells: [],
      };
      const q = [i];
      used.add(i);
      while (q.length) {
        const cur = all[q.shift()];
        if (cur.dir === 'h') g.hMax = Math.max(g.hMax, cur.cells.length);
        if (cur.dir === 'v') g.vMax = Math.max(g.vMax, cur.cells.length);
        if (cur.dir === 'sq') g.hasSq = true;
        for (const p of cur.cells) {
          const k = p.r * COLS + p.c;
          if (!g.keys.has(k)) { g.keys.add(k); g.cells.push(p); }
        }
        for (let j = 0; j < all.length; j++) {
          if (used.has(j) || all[j].t !== g.t) continue;
          if (all[j].cells.some(p => g.keys.has(p.r * COLS + p.c))) {
            used.add(j);
            q.push(j);
          }
        }
      }
      groups.push(g);
    }
    return groups;
  }

  findHintMove(preferred = null) {
    let best = null, rank = -1;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        for (const [dr, dc] of [[0, 1], [1, 0]]) {
          const r2 = r + dr, c2 = c + dc;
          if (r2 >= ROWS || c2 >= COLS) continue;
          const a = this.board[r][c], b = this.board[r2][c2];
          if (!this._canSwap(a) || !this._canSwap(b)) continue;
          const isSp = (a.s === 'bomb' || b.s === 'bomb') ||
            ((a.s && a.s !== 'drop') && (b.s && b.s !== 'drop'));
          if (isSp) return { r1: r, c1: c, r2, c2 };
          if (a.s !== 'drop' && b.s !== 'drop' && a.t === b.t) continue;
          this._swapCells(r, c, r2, c2);
          const groups = this.findMatches();
          this._swapCells(r, c, r2, c2);
          if (!groups.length) continue;
          const move = { r1:r, c1:c, r2, c2 };
          if (!preferred) return move;
          const hits = new Set();
          if(this.bottles || this.prop) for(const g of groups) for(const {r,c} of g.cells){
            for(const [y,x] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){
              if(this.board[y]?.[x]?.s==='crate')hits.add(y*COLS+x);
            }
          }
          const value = hits.size*90 + groups.reduce((sum,g) => sum + g.cells.length *
            (preferred.includes(g.t) ? 5 : 1) + (g.cells.length >= 4 ? 5 : 0), 0)
            + (this.dropsRemaining ? this._exitWeight(groups) : 0);
          if (value > rank) { best = move; rank = value; }
        }
      }
    }
    return best;
  }

  _exitWeight(groups) {
    const [dy,dx] = {up:[-1,0],down:[1,0],left:[0,-1],right:[0,1]}[this.gravityDir];
    let score = 0;
    for (const row of this.board) for (const p of row) {
      if (p?.s !== 'drop') continue;
      for (const group of groups) for (const {r,c} of group.cells) {
        if (dy ? c===p.c && (r-p.r)*dy>0 : r===p.r && (c-p.c)*dx>0) score+=18;
      }
    }
    return score;
  }

  mostAbundantColor() {
    const counts = Array(NUM_TYPES).fill(0);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = this.board[r][c];
        if (this._isNormalFruit(cell)) counts[cell.t]++;
      }
    }
    let bestT = 0;
    for (let t = 1; t < NUM_TYPES; t++) if (counts[t] > counts[bestT]) bestT = t;
    return bestT;
  }

  trySwap(r1, c1, r2, c2) {
    if (this.busy || this.gameOver) return false;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
    const a = this.board[r1]?.[c1], b = this.board[r2]?.[c2];
    if (!this._canSwap(a) || !this._canSwap(b)) {
      this.onEvent({ type: 'swap_invalid', r1, c1, r2, c2 });
      return false;
    }

    this.selected = null;
    this.hint = null;
    this.idleMs = 0;

    const isSpecialPair = (a.s === 'bomb' || b.s === 'bomb') ||
      ((a.s && a.s !== 'drop') && (b.s && b.s !== 'drop'));
    this._swapCells(r1, c1, r2, c2);
    const matches = isSpecialPair ? null : this.findMatches();
    const valid = isSpecialPair || (matches && matches.length > 0);

    if (!valid) {
      this.busy = true;
      this.onEvent({ type: 'swap_invalid', r1, c1, r2, c2 });
      this._after(() => {
        this._swapCells(r1, c1, r2, c2);
        this.busy = false;
      }, 115);
      return false;
    }

    this.busy = true;
    this.moves++;
    this.combo = 0;
    this.turnScore = 0;
    this.syrupClearedThisTurn = 0;
    this.onEvent({ type: 'swap_commit', r1, c1, r2, c2, moves: this.moves, isSpecialPair });

    this._after(() => {
      if (isSpecialPair) this._resolveSpecialPair(r1, c1, r2, c2);
      else this._resolveBoardMatches(r2, c2);
    }, 115);
    return true;
  }

  tapSpecial(r, c) {
    if (this.busy || this.gameOver) return false;
    const cell = this.board[r]?.[c];
    if (!cell || !cell.s || cell.s === 'bomb' || cell.s === 'crate' || cell.s === 'drop' || cell.locked) return false;
    this.busy = true;
    this.selected = null;
    this.hint = null;
    this.idleMs = 0;
    this.moves++;
    this.combo = 0;
    this.turnScore = 0;
    this.syrupClearedThisTurn = 0;
    this._executeClear(new Set([r * COLS + c]), [], true, cell.t);
    return true;
  }

  // Konfektes Booster 1: Āmurs (smashes any tile, crate, ice, or chain without spending a move)
  useHammer(r, c) {
    if (this.busy || this.gameOver) return false;
    const cell = this.board[r]?.[c];
    if (!cell || cell.s === 'drop') return false;
    this.busy = true;
    this.selected = null;
    this.hint = null;
    this.idleMs = 0;
    this.combo = 0;
    this.turnScore = 0;
    this.syrupClearedThisTurn = 0;
    if (cell.s === 'crate') cell.hp = 1;
    cell.locked = false;
    this._executeClear(new Set([r * COLS + c]), [], true, Math.max(0, cell.t));
    return true;
  }

  // Konfektes Booster 2: Rentgens (blasts entire horizontal row without spending a move)
  useRowBlast(r, c) {
    if (this.busy || this.gameOver) return false;
    const cell = this.board[r]?.[c];
    if (!cell) return false;
    this.busy = true;
    this.selected = null;
    this.hint = null;
    this.idleMs = 0;
    this.combo = 1;
    this.turnScore = 0;
    this.syrupClearedThisTurn = 0;
    const toClear = new Set();
    for (let x = 0; x < COLS; x++) {
      const p = this.board[r][x];
      if (p && p.s !== 'drop') toClear.add(r * COLS + x);
    }
    const colorIdx = Math.max(0, cell.t % NUM_TYPES);
    this.onEvent({ type: 'beam', axis: 'h', r, c, colorHex: CANDY_TYPES[colorIdx].hex });
    this._executeClear(toClear, [], true, colorIdx);
    return true;
  }

  // Konfektes Booster 3: Roka (free swap any 2 adjacent tiles without spending a move)
  useFreeSwap(r1, c1, r2, c2) {
    if (this.busy || this.gameOver) return false;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return false;
    const a = this.board[r1]?.[c1], b = this.board[r2]?.[c2];
    if (!this._canSwap(a) || !this._canSwap(b)) return false;
    this.selected = null;
    this.hint = null;
    this.idleMs = 0;
    this.busy = true;
    this.combo = 0;
    this.turnScore = 0;
    this.syrupClearedThisTurn = 0;
    const isSpecialPair = (a.s === 'bomb' || b.s === 'bomb') ||
      ((a.s && a.s !== 'drop') && (b.s && b.s !== 'drop'));
    this._swapCells(r1, c1, r2, c2);
    this.onEvent({ type: 'swap_commit', r1, c1, r2, c2, moves: this.moves, isSpecialPair, freeSwap: true });
    this._after(() => {
      if (isSpecialPair) {
        this._resolveSpecialPair(r1, c1, r2, c2);
      } else {
        this._resolveBoardMatches(r2, c2);
      }
    }, 140);
    return true;
  }

  triggerWellClear(targetType = null) {
    if (this.busy || this.gameOver) return false;
    const t = targetType != null ? targetType : this.mostAbundantColor();
    this.busy = true;
    this.selected = null;
    this.hint = null;
    this.idleMs = 0;
    this.combo = 2;
    this.turnScore = 0;
    this.syrupClearedThisTurn = 0;

    const toClear = new Set();
    const positions = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = this.board[r][c];
        if (this._isNormalFruit(p) && p.t === t) {
          toClear.add(r * COLS + c);
          positions.push({ r, c });
        }
      }
    }
    this.onEvent({
      type: 'well_explosion',
      colorIdx: t,
      colorHex: CANDY_TYPES[t].hex,
      positions,
      banner: 'KRĀSU ZIBENS! ⚡',
    });
    this._executeClear(toClear, [], true, t);
    return true;
  }

  _resolveSpecialPair(r1, c1, r2, c2) {
    const a = this.board[r1][c1], b = this.board[r2][c2];
    const toClear = new Set([r1 * COLS + c1, r2 * COLS + c2]);
    let banner = 'MEGA POP!';
    let dominantColor = Math.max(0, b.t % NUM_TYPES);

    if (a.s === 'bomb' && b.s === 'bomb') {
      banner = 'TOTĀLAIS HAOSS!';
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (this.board[r][c] && this.board[r][c].s !== 'drop') toClear.add(r * COLS + c);
      }
    } else if (a.s === 'bomb' || b.s === 'bomb') {
      const other = a.s === 'bomb' ? b : a;
      dominantColor = Math.max(0, other.t % NUM_TYPES);
      banner = 'PRIZMA!';
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const p = this.board[r][c];
          if (this._isNormalFruit(p) && p.t === dominantColor) toClear.add(r * COLS + c);
        }
      }
    } else if ((a.s === 'w' || b.s === 'w') && (a.s === 'h' || a.s === 'v' || b.s === 'h' || b.s === 'v')) {
      banner = 'SUPER KRUSTS!';
      for (let d = -1; d <= 1; d++) {
        for (let i = 0; i < COLS; i++) if (r2 + d >= 0 && r2 + d < ROWS && this.board[r2 + d][i]?.s !== 'drop') toClear.add((r2 + d) * COLS + i);
        for (let i = 0; i < ROWS; i++) if (c2 + d >= 0 && c2 + d < COLS && this.board[i][c2 + d]?.s !== 'drop') toClear.add(i * COLS + (c2 + d));
      }
      this.onEvent({ type: 'beam', axis: 'both', r: r2, c: c2, colorHex: CANDY_TYPES[dominantColor].hex });
    } else if (a.s === 'w' && b.s === 'w') {
      banner = 'DUBULTA BUMBA!';
      for (let r = Math.max(0, r2 - 2); r <= Math.min(ROWS - 1, r2 + 2); r++) {
        for (let c = Math.max(0, c2 - 2); c <= Math.min(COLS - 1, c2 + 2); c++) {
          if (this.board[r][c] && this.board[r][c].s !== 'drop') toClear.add(r * COLS + c);
        }
      }
    } else {
      banner = 'KRUSTA LĀZERS!';
      for (let i = 0; i < COLS; i++) if (this.board[r2][i]?.s !== 'drop') toClear.add(r2 * COLS + i);
      for (let i = 0; i < ROWS; i++) if (this.board[i][c2]?.s !== 'drop') toClear.add(i * COLS + c2);
      this.onEvent({ type: 'beam', axis: 'both', r: r2, c: c2, colorHex: CANDY_TYPES[dominantColor].hex });
    }

    if (a.s === 'bomb' || b.s === 'bomb') {
      const bottle = a.s === 'bomb' ? a : b;
      this.onEvent({type:'prism',r:bottle.r,c:bottle.c,targets:[...toClear].map(k=>({r:Math.floor(k/COLS),c:k%COLS}))});
    }
    this.onEvent({ type: 'special_combo', banner, r: r2, c: c2, colorIdx: dominantColor });
    this._executeClear(toClear, [], true, dominantColor, a.s === 'bomb' || b.s === 'bomb');
  }

  // Spread sticky syrup by 1 tile if player didn't clear any syrup on this move (fair cap of 7!)
  _maybeSpreadSyrup() {
    if (this.syrupClearedThisTurn > 0) return;
    const syrupCells = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.board[r][c]?.syrup) syrupCells.push([r, c]);
      }
    }
    if (!syrupCells.length || syrupCells.length >= 7) return;
    const candidates = [];
    for (const [r, c] of syrupCells) {
      for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nb = this.board[r + dr]?.[c + dc];
        if (nb && this._isNormalFruit(nb) && !nb.syrup && !nb.locked) {
          candidates.push(nb);
        }
      }
    }
    if (candidates.length) {
      const pick = candidates[(this._rand() * candidates.length) | 0];
      pick.syrup = true;
      this.onEvent({ type: 'syrup_spread', r: pick.r, c: pick.c });
    }
  }

  // Collect any Golden Drop-Down Garnish resting at the exit edge of the active gravity direction!
  _checkDropCollections() {
    const collected = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = this.board[r][c];
        if (!p || p.s !== 'drop') continue;
        let atExit = false;
        if (this.gravityDir === 'down') {
          let lastR = r;
          for (let rr = r + 1; rr < ROWS; rr++) if (this._isActive(rr, c)) lastR = rr;
          atExit = lastR === r;
        } else if (this.gravityDir === 'up') {
          let firstR = r;
          for (let rr = r - 1; rr >= 0; rr--) if (this._isActive(rr, c)) firstR = rr;
          atExit = firstR === r;
        } else if (this.gravityDir === 'left') {
          let firstC = c;
          for (let cc = c - 1; cc >= 0; cc--) if (this._isActive(r, cc)) firstC = cc;
          atExit = firstC === c;
        } else if (this.gravityDir === 'right') {
          let lastC = c;
          for (let cc = c + 1; cc < COLS; cc++) if (this._isActive(r, cc)) lastC = cc;
          atExit = lastC === c;
        }
        if (atExit) {
          collected.push({ r, c });
          this.board[r][c] = null;
          this.dropsRemaining = Math.max(0, this.dropsRemaining - 1);
          this.score += 350;
          this.turnScore += 350;
        }
      }
    }
    if (collected.length) {
      this.onEvent({ type: 'drop_collect', cells: collected, points: collected.length * 350 });
      this._applyGravityAndRefill();
      this.onEvent({ type: 'refill', board: this.board });
      return true;
    }
    return false;
  }

  _resolveBoardMatches(pivotR = -1, pivotC = -1) {
    const groups = this.findMatches();
    if (!groups.length) {
      if (this._checkDropCollections()) {
        this._after(() => this._resolveBoardMatches(-1, -1), 240);
        return;
      }
      this._maybeSpreadSyrup();
      if (this.turnScore > this.bestMoveScore) this.bestMoveScore = this.turnScore;
      this.busy = false;
      if (!this.findHintMove()) this._shuffleBoard();
      if (this.movesLimit != null && this.moves >= this.movesLimit) {
        this.gameOver = true;
        this.onEvent({ type: 'daily_complete', score: this.score, maxCombo: this.maxCombo, bestMove: this.bestMoveScore });
      }
      this.onEvent({ type: 'turn_end', score: this.score, combo: this.combo, turnScore: this.turnScore });
      return;
    }

    const toClear = new Set();
    const spawns = [];
    let dominantColor = groups[0].t;
    let madeSpecial = false;

    for (const g of groups) {
      for (const p of g.cells) toClear.add(p.r * COLS + p.c);
      let spType = '';
      if (g.hMax >= 5 || g.vMax >= 5) spType = 'bomb';
      else if (g.hMax >= 3 && g.vMax >= 3) spType = 'w';
      else if (g.hMax === 4) spType = 'v';
      else if (g.vMax === 4) spType = 'h';
      else if (g.hasSq) spType = 'horn';

      if (spType) {
        madeSpecial = true;
        let spot = g.cells.find(p => p.r === pivotR && p.c === pivotC) || g.cells[(g.cells.length / 2) | 0];
        spawns.push({ r: spot.r, c: spot.c, t: g.t, s: spType });
      }
    }

    this._executeClear(toClear, spawns, madeSpecial, dominantColor);
  }

  sodaHeight() {
    return this.bottles ? .082 + .64 * this.opened / this.bottles : 0;
  }

  _executeClear(initialKeys, spawns, isSpecial, dominantColor, bottleSwap = false) {
    this.combo++;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const toClear = new Set(initialKeys);
    // A potion catches up to three ghosts. Bees pollinate neighboring daisies.
    if (this.pollen || this.brew) {
      const targets=[];
      let origin;
      for (const k of initialKeys) {
        const r=Math.floor(k/COLS), c=k%COLS;
        if (this.board[r]?.[c]?.t !== (this.pollen ? 0 : 4)) continue;
        origin={r,c};
        const add=(y,x)=>{
          const key=y*COLS+x;
          if (this.board[y]?.[x]?.t === (this.pollen ? 4 : 1) && !toClear.has(key)) {
            targets.push({r:y,c:x});
            toClear.add(key);
          }
        };
        if (this.pollen) {
          add(r-1,c); add(r+1,c); add(r,c-1); add(r,c+1);
        } else {
          for(let j=0;j<ROWS*COLS && targets.length<3;j++) add(Math.floor(j/COLS),j%COLS);
          break;
        }
      }
      if(targets.length)this.onEvent({type:'prism',...origin,targets});
    }
    const queue = [...toClear];
    const processedSpecial = new Set();

    while (queue.length) {
      const k = queue.shift();
      if (processedSpecial.has(k)) continue;
      const r = (k / COLS) | 0;
      const c = k % COLS;
      const cell = this.board[r]?.[c];
      if (!cell || cell.s === 'drop') continue;
      // Let a blast ignite another launcher. Only queue each launcher once.
      if (this.prop==='rocket' || this.prop==='press') {
        for(const [y,x] of [[r-1,c],[r+1,c],[r,c-1],[r,c+1]]){
          const key=y*COLS+x;
          if(this.board[y]?.[x]?.art===this.prop && !toClear.has(key)){
            toClear.add(key); queue.push(key);
          }
        }
      }
      if (!cell.s) continue;
      const axis=cell.art==='rocket'?'v':cell.art==='press'?'h':cell.s;
      if(axis==='crate')continue;
      processedSpecial.add(k);

      if (axis === 'h') {
        for (let i = 0; i < COLS; i++) {
          if (this.board[r][i]?.s === 'drop') continue;
          const nk = r * COLS + i;
          if (!toClear.has(nk)) { toClear.add(nk); queue.push(nk); }
        }
        this.onEvent({ type: 'beam', axis: 'h', r, c, colorHex: CANDY_TYPES[cell.t % NUM_TYPES].hex });
      } else if (axis === 'v') {
        for (let i = 0; i < ROWS; i++) {
          if (this.board[i][c]?.s === 'drop') continue;
          const nk = i * COLS + c;
          if (!toClear.has(nk)) { toClear.add(nk); queue.push(nk); }
        }
        this.onEvent({ type: 'beam', axis: 'v', r, c, colorHex: CANDY_TYPES[cell.t % NUM_TYPES].hex });
      } else if (cell.s === 'w') {
        for (let rr = Math.max(0, r - 1); rr <= Math.min(ROWS - 1, r + 1); rr++) {
          for (let cc = Math.max(0, c - 1); cc <= Math.min(COLS - 1, c + 1); cc++) {
            if (this.board[rr][cc]?.s === 'drop') continue;
            const nk = rr * COLS + cc;
            if (!toClear.has(nk)) { toClear.add(nk); queue.push(nk); }
          }
        }
      } else if (cell.s === 'horn') {
        for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const rr = r + dr, cc = c + dc;
          if (this._isActive(rr, cc) && this.board[rr][cc]?.s !== 'drop') {
            const nk = rr * COLS + cc;
            if (!toClear.has(nk)) { toClear.add(nk); queue.push(nk); }
          }
        }
        for (let z = 0; z < 2; z++) {
          const rr = (this._rand() * ROWS) | 0;
          const cc = (this._rand() * COLS) | 0;
          if (this._isActive(rr, cc) && this.board[rr][cc]?.s !== 'drop') {
            const nk = rr * COLS + cc;
            if (!toClear.has(nk)) { toClear.add(nk); queue.push(nk); }
          }
        }
      } else if (cell.s === 'bomb' && !bottleSwap) {
        const targetT = this.mostAbundantColor();
        for (let rr = 0; rr < ROWS; rr++) {
          for (let cc = 0; cc < COLS; cc++) {
            if (this._isNormalFruit(this.board[rr][cc]) && this.board[rr][cc].t === targetT) {
              const nk = rr * COLS + cc;
              if (!toClear.has(nk)) { toClear.add(nk); queue.push(nk); }
            }
          }
        }
      }
    }

    const cleared = [];
    const shatteredIce = [];
    const brokenCrates = [];
    const unlockedLocks = [];
    const iceSeen = new Set();
    const crateSeen = new Set();

    for (const k of toClear) {
      const r = (k / COLS) | 0;
      const c = k % COLS;
      const cell = this.board[r]?.[c];
      if (!cell || cell.s === 'drop') continue;

      if (cell.s === 'crate') {
        if (!crateSeen.has(k)) {
          crateSeen.add(k);
          cell.hp = Math.max(0, (cell.hp || 1) - 1);
          brokenCrates.push({ r, c, destroyed: cell.hp === 0 });
          if (cell.hp === 0) this.board[r][c] = null;
        }
        continue;
      }

      if (cell.locked) {
        // Matching a locked fruit breaks its chain first (and counts toward progress!)
        cell.locked = false;
        unlockedLocks.push({ r, c });
        cleared.push({ id: cell.id, r, c, t: cell.t, s: cell.s });
        this.board[r][c] = null;
      } else {
        if (cell.syrup) {
          cell.syrup = false;
          this.syrupClearedThisTurn++;
        }
        if (cell.ice > 0 && !iceSeen.has(k)) {
          iceSeen.add(k);
          shatteredIce.push({ r, c });
        }
        cleared.push({ id: cell.id, r, c, t: cell.t, s: cell.s });
        this.board[r][c] = null;
      }

      // Adjacent splash damages Ice Cubes AND Wooden Crates!
      for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nr = r + dr, nc = c + dc;
        const nk = nr * COLS + nc;
        const nb = this.board[nr]?.[nc];
        if (!nb) continue;
        if (nb.s === 'crate' && !crateSeen.has(nk)) {
          crateSeen.add(nk);
          nb.hp = Math.max(0, (nb.hp || 1) - 1);
          brokenCrates.push({ r: nr, c: nc, destroyed: nb.hp === 0 });
          if (nb.hp === 0) this.board[nr][nc] = null;
        } else if (nb.ice > 0 && !toClear.has(nk) && !iceSeen.has(nk)) {
          nb.ice = Math.max(0, nb.ice - 1);
          iceSeen.add(nk);
          shatteredIce.push({ r: nr, c: nc });
        }
      }
    }

    for (const sp of spawns) {
      if (!this._isActive(sp.r, sp.c)) continue;
      this.board[sp.r][sp.c] = this._makePiece(sp.t, sp.s, sp.r, sp.c, 0);
      this.board[sp.r][sp.c].scaleX = 1.35;
      this.board[sp.r][sp.c].scaleY = 1.35;
      this.board[sp.r][sp.c].scaleZ = 1.35;
    }

    const waterline = ROWS*(1-this.sodaHeight());
    const underwater = cleared.filter(p=>p.r+.5 >= waterline).length;
    const mult = 1 + (this.combo - 1) * 0.55;
    const bonusPts = underwater*15 + shatteredIce.length * 150 + brokenCrates.length * 180 + unlockedLocks.length * 160;
    const pts = Math.round(cleared.length * 45 * mult + (isSpecial ? 180 : 0) + bonusPts);
    this.score += pts;
    this.turnScore += pts;

    if (shatteredIce.length) {
      this.onEvent({ type: 'ice_shatter', cells: shatteredIce, points: shatteredIce.length * 150 });
    }
    if (brokenCrates.length) {
      if(this.bottles) this.opened+=brokenCrates.length;
      this.onEvent({type:this.bottles?'bottle_open':'crate_break', cells:brokenCrates, points:brokenCrates.length*180});
    }
    if (unlockedLocks.length) {
      this.onEvent({ type: 'lock_break', cells: unlockedLocks, points: unlockedLocks.length * 160 });
    }

    const domIdx = Math.max(0, dominantColor % NUM_TYPES);
    this.onEvent({
      type: 'clear', underwater,
      harvest: this.prop ? {id:this.prop,count:brokenCrates.filter(x=>x.destroyed).length} : null,
      cleared,
      spawns,
      combo: this.combo,
      points: pts,
      score: this.score,
      isSpecial,
      dominantColor: domIdx,
      colorHex: CANDY_TYPES[domIdx].hex,
    });

    // Apply 4-way gravity & refill respecting cutout holes and immovable crates!
    this._after(() => {
      this._applyGravityAndRefill();
      this.onEvent({ type: 'refill', board: this.board });

      this._after(() => {
        this._resolveBoardMatches(-1, -1);
      }, 205);
    }, this.bottles && brokenCrates.length ? 300 : 110);
  }

  // Collapse a single ordered 1D line of coordinates [exit -> entry], skipping inactive cutouts & anchored crates!
  _collapseLine(coords) {
    if (this.portalMode && !this.dropsRemaining) {
      // Refill through holes from the next island in this lane.
      coords = coords.filter(({r,c}) => this._isActive(r,c));
    }
    const segStart = [];
    // Split line into contiguous movable segments bounded by cutouts or immovable crates/locks
    let seg = [];
    const flushSeg = () => {
      if (!seg.length) return;
      segStart.push(seg);
      seg = [];
    };

    for (const pt of coords) {
      if (!this._isActive(pt.r, pt.c)) {
        flushSeg();
        continue;
      }
      const p = this.board[pt.r][pt.c];
      if (p && (p.s === 'crate' || p.locked)) {
        flushSeg();
        continue;
      }
      seg.push(pt);
    }
    flushSeg();

    // If portalMode or top-most segment is at entry, refill all empty slots cleanly (every segment refills so crates never leave permanent empty voids!)
    for (const s of segStart) {
      let writeIdx = 0;
      for (let i = 0; i < s.length; i++) {
        const { r, c } = s[i];
        const p = this.board[r][c];
        if (p) {
          if (i !== writeIdx) {
            const dst = s[writeIdx];
            this.board[dst.r][dst.c] = p;
            this.board[r][c] = null;
            p.r = dst.r;
            p.c = dst.c;
          }
          writeIdx++;
        }
      }
      let dropIdx = 1;
      for (let i = writeIdx; i < s.length; i++) {
        const dst = s[i];
        const offset = -(s.length - writeIdx + dropIdx * 0.35);
        this.board[dst.r][dst.c] = this._makePiece(this._randType(), '', dst.r, dst.c, offset);
        dropIdx++;
      }
    }
  }

  _applyGravityAndRefill() {
    if (this.gravityDir === 'down') {
      for (let c = 0; c < COLS; c++) {
        const line = [];
        for (let r = ROWS - 1; r >= 0; r--) line.push({ r, c });
        this._collapseLine(line);
      }
    } else if (this.gravityDir === 'up') {
      for (let c = 0; c < COLS; c++) {
        const line = [];
        for (let r = 0; r < ROWS; r++) line.push({ r, c });
        this._collapseLine(line);
      }
    } else if (this.gravityDir === 'left') {
      for (let r = 0; r < ROWS; r++) {
        const line = [];
        for (let c = 0; c < COLS; c++) line.push({ r, c });
        this._collapseLine(line);
      }
    } else if (this.gravityDir === 'right') {
      for (let r = 0; r < ROWS; r++) {
        const line = [];
        for (let c = COLS - 1; c >= 0; c--) line.push({ r, c });
        this._collapseLine(line);
      }
    }
  }

  _shuffleBoard() {
    const slots = [];
    const movable = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = this.board[r][c];
        if (p && this._isNormalFruit(p) && !p.locked) {
          slots.push([r, c]);
          movable.push(p);
        }
      }
    }
    const original = movable.slice();
    let ready = false;
    for (let g = 0; g < 18; g++) {
      for (let i = movable.length - 1; i > 0; i--) {
        const j = (this._rand() * (i + 1)) | 0;
        [movable[i], movable[j]] = [movable[j], movable[i]];
      }
      for (let i = 0; i < slots.length; i++) {
        const [r, c] = slots[i];
        const p = movable[i];
        p.r = r;
        p.c = c;
        this.board[r][c] = p;
      }
      if (!this.findMatches().length && this.findHintMove()) { ready = true; break; }
    }
    if (!ready) {
      // Restore the settled layout and supply a playable pair on a constrained board.
      original.forEach((p,i) => {
        const [r,c] = slots[i];
        this.board[r][c] = p;
        p.r = r; p.c = c;
      });
      for (const a of original) {
        const b = [[1,0],[0,1],[-1,0],[0,-1]].map(([dr,dc]) => this.board[a.r+dr]?.[a.c+dc])
          .find(p => this._isNormalFruit(p) && !p.locked);
        if (b) { a.s = 'h'; b.s = 'v'; break; }
      }
    }
    this.onEvent({ type: 'shuffle' });
  }
}
