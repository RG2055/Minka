/* BOSS ENGINE 3.0 — Tactical Encounter Director
 * Engine-independent, zero-dependency, deterministic FSM + Utility AI + Attack Token Arbiter.
 * Runs identically in Node.js (headless 10,000-run Balance Lab) and in browser (mk-bubble.js).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MinkaBossEngine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ── Deterministic Seeded PRNG (mulberry32) ── */
  function createRng(seed) {
    var a = (seed >>> 0) || 1;
    return function next() {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── Finite State Machine States ── */
  var BOSS_STATES = Object.freeze({
    IDLE: 'IDLE',
    TELEGRAPH_WINDUP: 'TELEGRAPH_WINDUP',
    EXECUTE: 'EXECUTE',
    RECOVERY: 'RECOVERY',
    STAGGER: 'STAGGER',
    PHASE_TRANSITION: 'PHASE_TRANSITION',
    FINISHER_VULNERABLE: 'FINISHER_VULNERABLE',
    DEFEATED: 'DEFEATED'
  });

  var STATE_LABELS_LV = Object.freeze({
    IDLE: 'Vēro',
    TELEGRAPH_WINDUP: 'Uzlādējas',
    EXECUTE: 'Uzbrūk!',
    RECOVERY: 'Atvērts ×1.25',
    STAGGER: 'Apmulsis ×1.5',
    PHASE_TRANSITION: 'Fāzes maiņa!',
    FINISHER_VULNERABLE: 'PĒDĒJAIS SITIENS!',
    DEFEATED: 'Sakauts'
  });

  /* ── Attack Token Arbiter (prevents overlapping boss / hazard / creature chaos) ── */
  function AttackTokenArbiter() {
    this.tokens = 1;
    this.holder = null;
  }
  AttackTokenArbiter.prototype.beginTurn = function () {
    this.tokens = 1;
    this.holder = null;
  };
  AttackTokenArbiter.prototype.request = function (actor) {
    if (this.tokens <= 0) return false;
    this.tokens--;
    this.holder = actor;
    return true;
  };

  /* ── Target Picking Helpers (pure, deterministic using bossRng only) ── */
  function pickExposedTargets(board, count, rng, filterFn) {
    var list = (board.exposedColorCells || []).filter(function (cell) {
      return !filterFn || filterFn(cell);
    });
    if (!list.length) list = (board.colorCells || []).filter(function (c) { return !filterFn || filterFn(c); });
    var pool = list.slice();
    var out = [];
    while (out.length < count && pool.length) {
      var idx = Math.floor(rng() * pool.length);
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  function pickColumns(board, count, rng) {
    var cols = [];
    var buckets = {};
    (board.exposedColorCells || board.colorCells || []).forEach(function (c) {
      if (!buckets[c.c]) buckets[c.c] = [];
      buckets[c.c].push(c);
    });
    var keys = Object.keys(buckets).map(Number).filter(function (k) { return buckets[k].length >= 1; });
    while (cols.length < count && keys.length) {
      var idx = Math.floor(rng() * keys.length);
      var colId = keys.splice(idx, 1)[0];
      var cells = buckets[colId];
      // Prefer lowest exposed cell in column so player can actually reach & counter it!
      cells.sort(function (a, b) { return b.r - a.r; });
      cols.push({ col: colId, weakNode: cells[0], cells: cells.slice(0, 3) });
    }
    return cols;
  }

  /* ── Pilot Boss #1: ESPRESO MILZIS (Tempo & Overheat Control) ── */
  /* Strategic identity:
   *  - Over-Extraction Heat Gauge (0..100). Every attack raises Heat (+24..+35).
   *  - At 100 Heat -> enters HYPER-BREW (faster windups, takes 1.4x damage!) for 3 turns, then cools to 30.
   *  - Foam Spill Redirect: Pressurized Espresso Pod lands with 2-turn fuse on an exposed bubble.
   *    Popping it before detonation blasts scalding foam back (+1500 dmg + instant STAGGER!).
   *  - Double-Shot Barrage (rare signature): Telegraphs 2 columns; popping either marked weak node reflects the 2nd shot (+1800 dmg + STAGGER!).
   *  - Steam Vent Toss: Fair flank pressure (2 existing-color bubbles) + cools Heat slightly; high utility when player hugs walls or boss wants to reset tempo.
   */
  var ESPRESO_MILZIS_DEF = {
    id: 'espresso',
    bossLv: 10,
    name: 'Espreso Milzis',
    acc: 'Espreso Milzi',
    fem: false,
    img: 'boss-espresso',
    maxHp: 35000,
    shotsTarget: 19,
    meterLabel: 'Karsējums',
    meterMax: 100,
    phaseLabel: 'HIPER-KAFIJA ×1.4',
    getPhaseDamageMult: function (brain) {
      return brain.phaseActiveTurns > 0 ? 1.4 : 1.0;
    },
    onMeterTick: function (brain, outEvents) {
      if (brain.phaseActiveTurns > 0) {
        brain.phaseActiveTurns--;
        if (brain.phaseActiveTurns <= 0) {
          brain.meter = 25;
          outEvents.push({ type: 'BOSS_PHASE_ENDED', bossId: 'espresso', meter: brain.meter });
        }
      } else if (brain.meter >= 100) {
        brain.meter = 100;
        brain.phaseActiveTurns = 3;
        brain.state = BOSS_STATES.PHASE_TRANSITION;
        brain.stateTurnsLeft = 1;
        outEvents.push({
          type: 'BOSS_PHASE_TRIGGERED',
          bossId: 'espresso',
          phaseName: 'HIPER-KAFIJA',
          hint: 'Pārkarsis! Saņem ×1.4 bojājumus!',
          duration: 3
        });
      }
    },
    moves: [
      {
        id: 'espresso_pod',
        name: 'Espreso Kapsula',
        tags: ['counterplay', 'hazard'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'FOAM_REDIRECT',
        counterplayHint: 'Pārspridzini kapsulu pirms sprādziena!',
        scoreUtility: function (brain, board, adapt) {
          if (board.activePods >= 2) return 0.20;
          var base = 0.74;
          if (adapt.missRate >= 0.4 || board.shotsLeft <= 6) base += 0.22;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'espresso_pod',
            kind: 'pod',
            targets: t,
            weakNodes: t,
            reflectDamage: 2400,
            label: 'Espreso Kapsula',
            counterHint: 'Trāpi zaļgani-zelta kapsulai!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 26);
          return {
            action: 'SPAWN_POD',
            targets: intent.targets.slice(0, 1),
            fuseTurns: 2,
            reflectDamage: 2400,
            heatGain: 26,
            callout: 'ESPRESO KAPSULA!'
          };
        }
      },
      {
        id: 'double_shot_barrage',
        name: 'Dubultā Espreso Zalve',
        tags: ['signature', 'counterplay'],
        windupTurns: 2,
        recoveryTurns: 1,
        counterplayType: 'COLUMN_REFLECT',
        counterplayHint: 'Notīri vienu no mērķiem, lai atstarotu!',
        scoreUtility: function (brain, board, adapt) {
          if (brain.turn < 2) return 0.25;
          var base = 0.72;
          if (brain.phaseActiveTurns > 0) base += 0.22;
          if (adapt.avgCombo >= 4.0) base += 0.14;
          if (board.shotsLeft <= 6) base += 0.14;
          return base;
        },
        planTargets: function (board, rng) {
          var cols = pickColumns(board, 2, rng);
          var weak = cols.map(function (c) { return c.weakNode; });
          var allT = [];
          cols.forEach(function (c) { c.cells.forEach(function (x) { allT.push(x); }); });
          return {
            moveId: 'double_shot_barrage',
            kind: 'barrage',
            targets: allT,
            weakNodes: weak,
            columns: cols.map(function (c) { return c.col; }),
            reflectDamage: 2600,
            label: 'Dubultā Zalve',
            counterHint: 'Pārspridzini mērķi, lai atstarotu!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 34);
          return {
            action: 'ROCK_AND_TOSS',
            rockTargets: intent.weakNodes.slice(0, 1),
            tossCount: 2,
            heatGain: 34,
            callout: 'DUBULTĀ ZALVE!'
          };
        }
      },
      {
        id: 'steam_flank_press',
        name: 'Tvaika Sānu Spiediens',
        tags: ['board_pressure', 'flank'],
        windupTurns: 1,
        recoveryTurns: 0,
        counterplayType: 'WEAK_INTERRUPT',
        counterplayHint: 'Trāpi spīdošajam burbulim!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.72;
          base += Math.min(0.20, adapt.bankRate * 0.35);
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) {
            return !c.hasHazard && (c.c <= 6 || c.c >= (board.cols || 20) - 7);
          });
          if (!t.length) t = pickExposedTargets(board, 2, rng);
          return {
            moveId: 'steam_flank_press',
            kind: 'flank',
            targets: t,
            weakNodes: t,
            reflectDamage: 1800,
            label: 'Tvaika Spiediens',
            counterHint: 'Pārtrauc ar trāpījumu mērķī!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 22);
          return {
            action: 'TOSS_FAIR_BUBBLES',
            tossCount: 2,
            preferFlanks: true,
            heatGain: 22,
            callout: 'TVAIKA SPIEDIENS!'
          };
        }
      },
      {
        id: 'roast_vent_cool',
        name: 'Grauzdējuma Šļakata',
        tags: ['tempo', 'counterplay'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'FOAM_REDIRECT',
        counterplayHint: 'Pārspridzini mērķi pirms šļakatas!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.70;
          if (brain.meter >= 50 && brain.phaseActiveTurns <= 0) base += 0.16;
          if (adapt.boosterRate >= 0.20) base += 0.12;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'roast_vent_cool',
            kind: 'roast',
            targets: t,
            weakNodes: t,
            reflectDamage: 2200,
            label: 'Grauzdējuma Šļakata',
            counterHint: 'Notīri mērķi pirms izšaušanas!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 28);
          return {
            action: 'SPAWN_POD_AND_ROCK',
            podTargets: intent.targets.slice(0, 1),
            rockTargets: intent.targets.slice(1, 2),
            fuseTurns: 2,
            reflectDamage: 2400,
            heatGain: 28,
            callout: 'GRAUZDĒJUMA ŠĻAKATA!'
          };
        }
      }
    ]
  };

  /* ── Boss #2: ŽELEJAS KARALIENE (Structural Elasticity & Anchor Control) ── */
  var ZELEJAS_KARALIENE_DEF = {
    id: 'jelly',
    bossLv: 25,
    name: 'Želejas Karaliene',
    acc: 'Želejas Karalieni',
    fem: true,
    img: 'boss-jelly',
    maxHp: 40000,
    shotsTarget: 20,
    meterLabel: 'Želejas Tīkls',
    meterMax: 100,
    phaseLabel: 'KARALISKĀ ŽELEJA ×1.35',
    getPhaseDamageMult: function (brain) {
      return brain.phaseActiveTurns > 0 ? 1.35 : 1.0;
    },
    onMeterTick: function (brain, outEvents) {
      if (brain.phaseActiveTurns > 0) {
        brain.phaseActiveTurns--;
        if (brain.phaseActiveTurns <= 0) {
          brain.meter = 20;
          outEvents.push({ type: 'BOSS_PHASE_ENDED', bossId: 'jelly', meter: brain.meter });
        }
      } else if (brain.meter >= 100) {
        brain.meter = 100;
        brain.phaseActiveTurns = 3;
        brain.state = BOSS_STATES.PHASE_TRANSITION;
        brain.stateTurnsLeft = 1;
        outEvents.push({
          type: 'BOSS_PHASE_TRIGGERED',
          bossId: 'jelly',
          phaseName: 'KARALISKĀ ŽELEJA',
          hint: 'Pārrauj rozā Enkuru, lai nogāztu visu tīklu!',
          duration: 3
        });
      }
    },
    moves: [
      {
        id: 'anchor_web',
        name: 'Želejas Enkurs',
        tags: ['counterplay', 'hazard'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'ELASTIC_SNAPBACK',
        counterplayHint: 'Pārrauj spīdošo rozā Enkuru!',
        scoreUtility: function (brain, board, adapt) {
          if (board.activeAnchors >= 2) return 0.22;
          var base = 0.76;
          if (adapt.avgCombo >= 3.8 || board.shotsLeft <= 6) base += 0.16;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 3, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'anchor_web',
            kind: 'anchor',
            targets: t,
            weakNodes: t.slice(0, 2),
            reflectDamage: 2400,
            label: 'Želejas Enkurs',
            counterHint: 'Pārrauj rozā Enkuru atsitienam!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 26);
          return {
            action: 'SPAWN_JELLY_WEB',
            anchorTargets: intent.targets.slice(0, 1),
            jellyTargets: intent.targets.slice(1, 3),
            reflectDamage: 2400,
            callout: 'ŽELEJAS ENKURS!'
          };
        }
      },
      {
        id: 'royal_jelly_flood',
        name: 'Karaliskais Plūds',
        tags: ['signature', 'counterplay'],
        windupTurns: 2,
        recoveryTurns: 1,
        counterplayType: 'ELASTIC_SNAPBACK',
        counterplayHint: 'Pārrauj vienu no Enkuriem!',
        scoreUtility: function (brain, board, adapt) {
          if (brain.turn < 2) return 0.25;
          var base = 0.72;
          if (brain.phaseActiveTurns > 0) base += 0.20;
          if (adapt.missRate >= 0.35) base += 0.14;
          return base;
        },
        planTargets: function (board, rng) {
          var cols = pickColumns(board, 2, rng);
          var weak = cols.map(function (c) { return c.weakNode; });
          var allT = [];
          cols.forEach(function (c) { c.cells.forEach(function (x) { allT.push(x); }); });
          return {
            moveId: 'royal_jelly_flood',
            kind: 'flood',
            targets: allT,
            weakNodes: weak,
            reflectDamage: 2600,
            label: 'Karaliskais Plūds',
            counterHint: 'Pārrauj Enkuru pirms želejas viļņa!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 34);
          return {
            action: 'SPAWN_JELLY_WEB',
            anchorTargets: intent.weakNodes.slice(0, 2),
            jellyTargets: intent.targets.slice(0, 2),
            reflectDamage: 2500,
            callout: 'KARALISKAIS PLŪDS!'
          };
        }
      },
      {
        id: 'elastic_snare',
        name: 'Elastīgā Cilpa',
        tags: ['board_pressure', 'flank'],
        windupTurns: 1,
        recoveryTurns: 0,
        counterplayType: 'WEAK_INTERRUPT',
        counterplayHint: 'Trāpi sānu mērķim!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.71;
          base += Math.min(0.20, adapt.bankRate * 0.35);
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) {
            return !c.hasHazard && (c.c <= 6 || c.c >= (board.cols || 20) - 7);
          });
          if (!t.length) t = pickExposedTargets(board, 2, rng);
          return {
            moveId: 'elastic_snare',
            kind: 'flank',
            targets: t,
            weakNodes: t,
            reflectDamage: 1900,
            label: 'Elastīgā Cilpa',
            counterHint: 'Pārtrauc ar trāpījumu malā!'
          };
        },
        execute: function (brain) {
          brain.meter = Math.min(100, brain.meter + 22);
          return {
            action: 'TOSS_FAIR_BUBBLES',
            tossCount: 2,
            preferFlanks: true,
            callout: 'ELASTĪGĀ CILPA!'
          };
        }
      },
      {
        id: 'sugar_rebound',
        name: 'Sīrupa Atsitiens',
        tags: ['tempo', 'counterplay'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'ELASTIC_SNAPBACK',
        counterplayHint: 'Pārspridzini Enkura burbuli!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.70;
          if (brain.meter >= 50) base += 0.14;
          if (adapt.boosterRate >= 0.2) base += 0.12;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'sugar_rebound',
            kind: 'anchor',
            targets: t,
            weakNodes: t,
            reflectDamage: 2200,
            label: 'Sīrupa Atsitiens',
            counterHint: 'Pārrauj Enkuru pirms izšaušanas!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 26);
          return {
            action: 'SPAWN_JELLY_WEB',
            anchorTargets: intent.targets.slice(0, 1),
            jellyTargets: intent.targets.slice(1, 2),
            reflectDamage: 2300,
            callout: 'SĪRUPA ATSITIENS!'
          };
        }
      }
    ]
  };

  /* ── Boss #3: KARAMEĻU PŪĶĒNS (Thermal Fuse & Chain Reactions) ── */
  var KARAMELU_PUKENS_DEF = {
    id: 'dragon',
    bossLv: 40,
    name: 'Karameļu Pūķēns',
    acc: 'Karameļu Pūķēnu',
    fem: false,
    img: 'boss-dragon',
    maxHp: 41000,
    shotsTarget: 22,
    meterLabel: 'Karstums',
    meterMax: 100,
    phaseLabel: 'PŪĶA KRĀSNS ×1.35',
    getPhaseDamageMult: function (brain) {
      return brain.phaseActiveTurns > 0 ? 1.35 : 1.0;
    },
    onMeterTick: function (brain, outEvents) {
      if (brain.phaseActiveTurns > 0) {
        brain.phaseActiveTurns--;
        if (brain.phaseActiveTurns <= 0) {
          brain.meter = 25;
          outEvents.push({ type: 'BOSS_PHASE_ENDED', bossId: 'dragon', meter: brain.meter });
        }
      } else if (brain.meter >= 100) {
        brain.meter = 100;
        brain.phaseActiveTurns = 3;
        brain.state = BOSS_STATES.PHASE_TRANSITION;
        brain.stateTurnsLeft = 1;
        outEvents.push({
          type: 'BOSS_PHASE_TRIGGERED',
          bossId: 'dragon',
          phaseName: 'PŪĶA KRĀSNS',
          hint: 'Pārspridzini Uguns ogli, lai atstarotu pūķēnam!',
          duration: 3
        });
      }
    },
    moves: [
      {
        id: 'molten_crust',
        name: 'Kausētā Karamele',
        tags: ['counterplay', 'hazard'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'THERMAL_DETONATION',
        counterplayHint: 'Pārspridzini kvēlošo Ogli 1. gājienā!',
        scoreUtility: function (brain, board, adapt) {
          if (board.activeEmbers >= 2) return 0.22;
          var base = 0.76;
          if (adapt.missRate >= 0.35 || board.shotsLeft <= 6) base += 0.18;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'molten_crust',
            kind: 'ember',
            targets: t,
            weakNodes: t,
            reflectDamage: 2400,
            label: 'Kausētā Karamele',
            counterHint: 'Atstaro kvēlošo karameļu Ogli!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 26);
          return {
            action: 'SPAWN_EMBERS',
            targets: intent.targets.slice(0, 1),
            fuseTurns: 2,
            reflectDamage: 2400,
            callout: 'KAUSĒTĀ KARAMELE!'
          };
        }
      },
      {
        id: 'caramel_sweep',
        name: 'Karameļu Elpa',
        tags: ['signature', 'counterplay'],
        windupTurns: 2,
        recoveryTurns: 1,
        counterplayType: 'THERMAL_DETONATION',
        counterplayHint: 'Pārspridzini priekšējo Ogli, lai apgrieztu ķēdi!',
        scoreUtility: function (brain, board, adapt) {
          if (brain.turn < 2) return 0.24;
          var base = 0.73;
          if (brain.phaseActiveTurns > 0) base += 0.20;
          if (adapt.avgCombo >= 4.0) base += 0.14;
          return base;
        },
        planTargets: function (board, rng) {
          var cols = pickColumns(board, 2, rng);
          var weak = cols.map(function (c) { return c.weakNode; });
          var allT = [];
          cols.forEach(function (c) { c.cells.forEach(function (x) { allT.push(x); }); });
          return {
            moveId: 'caramel_sweep',
            kind: 'sweep',
            targets: allT,
            weakNodes: weak,
            reflectDamage: 2700,
            label: 'Karameļu Elpa',
            counterHint: 'Apgriez liesmu ķēdi ar trāpījumu!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 34);
          return {
            action: 'SPAWN_EMBERS',
            targets: intent.weakNodes.slice(0, 2),
            fuseTurns: 2,
            reflectDamage: 2600,
            callout: 'KARAMEĻU ELPA!'
          };
        }
      },
      {
        id: 'ember_barrage',
        name: 'Dzirksteļu Krusa',
        tags: ['board_pressure', 'flank'],
        windupTurns: 1,
        recoveryTurns: 0,
        counterplayType: 'WEAK_INTERRUPT',
        counterplayHint: 'Trāpi sānu mērķim!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.71;
          base += Math.min(0.20, adapt.bankRate * 0.35);
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) {
            return !c.hasHazard && (c.c <= 6 || c.c >= (board.cols || 20) - 7);
          });
          if (!t.length) t = pickExposedTargets(board, 2, rng);
          return {
            moveId: 'ember_barrage',
            kind: 'flank',
            targets: t,
            weakNodes: t,
            reflectDamage: 1950,
            label: 'Dzirksteļu Krusa',
            counterHint: 'Pārtrauc ar trāpījumu malā!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 22);
          return {
            action: 'SPAWN_EMBERS',
            targets: intent.targets.slice(0, 1),
            fuseTurns: 2,
            tossCount: 1,
            reflectDamage: 2200,
            callout: 'DZIRKSTEĻU KRUSA!'
          };
        }
      },
      {
        id: 'toffee_flare',
        name: 'Īrisa Uzliesmojums',
        tags: ['tempo', 'counterplay'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'THERMAL_DETONATION',
        counterplayHint: 'Pārspridzini kvēlošo mērķi!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.70;
          if (brain.meter >= 50) base += 0.14;
          if (adapt.boosterRate >= 0.2) base += 0.12;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'toffee_flare',
            kind: 'ember',
            targets: t,
            weakNodes: t,
            reflectDamage: 2300,
            label: 'Īrisa Uzliesmojums',
            counterHint: 'Atstaro liesmu atpakaļ!'
          };
        },
        execute: function (brain) {
          brain.meter = Math.min(100, brain.meter + 28);
          return {
            action: 'TOSS_FAIR_BUBBLES',
            tossCount: 2,
            preferFlanks: false,
            callout: 'ĪRISA UZLIESMOJUMS!'
          };
        }
      }
    ]
  };

  /* ── Boss #4: LEDUS KARALIS (Line-of-Sight & Prism Bank-Shot Geometry) ── */
  var LEDUS_KARALIS_DEF = {
    id: 'ice',
    bossLv: 50,
    name: 'Ledus Karalis',
    acc: 'Ledus Karali',
    fem: false,
    img: 'boss-ice',
    maxHp: 43000,
    shotsTarget: 22,
    meterLabel: 'Prizmas',
    meterMax: 100,
    phaseLabel: 'KRISTĀLA VIĻŅI ×1.35',
    getPhaseDamageMult: function (brain) {
      return brain.phaseActiveTurns > 0 ? 1.35 : 1.0;
    },
    onMeterTick: function (brain, outEvents) {
      if (brain.phaseActiveTurns > 0) {
        brain.phaseActiveTurns--;
        if (brain.phaseActiveTurns <= 0) {
          brain.meter = 20;
          outEvents.push({ type: 'BOSS_PHASE_ENDED', bossId: 'ice', meter: brain.meter });
        }
      } else if (brain.meter >= 100) {
        brain.meter = 100;
        brain.phaseActiveTurns = 3;
        brain.state = BOSS_STATES.PHASE_TRANSITION;
        brain.stateTurnsLeft = 1;
        outEvents.push({
          type: 'BOSS_PHASE_TRIGGERED',
          bossId: 'ice',
          phaseName: 'KRISTĀLA VIĻŅI',
          hint: 'Atstaro šāvienu pret Ledus Prizmu, lai satriektu bruņas!',
          duration: 3
        });
      }
    },
    moves: [
      {
        id: 'prism_formation',
        name: 'Ledus Prizmas',
        tags: ['counterplay', 'hazard'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'PRISM_BANK_SHOT',
        counterplayHint: 'Atstaro šāvienu pret Ledus Prizmu!',
        scoreUtility: function (brain, board, adapt) {
          if (board.activePrisms >= 3) return 0.22;
          var base = 0.77;
          if (adapt.missRate >= 0.35 || board.shotsLeft <= 6) base += 0.16;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard && c.c >= 3 && c.c <= (board.cols || 20) - 4; });
          if (!t.length) t = pickExposedTargets(board, 2, rng);
          return {
            moveId: 'prism_formation',
            kind: 'prism',
            targets: t,
            weakNodes: t,
            reflectDamage: 2450,
            label: 'Ledus Prizmas',
            counterHint: 'Rikošets pret Prizmu = Ledus Šķēps!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 26);
          return {
            action: 'SPAWN_PRISMS',
            targets: intent.targets.slice(0, 2),
            callout: 'LEDUS PRIZMAS!'
          };
        }
      },
      {
        id: 'absolute_zero_gust',
        name: 'Absolūtās Nulles Brāzma',
        tags: ['signature', 'counterplay'],
        windupTurns: 2,
        recoveryTurns: 1,
        counterplayType: 'PRISM_BANK_SHOT',
        counterplayHint: 'Atstaro pret Prizmu vai notīri mērķi!',
        scoreUtility: function (brain, board, adapt) {
          if (brain.turn < 2) return 0.24;
          var base = 0.72;
          if (brain.phaseActiveTurns > 0) base += 0.22;
          if (adapt.avgCombo >= 3.8) base += 0.12;
          return base;
        },
        planTargets: function (board, rng) {
          var cols = pickColumns(board, 2, rng);
          var weak = cols.map(function (c) { return c.weakNode; });
          var allT = [];
          cols.forEach(function (c) { c.cells.forEach(function (x) { allT.push(x); }); });
          return {
            moveId: 'absolute_zero_gust',
            kind: 'gust',
            targets: allT,
            weakNodes: weak,
            reflectDamage: 2700,
            label: 'Absolūtā Nulle',
            counterHint: 'Prizmas rikošets kliedē salu!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 34);
          return {
            action: 'SPAWN_PRISMS',
            targets: intent.weakNodes.slice(0, 1),
            chillTurns: 2,
            callout: 'ABSOLŪTĀ NULLE!'
          };
        }
      },
      {
        id: 'glacier_chains',
        name: 'Ledāja Ķēdes',
        tags: ['board_pressure', 'flank'],
        windupTurns: 1,
        recoveryTurns: 0,
        counterplayType: 'WEAK_INTERRUPT',
        counterplayHint: 'Trāpi sānu mērķim pirms sasaldēšanas!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.71;
          base += Math.min(0.20, adapt.bankRate * 0.35);
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'glacier_chains',
            kind: 'chains',
            targets: t,
            weakNodes: t,
            reflectDamage: 2000,
            label: 'Ledāja Ķēdes',
            counterHint: 'Pārtrauc ar trāpījumu mērķī!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 22);
          return {
            action: 'SPAWN_CHAINS',
            targets: intent.targets.slice(0, 2),
            tossCount: 1,
            callout: 'LEDĀJA ĶĒDES!'
          };
        }
      },
      {
        id: 'crystal_refraction',
        name: 'Kristāla Lauzums',
        tags: ['tempo', 'counterplay'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'PRISM_BANK_SHOT',
        counterplayHint: 'Pārspridzini kristāla mērķi!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.70;
          if (brain.meter >= 50) base += 0.14;
          if (adapt.boosterRate >= 0.2) base += 0.12;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'crystal_refraction',
            kind: 'prism',
            targets: t,
            weakNodes: t,
            reflectDamage: 2350,
            label: 'Kristāla Lauzums',
            counterHint: 'Izmanto Prizmu pret Ledus Karali!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 28);
          return {
            action: 'SPAWN_PRISMS',
            targets: intent.targets.slice(0, 1),
            tossCount: 2,
            callout: 'KRISTĀLA LAUZUMS!'
          };
        }
      }
    ]
  };

  /* ── Boss #5: KONG STRONG (Territory Siege & Munitions Hijack) ── */
  var KONG_STRONG_DEF = {
    id: 'kong',
    bossLv: 60,
    name: 'Kong Strong',
    acc: 'Kong Strong',
    fem: false,
    img: 'boss-kong',
    maxHp: 47000,
    shotsTarget: 24,
    meterLabel: 'Aplenkums',
    meterMax: 100,
    phaseLabel: 'KARALISKAIS TRIECIENS ×1.4',
    getPhaseDamageMult: function (brain) {
      return brain.phaseActiveTurns > 0 ? 1.4 : 1.0;
    },
    onMeterTick: function (brain, outEvents) {
      if (brain.phaseActiveTurns > 0) {
        brain.phaseActiveTurns--;
        if (brain.phaseActiveTurns <= 0) {
          brain.meter = 25;
          outEvents.push({ type: 'BOSS_PHASE_ENDED', bossId: 'kong', meter: brain.meter });
        }
      } else if (brain.meter >= 100) {
        brain.meter = 100;
        brain.phaseActiveTurns = 3;
        brain.state = BOSS_STATES.PHASE_TRANSITION;
        brain.stateTurnsLeft = 1;
        outEvents.push({
          type: 'BOSS_PHASE_TRIGGERED',
          bossId: 'kong',
          phaseName: 'KARALISKAIS TRIECIENS',
          hint: 'Nolaupi Banānu Kasti katapultai! Saņem ×1.4 bojājumus!',
          duration: 3
        });
      }
    },
    moves: [
      {
        id: 'banana_supply_drop',
        name: 'Banānu Krava',
        tags: ['counterplay', 'hazard'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'MUNITIONS_HIJACK',
        counterplayHint: 'Pārspridzini Banānu Kasti, lai izšautu no katapultas!',
        scoreUtility: function (brain, board, adapt) {
          if (board.activeCrates >= 2) return 0.20;
          var base = 0.77;
          if (adapt.missRate >= 0.35 || board.shotsLeft <= 6) base += 0.18;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'banana_supply_drop',
            kind: 'crate',
            targets: t,
            weakNodes: t,
            reflectDamage: 2800,
            label: 'Banānu Krava',
            counterHint: 'Nolaupi Banānu Kasti katapultai!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 26);
          return {
            action: 'SPAWN_BANANA_CRATES',
            crateTargets: intent.targets.slice(0, 1),
            fuseTurns: 2,
            reflectDamage: 2800,
            callout: 'BANĀNU KRAVA!'
          };
        }
      },
      {
        id: 'kings_slam',
        name: 'Karaļa Trieciens',
        tags: ['signature', 'counterplay'],
        windupTurns: 2,
        recoveryTurns: 1,
        counterplayType: 'MUNITIONS_HIJACK',
        counterplayHint: 'Notīri vājo punktu vai šauj ar Katapultas Mošķīti!',
        scoreUtility: function (brain, board, adapt) {
          if (brain.turn < 2) return 0.24;
          var base = 0.73;
          if (brain.phaseActiveTurns > 0) base += 0.22;
          if (adapt.avgCombo >= 4.0) base += 0.14;
          return base;
        },
        planTargets: function (board, rng) {
          var cols = pickColumns(board, 2, rng);
          var weak = cols.map(function (c) { return c.weakNode; });
          var allT = [];
          cols.forEach(function (c) { c.cells.forEach(function (x) { allT.push(x); }); });
          return {
            moveId: 'kings_slam',
            kind: 'slam',
            targets: allT,
            weakNodes: weak,
            reflectDamage: 3000,
            label: 'Karaļa Trieciens',
            counterHint: 'Salauz Kong Strong līdzsvaru!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 34);
          return {
            action: 'SPAWN_BANANA_CRATES',
            crateTargets: intent.weakNodes.slice(0, 1),
            chocoTargets: intent.weakNodes.slice(1, 2),
            fuseTurns: 2,
            tossCount: 1,
            reflectDamage: 2800,
            callout: 'KARAĻA TRIECIENS!'
          };
        }
      },
      {
        id: 'choco_barrel_roll',
        name: 'Šokolādes Muca',
        tags: ['board_pressure', 'flank'],
        windupTurns: 1,
        recoveryTurns: 0,
        counterplayType: 'WEAK_INTERRUPT',
        counterplayHint: 'Trāpi sānu mērķim pirms mucas!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.71;
          base += Math.min(0.20, adapt.bankRate * 0.35);
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'choco_barrel_roll',
            kind: 'barrel',
            targets: t,
            weakNodes: t,
            reflectDamage: 2200,
            label: 'Šokolādes Muca',
            counterHint: 'Apturi Šokolādes Mucu!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 22);
          return {
            action: 'SPAWN_BANANA_CRATES',
            chocoTargets: intent.targets.slice(0, 2),
            tossCount: 1,
            callout: 'ŠOKOLĀDES MUCA!'
          };
        }
      },
      {
        id: 'fortress_barrage',
        name: 'Cietokšņa Zalve',
        tags: ['tempo', 'counterplay'],
        windupTurns: 1,
        recoveryTurns: 1,
        counterplayType: 'MUNITIONS_HIJACK',
        counterplayHint: 'Nolaupi munīciju pirms lielgabalu zalves!',
        scoreUtility: function (brain, board, adapt) {
          var base = 0.70;
          if (brain.meter >= 50) base += 0.14;
          if (adapt.boosterRate >= 0.2) base += 0.12;
          return base;
        },
        planTargets: function (board, rng) {
          var t = pickExposedTargets(board, 2, rng, function (c) { return !c.hasHazard; });
          return {
            moveId: 'fortress_barrage',
            kind: 'crate',
            targets: t,
            weakNodes: t,
            reflectDamage: 2600,
            label: 'Cietokšņa Zalve',
            counterHint: 'Nolaupi munīciju atbildes zalvei!'
          };
        },
        execute: function (brain, board, intent) {
          brain.meter = Math.min(100, brain.meter + 28);
          return {
            action: 'SPAWN_BANANA_CRATES',
            crateTargets: intent.targets.slice(0, 1),
            fuseTurns: 2,
            tossCount: 2,
            reflectDamage: 2800,
            callout: 'CIETOKŠŅA ZALVE!'
          };
        }
      }
    ]
  };

  /* ── Index helper for boss definitions ── */
  function normalizeBossDef(def) {
    def.movesById = {};
    def.moves.forEach(function (m) { def.movesById[m.id] = m; });
    def.fallbackMove = def.moves[0];
    return def;
  }

  var BOSS_DEFS = {
    espresso: normalizeBossDef(ESPRESO_MILZIS_DEF),
    jelly: normalizeBossDef(ZELEJAS_KARALIENE_DEF),
    dragon: normalizeBossDef(KARAMELU_PUKENS_DEF),
    ice: normalizeBossDef(LEDUS_KARALIS_DEF),
    kong: normalizeBossDef(KONG_STRONG_DEF)
  };

  function registerBossDef(def) {
    BOSS_DEFS[def.id] = normalizeBossDef(def);
    return def;
  }

  /* ── Event-Driven BossBrain (FSM + Utility AI + DR + Telemetry + Token Arbiter) ── */
  function BossBrain(bossDef, rng) {
    this.def = typeof bossDef === 'string' ? BOSS_DEFS[bossDef] : bossDef;
    this.rng = rng || createRng(42);
    this.arbiter = new AttackTokenArbiter();
    this.state = BOSS_STATES.IDLE;
    this.hp = this.def.maxHp;
    this.maxHp = this.def.maxHp;
    this.meter = 0;
    this.phaseActiveTurns = 0;
    this.activeIntent = null;
    this.stateTurnsLeft = 0;
    this.recentMoves = [];
    this.moveCounts = {};
    this.staggerHistory = [];
    this.poiseImmuneUntil = -1;
    this.turn = 0;
    this.damageBySource = { match: 0, drop: 0, counterplay: 0, creature: 0, booster: 0, special: 0 };
    this.counterplaysTriggered = 0;
    this.telemetry = { combos: [], banks: [], misses: [], boosters: [] };
  }

  BossBrain.prototype.onEncounterStart = function (boardSnapshot) {
    var out = [];
    this.arbiter.beginTurn();
    this._selectNextIntent(boardSnapshot, out);
    return out;
  };

  BossBrain.prototype.onGameplayEvent = function (event, boardSnapshot) {
    var out = [];
    if (this.state === BOSS_STATES.DEFEATED) return out;
    this.arbiter.beginTurn();

    if (event.type === 'SHOT_RESOLVED') {
      this.turn++;
      this._recordTelemetry(event);

      // Apply categorized damage cleanly for balance analytics
      if (event.damageBreakdown) {
        var bd = event.damageBreakdown;
        var keys = ['match', 'drop', 'special', 'booster', 'counterplay'];
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          if (bd[k] > 0) this._applyDamage(bd[k], k, out);
          if (this.state === BOSS_STATES.DEFEATED) return out;
        }
      } else if (event.damage > 0) {
        this._applyDamage(event.damage, event.damageSource || 'match', out);
        if (this.state === BOSS_STATES.DEFEATED) return out;
      }

      // Check if player hit a weak node during TELEGRAPH_WINDUP or popped an exploitable hazard!
      if (event.counterplayTriggered) {
        this._triggerCounterplay(event.counterplayData || {}, out);
        if (this.state === BOSS_STATES.DEFEATED) return out;
        // Still tick phase meter decay when appropriate
        if (this.def.onMeterTick && this.phaseActiveTurns > 0) this.def.onMeterTick(this, out);
        return out;
      }

      // Check if player reached FINISHER_VULNERABLE and landed any valid match -> instant cinematic finish!
      if (this.state === BOSS_STATES.FINISHER_VULNERABLE && (event.matchedCount >= 3 || event.damage > 0)) {
        this._applyDamage(this.hp, 'match', out);
        return out;
      }

      this._advanceTurnState(boardSnapshot, out);
      if (this.def.onMeterTick && this.state !== BOSS_STATES.DEFEATED) {
        this.def.onMeterTick(this, out);
      }
      return out;
    }

    if (event.type === 'CREATURE_ABILITY') {
      if (this.state === BOSS_STATES.FINISHER_VULNERABLE) {
        this._applyDamage(this.hp, 'creature', out);
        return out;
      }
      if (event.ability === 'CATAPULT_VOLLEY') {
        var isWin = this.state === BOSS_STATES.TELEGRAPH_WINDUP || this.state === BOSS_STATES.STAGGER;
        var mult = isWin ? 2.0 : 1.0;
        this._applyDamage(Math.round((event.baseDamage || 1100) * mult), 'creature', out);
        if (isWin && this.state === BOSS_STATES.TELEGRAPH_WINDUP && event.interruptsWindup) {
          this._triggerCounterplay({ reflectDamage: 0, source: 'creature_volley' }, out);
        }
      } else if (event.ability === 'HAZARD_CLEANSE' && event.cleansedDamage > 0) {
        this._applyDamage(event.cleansedDamage, 'creature', out);
      }
      return out;
    }

    return out;
  };

  BossBrain.prototype._advanceTurnState = function (board, out) {
    if (this.state === BOSS_STATES.PHASE_TRANSITION) {
      this.stateTurnsLeft--;
      if (this.stateTurnsLeft <= 0) {
        this.state = BOSS_STATES.IDLE;
        this._selectNextIntent(board, out);
      }
      return;
    }

    if (this.state === BOSS_STATES.STAGGER || this.state === BOSS_STATES.RECOVERY) {
      this.stateTurnsLeft--;
      if (this.stateTurnsLeft <= 0) {
        this.state = BOSS_STATES.IDLE;
        this._selectNextIntent(board, out);
      }
      return;
    }

    if (this.state === BOSS_STATES.TELEGRAPH_WINDUP) {
      this.stateTurnsLeft--;
      if (this.stateTurnsLeft <= 0) {
        if (this.arbiter.request('boss')) {
          this._executeIntent(board, out);
        }
      } else {
        out.push({
          type: 'BOSS_WINDUP_TICK',
          intent: this.activeIntent,
          turnsLeft: this.stateTurnsLeft
        });
      }
      return;
    }

    if (this.state === BOSS_STATES.IDLE) {
      this._selectNextIntent(board, out);
    }
  };

  BossBrain.prototype._selectNextIntent = function (board, out) {
    var adapt = this._getAdaptationProfile();
    var self = this;
    var candidates = this.def.moves.map(function (move) {
      var score = move.scoreUtility(self, board, adapt);
      if (score <= 0) return { move: move, score: 0 };
      // Anti-repetition memory + balanced variety
      if (self.recentMoves[0] === move.id) score *= 0.12;
      else if (self.recentMoves[1] === move.id) score *= 0.45;
      else if (self.recentMoves[2] === move.id) score *= 0.72;
      // Fairness guard: avoid pure board bloat near danger line or low ammo
      if (move.tags && move.tags.indexOf('board_pressure') >= 0) {
        if (board.lowestRow >= board.dangerRow - 2 || board.shotsLeft <= 5) score *= 0.12;
      }
      // Deterministic bounded tie-break variety
      score += self.rng() * 0.14;
      return { move: move, score: score };
    }).filter(function (c) { return c.score > 0; });

    candidates.sort(function (a, b) { return b.score - a.score; });
    var chosen = (candidates[0] && candidates[0].move) || this.def.fallbackMove;

    this.activeIntent = chosen.planTargets(board, this.rng);
    this.activeIntent.moveId = chosen.id;
    this.activeIntent.counterplayType = chosen.counterplayType;
    this.state = BOSS_STATES.TELEGRAPH_WINDUP;
    // Faster windups during Hyper-Brew / enraged phase (min 1 turn so ALWAYS readable!)
    var wt = chosen.windupTurns;
    if (this.phaseActiveTurns > 0 && wt > 1) wt = 1;
    this.stateTurnsLeft = wt;

    out.push({
      type: 'BOSS_INTENT_TELEGRAPH',
      moveId: chosen.id,
      name: chosen.name,
      intent: this.activeIntent,
      targets: this.activeIntent.targets || [],
      weakNodes: this.activeIntent.weakNodes || [],
      counterplayHint: chosen.counterplayHint,
      windupTurns: wt
    });
  };

  BossBrain.prototype._executeIntent = function (board, out) {
    var move = this.def.movesById[this.activeIntent.moveId] || this.def.fallbackMove;
    this.state = BOSS_STATES.EXECUTE;
    this.recentMoves.unshift(move.id);
    if (this.recentMoves.length > 3) this.recentMoves.pop();
    this.moveCounts[move.id] = (this.moveCounts[move.id] || 0) + 1;

    var mutation = move.execute(this, board, this.activeIntent, this.rng);
    out.push({
      type: 'BOSS_ATTACK_EXECUTED',
      moveId: move.id,
      name: move.name,
      mutation: mutation
    });

    this.activeIntent = null;
    if (move.recoveryTurns > 0) {
      this.state = BOSS_STATES.RECOVERY;
      this.stateTurnsLeft = move.recoveryTurns;
      out.push({ type: 'BOSS_RECOVERY_OPEN', turns: move.recoveryTurns });
    } else {
      this.state = BOSS_STATES.IDLE;
      this.stateTurnsLeft = 0;
    }
  };

  BossBrain.prototype._triggerCounterplay = function (data, out) {
    this.counterplaysTriggered++;
    if (data.reflectDamage > 0) {
      this._applyDamage(data.reflectDamage, 'counterplay', out);
      if (this.state === BOSS_STATES.DEFEATED) return;
    }

    // Check Poise Immunity (anti-infinite-stun)
    if (this.turn <= this.poiseImmuneUntil) {
      out.push({ type: 'BOSS_POISE_RESIST', reason: 'poise_aura', untilTurn: this.poiseImmuneUntil });
      return;
    }

    // Stagger Diminishing Returns within rolling 6-turn window
    var self = this;
    this.staggerHistory = this.staggerHistory.filter(function (t) { return self.turn - t <= 6; });
    var recentStaggers = this.staggerHistory.length;

    if (recentStaggers >= 2) {
      this.poiseImmuneUntil = this.turn + 3;
      out.push({ type: 'BOSS_POISE_RESIST', reason: 'stagger_dr_cap', untilTurn: this.poiseImmuneUntil });
      return;
    }

    var duration = recentStaggers === 0 ? 2 : 1;
    this.staggerHistory.push(this.turn);
    this.state = BOSS_STATES.STAGGER;
    this.stateTurnsLeft = duration;
    this.activeIntent = null;
    out.push({
      type: 'BOSS_STAGGERED',
      duration: duration,
      source: data.source || 'counterplay',
      reflectDamage: data.reflectDamage || 0
    });
  };

  BossBrain.prototype._applyDamage = function (rawDamage, source, out) {
    if (rawDamage <= 0 || this.state === BOSS_STATES.DEFEATED) return;
    var mult = 1.0;
    if (this.state === BOSS_STATES.STAGGER) mult = 1.5;
    else if (this.state === BOSS_STATES.RECOVERY) mult = 1.25;
    if (this.def.getPhaseDamageMult) mult *= this.def.getPhaseDamageMult(this);

    var finalDmg = Math.round(rawDamage * mult);
    this.hp = Math.max(0, this.hp - finalDmg);
    this.damageBySource[source] = (this.damageBySource[source] || 0) + finalDmg;

    out.push({
      type: 'BOSS_DAMAGED',
      damage: finalDmg,
      source: source,
      mult: mult,
      hp: this.hp,
      maxHp: this.maxHp
    });

    if (this.hp <= 0) {
      this.state = BOSS_STATES.DEFEATED;
      this.activeIntent = null;
      out.push({ type: 'BOSS_FINISHER_TRIGGERED', bossId: this.def.id });
    } else if (this.hp / this.maxHp <= 0.05 && this.state !== BOSS_STATES.FINISHER_VULNERABLE) {
      this.state = BOSS_STATES.FINISHER_VULNERABLE;
      this.activeIntent = null;
      out.push({ type: 'BOSS_FINISHER_READY', bossId: this.def.id });
    }
  };

  BossBrain.prototype._recordTelemetry = function (ev) {
    function pushCap(arr, v) { arr.push(v); if (arr.length > 5) arr.shift(); }
    pushCap(this.telemetry.combos, ev.matchedCount || 0);
    pushCap(this.telemetry.banks, ev.usedBankShot ? 1 : 0);
    pushCap(this.telemetry.misses, (ev.matchedCount || 0) < 3 ? 1 : 0);
    pushCap(this.telemetry.boosters, ev.usedBooster ? 1 : 0);
  };

  BossBrain.prototype._getAdaptationProfile = function () {
    function avg(arr) {
      if (!arr.length) return 0;
      var s = 0; for (var i = 0; i < arr.length; i++) s += arr[i];
      return s / arr.length;
    }
    return {
      avgCombo: avg(this.telemetry.combos),
      bankRate: avg(this.telemetry.banks),
      missRate: avg(this.telemetry.misses),
      boosterRate: avg(this.telemetry.boosters)
    };
  };

  /* ── Rescued Creatures Active Tactical Squad ── */
  var CREATURE_DEFS = Object.freeze({
    orange: {
      id: 'orange', name: 'Kaltuves Mošķītis', short: 'Zvaigzne', cost: 40, cd: 4,
      img: 'pet-orange', tip: 'Pārvērš šāvienu par Zelta Zvaigzni (+3 šāvieni, ja maz munīcijas)'
    },
    pink: {
      id: 'pink', name: 'Attīrītājs', short: 'Tīrīt', cost: 35, cd: 3,
      img: 'pet-pink', tip: 'Noņem bosa šķēršļus un pārvērš tos bojājumos (+450 katrs)'
    },
    green: {
      id: 'green', name: 'Katapultas Šāvējs', short: 'Zalve', cost: 45, cd: 4,
      img: 'pet-green', tip: 'Tiešs katapultas šāviens (×2 bojājumi uzlādes vai apmulsuma laikā!)'
    },
    blue: {
      id: 'blue', name: 'Taktiķis', short: 'Mērķis', cost: 30, cd: 3,
      img: 'btn-aim', tip: '2 gājieni dubultrikošeta tēmēklis + izceļ lielāko kritienu'
    }
  });

  function SquadDirector() {
    this.energy = 35; // Start with partial charge so first creature unlocks quickly!
    this.maxEnergy = 100;
    this.cooldowns = { orange: 0, pink: 0, green: 0, blue: 0 };
    this.emergencyUsed = false;
    this.uses = { orange: 0, pink: 0, green: 0, blue: 0 };
  }
  SquadDirector.prototype.onTurn = function (ev) {
    Object.keys(this.cooldowns).forEach(function (k) {
      if (this.cooldowns[k] > 0) this.cooldowns[k]--;
    }, this);
    var gain = 0;
    if (ev.matchedCount >= 3) gain += 10 + Math.min(18, (ev.matchedCount - 2) * 3);
    if (ev.droppedCount > 0) gain += Math.min(20, ev.droppedCount * 3);
    if (ev.counterplayTriggered) gain += 26;
    if (ev.rescuedPet) gain += 24;
    this.energy = Math.min(this.maxEnergy, this.energy + gain);
    return gain;
  };
  SquadDirector.prototype.canUse = function (id) {
    var d = CREATURE_DEFS[id];
    if (!d) return false;
    return this.energy >= d.cost && (this.cooldowns[id] || 0) <= 0;
  };
  SquadDirector.prototype.activate = function (id, context) {
    if (!this.canUse(id)) return null;
    var d = CREATURE_DEFS[id];
    this.energy -= d.cost;
    this.cooldowns[id] = d.cd;
    this.uses[id] = (this.uses[id] || 0) + 1;

    if (id === 'orange') {
      var lowAmmo = !this.emergencyUsed && context && context.shotsLeft <= Math.max(5, Math.floor((context.maxShots || 32) * 0.25));
      if (lowAmmo) this.emergencyUsed = true;
      return { ability: 'FORGE_WILD', grantWild: true, bonusShots: lowAmmo ? 3 : 0 };
    }
    if (id === 'pink') {
      return { ability: 'HAZARD_CLEANSE', maxStrip: 3, dmgPerHazard: 450 };
    }
    if (id === 'green') {
      return { ability: 'CATAPULT_VOLLEY', baseDamage: 1100, interruptsWindup: false };
    }
    if (id === 'blue') {
      return { ability: 'TACTICIAN_AIM', turns: 2 };
    }
    return null;
  };

  return {
    createRng: createRng,
    BOSS_STATES: BOSS_STATES,
    STATE_LABELS_LV: STATE_LABELS_LV,
    AttackTokenArbiter: AttackTokenArbiter,
    BossBrain: BossBrain,
    SquadDirector: SquadDirector,
    CREATURE_DEFS: CREATURE_DEFS,
    BOSS_DEFS: BOSS_DEFS,
    registerBossDef: registerBossDef,
    pickExposedTargets: pickExposedTargets,
    pickColumns: pickColumns
  };
});
