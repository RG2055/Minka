(function () {
  'use strict';
  if (window.MinkaCoffeeSound) return;

  var SFX_KEY = 'minkaCandySfxOff';
  var ctx = null;
  var noiseBuf = null;
  var unlocked = false;

  // C major pentatonic ratios (1..8+) for juicy musical cascade escalation
  var PENTA = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51, 1567.98];

  function isMuted() {
    try { return localStorage.getItem(SFX_KEY) === '1'; } catch (_e) { return false; }
  }
  function setMuted(v) {
    try { localStorage.setItem(SFX_KEY, v ? '1' : '0'); } catch (_e) {}
  }
  function toggleMute() {
    var next = !isMuted();
    setMuted(next);
    return next;
  }

  function ensureCtx() {
    if (isMuted()) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      try { ctx = new AC(); } catch (_e) { return null; }
    }
    if (ctx.state === 'suspended') {
      try { ctx.resume(); } catch (_e) {}
    }
    return ctx.state === 'closed' ? null : ctx;
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    var c = ensureCtx();
    if (c && c.state === 'suspended') {
      try { c.resume(); } catch (_e) {}
    }
  }
  if (typeof window !== 'undefined') {
    ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, unlock, { passive: true, capture: true });
    });
  }

  function getNoise(c) {
    if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
    var len = Math.floor(c.sampleRate * 0.6);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
  }

  function cleanDisconnect(nodes) {
    for (var i = 0; i < nodes.length; i++) {
      try { nodes[i].disconnect(); } catch (_e) {}
    }
  }

  function tone(c, opts) {
    var t0 = c.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.14;
    var osc = c.createOscillator();
    var g = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.f0 || 440, t0);
    if (opts.f1 && opts.f1 !== opts.f0) {
      if (opts.exp !== false && opts.f0 > 0 && opts.f1 > 0) {
        osc.frequency.exponentialRampToValueAtTime(opts.f1, t0 + dur);
      } else {
        osc.frequency.linearRampToValueAtTime(opts.f1, t0 + dur);
      }
    }
    var vol = Math.max(0.0001, opts.vol || 0.14);
    var atk = Math.min(dur * 0.3, opts.atk || 0.008);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    var chain = [osc, g];
    if (opts.filter) {
      var flt = c.createBiquadFilter();
      flt.type = opts.filter.type || 'lowpass';
      flt.frequency.setValueAtTime(opts.filter.freq || 1800, t0);
      if (opts.filter.q) flt.Q.setValueAtTime(opts.filter.q, t0);
      osc.connect(flt);
      flt.connect(g);
      chain.push(flt);
    } else {
      osc.connect(g);
    }
    g.connect(c.destination);
    osc.onended = function () { cleanDisconnect(chain); };
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(c, opts) {
    var t0 = c.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.16;
    var src = c.createBufferSource();
    src.buffer = getNoise(c);
    var flt = c.createBiquadFilter();
    flt.type = opts.filterType || 'bandpass';
    flt.frequency.setValueAtTime(opts.f0 || 1200, t0);
    if (opts.f1 && opts.f1 !== opts.f0) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.f1), t0 + dur);
    }
    flt.Q.setValueAtTime(opts.q || 1.4, t0);
    var g = c.createGain();
    var vol = Math.max(0.0001, opts.vol || 0.12);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.015, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(flt);
    flt.connect(g);
    g.connect(c.destination);
    src.onended = function () { cleanDisconnect([src, flt, g]); };
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  var SoundManager = {
    isMuted: isMuted,
    setMuted: setMuted,
    toggleMute: toggleMute,
    unlock: unlock,

    playClick: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'triangle', f0: 680, f1: 920, dur: 0.055, vol: 0.11, atk: 0.004 });
    },

    playSwap: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'sine', f0: 360, f1: 560, dur: 0.075, vol: 0.11, atk: 0.005 });
    },

    playInvalid: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'sawtooth', f0: 175, f1: 118, dur: 0.11, vol: 0.09, filter: { type: 'lowpass', freq: 520 } });
      tone(c, { type: 'sawtooth', f0: 145, f1: 98, dur: 0.12, delay: 0.08, vol: 0.08, filter: { type: 'lowpass', freq: 440 } });
    },

    playMatch: function (comboStep, fever) {
      var c = ensureCtx(); if (!c) return;
      var idx = Math.max(0, Math.min(PENTA.length - 1, (comboStep || 1) - 1));
      var base = PENTA[idx] * (fever ? 1.12246 : 1);
      // Warm candy marimba body + bright sparkle overtone
      tone(c, { type: 'triangle', f0: base * 0.96, f1: base, dur: 0.16, vol: 0.14, atk: 0.005 });
      tone(c, { type: 'sine', f0: base * 2, f1: base * 2.02, dur: 0.13, delay: 0.015, vol: fever ? 0.09 : 0.06, atk: 0.005 });
      if (comboStep >= 3 || fever) {
        tone(c, { type: 'sine', f0: base * 1.5, f1: base * 1.5, dur: 0.14, delay: 0.03, vol: 0.07 });
      }
    },

    playComboFull: function () {
      var c = ensureCtx(); if (!c) return;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
        tone(c, { type: 'triangle', f0: f, f1: f * 1.01, dur: 0.24, delay: i * 0.045, vol: 0.11 });
      });
    },

    playFeverStart: function () {
      var c = ensureCtx(); if (!c) return;
      noise(c, { filterType: 'bandpass', f0: 1600, f1: 3800, dur: 0.26, vol: 0.10, q: 2.0 });
      [587.33, 739.99, 880, 1174.66, 1479.98].forEach(function (f, i) {
        tone(c, { type: 'sawtooth', f0: f, f1: f * 1.02, dur: 0.28, delay: i * 0.04, vol: 0.075, filter: { type: 'lowpass', freq: 2600 } });
      });
    },

    playBomb: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'sine', f0: 160, f1: 38, dur: 0.34, vol: 0.24, atk: 0.004 });
      tone(c, { type: 'triangle', f0: 110, f1: 42, dur: 0.26, vol: 0.16 });
      noise(c, { filterType: 'lowpass', f0: 1400, f1: 240, dur: 0.32, vol: 0.18, q: 0.9 });
    },

    playGrinder: function () {
      var c = ensureCtx(); if (!c) return;
      for (var i = 0; i < 4; i++) {
        tone(c, { type: 'sawtooth', f0: 210 + i * 35, f1: 150 + i * 25, dur: 0.06, delay: i * 0.055, vol: 0.09, filter: { type: 'bandpass', freq: 900, q: 2.2 } });
      }
      noise(c, { filterType: 'bandpass', f0: 1800, f1: 900, dur: 0.24, vol: 0.11, q: 1.8 });
    },

    playSteamJet: function () {
      var c = ensureCtx(); if (!c) return;
      noise(c, { filterType: 'bandpass', f0: 2400, f1: 4600, dur: 0.34, vol: 0.16, q: 2.4 });
      tone(c, { type: 'sine', f0: 660, f1: 1180, dur: 0.18, vol: 0.08 });
    },

    playValveBlast: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'square', f0: 420, f1: 210, dur: 0.07, vol: 0.10, filter: { type: 'lowpass', freq: 1200 } });
      tone(c, { type: 'sine', f0: 190, f1: 48, dur: 0.28, delay: 0.03, vol: 0.20 });
      noise(c, { filterType: 'bandpass', f0: 2200, f1: 900, dur: 0.30, delay: 0.03, vol: 0.15, q: 1.6 });
    },

    playPortal: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'sine', f0: 420, f1: 960, dur: 0.16, vol: 0.10 });
      tone(c, { type: 'triangle', f0: 960, f1: 620, dur: 0.14, delay: 0.07, vol: 0.08 });
    },

    playBeanShoot: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'sine', f0: 320, f1: 920, dur: 0.13, vol: 0.09, atk: 0.006 });
      noise(c, { filterType: 'bandpass', f0: 1100, f1: 2600, dur: 0.11, vol: 0.06, q: 2.5 });
    },

    playBossHit: function (heavy) {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'triangle', f0: heavy ? 175 : 220, f1: 62, dur: heavy ? 0.22 : 0.15, vol: heavy ? 0.22 : 0.16, atk: 0.004 });
      noise(c, { filterType: 'bandpass', f0: 950, f1: 380, dur: 0.14, vol: heavy ? 0.14 : 0.09, q: 1.2 });
      tone(c, { type: 'sine', f0: 540, f1: 720, dur: 0.09, delay: 0.02, vol: 0.07 });
    },

    playBossHeal: function () {
      var c = ensureCtx(); if (!c) return;
      [330, 415.3, 493.88, 659.25].forEach(function (f, i) {
        tone(c, { type: 'sine', f0: f, f1: f * 1.06, dur: 0.18, delay: i * 0.055, vol: 0.09 });
      });
    },

    playShieldHit: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'sine', f0: 520, f1: 760, dur: 0.11, vol: 0.12 });
      tone(c, { type: 'triangle', f0: 780, f1: 480, dur: 0.14, delay: 0.04, vol: 0.09 });
    },

    playShieldBreak: function () {
      var c = ensureCtx(); if (!c) return;
      noise(c, { filterType: 'highpass', f0: 2400, f1: 4200, dur: 0.24, vol: 0.15, q: 1.5 });
      [1240, 1560, 1980, 2320].forEach(function (f, i) {
        tone(c, { type: 'triangle', f0: f, f1: f * 0.72, dur: 0.15, delay: i * 0.028, vol: 0.09 });
      });
      tone(c, { type: 'sine', f0: 523.25, f1: 1046.5, dur: 0.24, delay: 0.08, vol: 0.12 });
    },

    playBossAttack: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'sawtooth', f0: 155, f1: 68, dur: 0.28, vol: 0.15, filter: { type: 'lowpass', freq: 480 } });
      tone(c, { type: 'sine', f0: 115, f1: 42, dur: 0.30, delay: 0.10, vol: 0.20 });
      noise(c, { filterType: 'lowpass', f0: 700, f1: 180, dur: 0.24, delay: 0.10, vol: 0.14 });
    },

    playBossDefeat: function () {
      var c = ensureCtx(); if (!c) return;
      // Comical melting glug descending
      [420, 340, 260, 190].forEach(function (f, i) {
        tone(c, { type: 'sine', f0: f, f1: f * 0.72, dur: 0.14, delay: i * 0.075, vol: 0.11 });
      });
      // Bright triumph fanfare
      var notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      notes.forEach(function (f, i) {
        tone(c, { type: 'triangle', f0: f, f1: f, dur: i === notes.length - 1 ? 0.55 : 0.22, delay: 0.32 + i * 0.09, vol: 0.14 });
      });
    },

    playLocked: function () {
      var c = ensureCtx(); if (!c) return;
      tone(c, { type: 'square', f0: 520, f1: 310, dur: 0.045, vol: 0.08, filter: { type: 'bandpass', freq: 1100, q: 3 } });
      tone(c, { type: 'square', f0: 440, f1: 240, dur: 0.055, delay: 0.075, vol: 0.08, filter: { type: 'bandpass', freq: 950, q: 3 } });
    },

    playCoffeeUnlock: function () {
      var c = ensureCtx(); if (!c) return;
      noise(c, { filterType: 'bandpass', f0: 1800, f1: 3400, dur: 0.22, vol: 0.09, q: 2.2 });
      tone(c, { type: 'sine', f0: 880, f1: 880, dur: 0.34, delay: 0.12, vol: 0.13 });
      tone(c, { type: 'triangle', f0: 1318.5, f1: 1318.5, dur: 0.38, delay: 0.20, vol: 0.11 });
    },

    playWin: function () {
      var c = ensureCtx(); if (!c) return;
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        tone(c, { type: 'triangle', f0: f, f1: f, dur: i === 3 ? 0.52 : 0.19, delay: i * 0.09, vol: 0.14 });
      });
    },

    playChestOpen: function () {
      var c = ensureCtx(); if (!c) return;
      [659.25, 783.99, 987.77, 1318.5, 1567.98].forEach(function (f, i) {
        tone(c, { type: 'sine', f0: f, f1: f * 1.02, dur: 0.22, delay: i * 0.055, vol: 0.11 });
      });
      // Sparkling gold coin clinks
      [2100, 2550, 2820].forEach(function (f, i) {
        tone(c, { type: 'sine', f0: f, f1: f * 1.08, dur: 0.12, delay: 0.26 + i * 0.06, vol: 0.07 });
      });
    }
  };

  window.MinkaCoffeeSound = SoundManager;
})();
