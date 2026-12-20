/* Original Web Audio EQ. Shared by the radio layouts and the Lācītis player. */
(function () {
  'use strict';
  const bands = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  const presets = {
    flat: {label:'Oriģināls', gains:[0,0,0,0,0,0,0,0,0,0]},
    bass: {label:'Bass', gains:[1,3,2,0,-1,0,0,0,0,0]},
    voice: {label:'Balss', gains:[-4,-3,-1,-1,0,1,2,1,0,-1]},
    night: {label:'Nakts', gains:[-4,-3,-1,0,0,1,1,0,-1,-2]},
    rock: {label:'Roks', gains:[0,2,1,-1,0,0,2,1,0,0]},
    electronic: {label:'Elektronika', gains:[3,3,1,0,-1,0,0,1,2,0]},
    acoustic: {label:'Akustika', gains:[0,0,1,0,-1,0,1,0,1,0]},
    bassplus: {label:'Bass+', gains:[3,5,3,0,-1,0,0,0,0,0]},
    clear: {label:'Skaidrs', gains:[-1,-1,0,-1,0,0,1,2,2,1]},
    loudness: {label:'Loudness', gains:[3,3,1,0,0,0,0,0,1,2]},          // fuller at a low volume
    speakers: {label:'Skaļruņi', gains:[-6,-3,1,2,0,0,1,1,0,0]}        // small PC speakers: no sub-bass they cannot play
  };
  // The ten-band and Amp curves have different Q and gain rules. Share
  // only routing. Removing a band waits for its gain to approach unity.
  function bandChain(ctx, input, outputs, frequencies, q) {
    const pre = ctx.createGain(), filters = [], targets = [];
    let chain = [], cleanup = 0, lastLevel;
    input.connect(pre);
    outputs.forEach(out => pre.connect(out));
    function route() {
      const next = filters.filter((f,i) => f && (targets[i] || (ctx.state === 'running' && Math.abs(f.gain.value) > .001)));
      if (chain.length === next.length && chain.every((f,i) => f === next[i])) return;
      // The preamp and filters belong exclusively to this chain.
      pre.disconnect();
      chain.forEach(f => f.disconnect());
      let tail = pre;
      for (const f of next) { tail.connect(f); tail = f; }
      outputs.forEach(out => tail.connect(out));
      chain = next;
    }
    function prune() {
      cleanup = 0;
      route();
      if (ctx.state === 'running' && filters.some((f,i) => f && !targets[i] && Math.abs(f.gain.value) > .001))
        cleanup = setTimeout(prune, 100);
    }
    return function apply(gains, enabled, level) {
      const t = ctx.currentTime;
      if (level !== lastLevel) {
        pre.gain.setTargetAtTime(level, t, .035);
        lastLevel = level;
      }
      frequencies.forEach((hz,i) => {
        const target = enabled ? gains[i] : 0;
        if ((targets[i] || 0) === target) return;
        targets[i] = target;
        if (!filters[i]) {
          const f = filters[i] = ctx.createBiquadFilter();
          f.type = i === 0 ? 'lowshelf' : i === frequencies.length-1 ? 'highshelf' : 'peaking';
          f.frequency.value = hz; f.Q.value = q;
        }
        const gain = filters[i].gain;
        if (ctx.state === 'suspended') { gain.cancelScheduledValues(t); gain.setValueAtTime(target, t); }
        else gain.setTargetAtTime(target, t, .035);
      });
      route();
      if (!cleanup && ctx.state === 'running' && filters.some((f,i) => f && !targets[i]))
        cleanup = setTimeout(prune, 350);
    };
  }
  // The maximum of a cascade can exceed the largest slider. Evaluate its
  // combined power gain on a log grid and at each band centre. W3C Audio EQ
  // Cookbook, peaking EQ and shelves with S = 1, bilinear frequency warping.
  // Cache the frequency terms. No analyser, extra audio nodes or render loop.
  const bandQ = 1.4;
  function responseGrid(rate) {
    const points = [...bands, 0, rate / 2];
    for (let hz = 16; hz < rate / 2; hz *= 2 ** (1 / 24)) points.push(hz);
    const warp = hz => Math.tan(Math.PI * Math.min(hz / rate, .499999));
    return bands.map((hz,i) => {
      const centre = warp(hz);
      return Float64Array.from(points, f => {
        const ratio = Math.max(1e-8, warp(f) / centre);
        if (!i) return ratio ** 4;
        if (i === bands.length - 1) return ratio ** -4;
        return (bandQ * (ratio - 1 / ratio)) ** 2;
      });
    });
  }
  function peakReserve(grid, gains, power) {
    power.fill(1);
    for (let i=0; i<gains.length; i++) {
      if (!gains[i]) continue;
      const k = 10 ** (gains[i] / 20), inv = 1/k, x = grid[i];
      for (let j=0; j<power.length; j++) power[j] *= (x[j]+k) / (x[j]+inv);
    }
    // Leave 1 dB for transients. This is gain staging, not a limiter.
    let max = 1;
    for (let j=0; j<power.length; j++) if (power[j] > max) max = power[j];
    return Math.ceil(100 * Math.log10(max)) / 10 + 1;
  }
  function create(key = 'minka:eq:v1') {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch (_) {}
    let gains = Array.isArray(saved?.gains) && saved.gains.length === bands.length
      ? saved.gains.map(v => Number.isFinite(v) ? Math.max(-12, Math.min(12, v)) : 0) : bands.map(() => 0);
    let enabled = saved?.enabled !== false, update;
    let rate = 48000, grid, power, headroom;
    function measure() {
      if (!enabled || !gains.some(v => v > 0)) { headroom = 0; return; }
      grid ||= responseGrid(rate);
      power ||= new Float64Array(grid[0].length);
      headroom = peakReserve(grid, gains, power);
    }
    measure();
    const snapshot = () => ({enabled, gains:[...gains], headroom});
    function apply() {
      if (update) update(gains, enabled, 10 ** (-headroom / 20));
    }
    function save() {
      measure();
      try { localStorage.setItem(key, JSON.stringify(snapshot())); } catch (_) {}
      apply();
    }
    return {
      snapshot,
      connect(ctx, input, outputs) {
        if (update) return;
        if (ctx.sampleRate && ctx.sampleRate !== rate) {
          rate = ctx.sampleRate;
          grid = power = null;
          measure();
        }
        update = bandChain(ctx, input, outputs, bands, bandQ);
        apply();
      },
      setBand(index, value) {
        if (!Number.isInteger(index) || index < 0 || index >= bands.length || !Number.isFinite(value)) return;
        const next = Math.max(-12, Math.min(12, value));
        if (next === gains[index]) return;
        gains[index] = next; save();
      },
      setEnabled(value) { enabled = !!value; save(); },
      preset(name) { if (!presets[name]) return; gains = [...presets[name].gains]; enabled = true; save(); }
    };
  }
  window.MinkaEqualizer = {create, bands, presets, bandChain};
})();
