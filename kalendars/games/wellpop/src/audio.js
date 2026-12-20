// WELL WELL WELL! POP — Silky Warm 2026 Studio Audio Engine
// Smooth warm low-pass bus + subtle room reverb + soft Foley fruit-juice pops & rope swishes
// + click-free faded playback of Barons Muris's real original voice with gentle SFX ducking.

// Warm D-major pentatonic (D4..A5) — plush, musical, NEVER shrill or beepy!
const WARM_PENT_HZ = [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25, 739.99, 880.00];

export class PopAudio {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.sfxGain = null;
    this.sfxFilter = null;
    this.reverbSend = null;
    this.master = null;
    this.voiceBus = null;
    this.analyser = null;
    this.analyserData = null;
    this.noiseBuf = null;
    this.lastAt = Object.create(null);

    this.buffers = { well: null, full: null, laugh: null, custom: null };
    this.activeVoiceSrc = null;
    this.activeVoiceEnv = null;
    this.voiceSpeakingUntil = 0;

    this.voiceWell = new Audio('./assets/audio/well-well-well.mp3');
    this.voiceWell.preload = 'auto';
    this.voiceWell.volume = 0.52;

    this.voiceFullLoop = new Audio('./assets/audio/well_full_loop_orig.mp3');
    this.voiceFullLoop.preload = 'auto';
    this.voiceFullLoop.volume = 0.52;

    // Background music disabled per user preference (keeps SFX & Barons Muris voice crystal clear!)
    this.bgmEl = null;
    this.bgmTargetVol = 0.0;
    this.bgmStarted = false;
    this.bgmFadeTimer = null;

    this.customVoiceUrl = null;
  }

  startBgm() {
    // Intentionally silent — no looping background music
  }

  duckBgm() {}

  _fadeBgmTo() {}

  setMuted(m) {
    this.muted = !!m;
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0.0 : 0.72, now, 0.03);
    }
    this.voiceWell.muted = this.muted;
    this.voiceFullLoop.muted = this.muted;
    if (this.bgmEl) {
      this.bgmEl.muted = this.muted;
      if (!this.muted && this.bgmStarted && this.bgmEl.paused) {
        this.bgmEl.play().catch(() => {});
      }
    }
    if (this.muted) this._stopActiveVoice(true);
  }

  _buildReverbImpulse(ctx, seconds = 0.42, decay = 3.2) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const w = (Math.random() * 2 - 1) * env;
        // One-pole smooth damping for warm velvet tail
        lp = lp * 0.72 + w * 0.28;
        data[i] = lp;
      }
    }
    return buf;
  }

  _buildNoiseBuffer(ctx) {
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish noise (zero harsh hiss)
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.14) * 0.5;
    }
    return buf;
  }

  _ensure() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();

      // Master smooth glue compressor
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 18;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.012;
      comp.release.value = 0.18;

      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0.0 : 0.72;
      comp.connect(this.master);
      this.master.connect(this.ctx.destination);

      // Warm silky SFX bus with gentle low-pass + lush short room reverb
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.52;

      this.sfxFilter = this.ctx.createBiquadFilter();
      this.sfxFilter.type = 'lowpass';
      this.sfxFilter.frequency.value = 3100;
      this.sfxFilter.Q.value = 0.55;

      this.sfxGain.connect(this.sfxFilter);
      this.sfxFilter.connect(comp);

      const conv = this.ctx.createConvolver();
      conv.buffer = this._buildReverbImpulse(this.ctx, 0.42, 3.0);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.22;
      this.sfxFilter.connect(this.reverbSend);
      this.reverbSend.connect(conv);
      conv.connect(comp);

      // Clean warm Voice bus with gentle EQ warmth, subtle room air & comfortable softer volume
      this.voiceBus = this.ctx.createGain();
      this.voiceBus.gain.value = 0.62;
      const voiceLP = this.ctx.createBiquadFilter();
      voiceLP.type = 'lowpass';
      voiceLP.frequency.value = 4600;
      voiceLP.Q.value = 0.55;

      const voiceRevSend = this.ctx.createGain();
      voiceRevSend.gain.value = 0.11;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.55;
      this.analyserData = new Uint8Array(this.analyser.frequencyBinCount);

      this.voiceBus.connect(voiceLP);
      voiceLP.connect(this.analyser);
      voiceLP.connect(voiceRevSend);
      voiceRevSend.connect(conv);
      this.analyser.connect(comp);

      this.noiseBuf = this._buildNoiseBuffer(this.ctx);
      this._preloadVoiceBuffers();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  async _preloadVoiceBuffers() {
    const loadBuf = async (url, key) => {
      try {
        const res = await fetch(url);
        const arr = await res.arrayBuffer();
        if (this.ctx) this.buffers[key] = await this.ctx.decodeAudioData(arr);
      } catch {}
    };
    loadBuf('./assets/audio/well-well-well.mp3', 'well');
    loadBuf('./assets/audio/well_full_loop_orig.mp3', 'full');
  }

  getVoiceEnergy() {
    const now = performance.now();
    if (now > this.voiceSpeakingUntil) return 0;
    if (this.analyser && this.analyserData && this.activeVoiceSrc) {
      this.analyser.getByteTimeDomainData(this.analyserData);
      let sum = 0;
      for (let i = 0; i < this.analyserData.length; i++) {
        const v = (this.analyserData[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / this.analyserData.length);
      return Math.min(1, rms * 5.0);
    }
    return 0;
  }

  _duckSfx(ducking) {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.sfxGain.gain.cancelScheduledValues(now);
    this.sfxGain.gain.setTargetAtTime(ducking ? 0.28 : 0.52, now, 0.08);
  }

  _stopActiveVoice(immediate = false) {
    if (this.activeVoiceSrc && this.ctx) {
      const src = this.activeVoiceSrc;
      const env = this.activeVoiceEnv;
      this.activeVoiceSrc = null;
      this.activeVoiceEnv = null;
      try {
        if (!immediate && env) {
          const now = this.ctx.currentTime;
          env.gain.cancelScheduledValues(now);
          env.gain.setValueAtTime(env.gain.value, now);
          env.gain.linearRampToValueAtTime(0.0001, now + 0.06);
          src.stop(now + 0.07);
        } else {
          src.stop();
        }
      } catch {}
    }
    try { this.voiceWell.pause(); } catch {}
    try { this.voiceFullLoop.pause(); } catch {}
    this._duckSfx(false);
  }

  // Soft velvet marimba/kalimba tone with smooth rounded attack & warm overtone
  _tone(a, { f0, f1 = null, delay = 0, attack = 0.012, dur = 0.22, vol = 0.16, harmonic = false }) {
    const t0 = a.currentTime + delay;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) {
      o.frequency.exponentialRampToValueAtTime(Math.max(24, f1), t0 + Math.min(0.085, dur * 0.6));
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t0);
    o.stop(t0 + dur + 0.03);

    if (harmonic) {
      const o2 = a.createOscillator();
      const g2 = a.createGain();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(f0 * 2.0, t0);
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.linearRampToValueAtTime(vol * 0.22, t0 + attack * 1.1);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.55);
      o2.connect(g2);
      g2.connect(this.sfxGain);
      o2.start(t0);
      o2.stop(t0 + dur * 0.6 + 0.02);
    }
  }

  // Smooth band-pass filtered noise burst for soft rope swish / juicy fruit splash
  _whoosh(a, { fStart = 900, fEnd = 400, q = 1.4, delay = 0, dur = 0.11, vol = 0.10 }) {
    if (!this.noiseBuf) return;
    const t0 = a.currentTime + delay;
    const src = a.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = a.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(fStart, t0);
    bp.frequency.exponentialRampToValueAtTime(Math.max(80, fEnd), t0 + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  play(kind, step = 0) {
    if (this.muted) return;
    const a = this._ensure();
    if (!a) return;
    const now = performance.now();
    const minGap = kind === 'liquid' ? 95 : 42;
    if (now - (this.lastAt[kind] || 0) < minGap) return;
    this.lastAt[kind] = now;

    const st = Math.max(0, Math.min(WARM_PENT_HZ.length - 1, step | 0));
    const f = WARM_PENT_HZ[st];

    if (kind === 'select') {
      // Soft wooden tap
      this._tone(a, { f0: 360, f1: 440, attack: 0.008, dur: 0.08, vol: 0.09 });
    } else if (kind === 'swap') {
      // Silky soft rope swish + gentle air glide
      this._whoosh(a, { fStart: 620, fEnd: 1350, q: 1.6, dur: 0.09, vol: 0.09 });
      this._tone(a, { f0: 260, f1: 350, attack: 0.012, dur: 0.085, vol: 0.07 });
    } else if (kind === 'no') {
      // Gentle muted wood-thud (never harsh!)
      this._tone(a, { f0: 210, f1: 145, attack: 0.010, dur: 0.11, vol: 0.10 });
      this._tone(a, { f0: 165, f1: 120, delay: 0.065, attack: 0.010, dur: 0.11, vol: 0.08 });
    } else if (kind === 'match') {
      // Juicy soft fruit pop + silky liquid splash + warm kalimba note!
      this._whoosh(a, { fStart: 1200, fEnd: 460, q: 1.3, dur: 0.11, vol: 0.11 });
      this._tone(a, { f0: 175, f1: 310, attack: 0.007, dur: 0.075, vol: 0.12 }); // wet bubble pop
      this._tone(a, { f0: f, attack: 0.014, dur: 0.28, vol: 0.17, harmonic: true });
      if (st >= 1) {
        this._tone(a, { f0: f * 1.25, delay: 0.032, attack: 0.016, dur: 0.28, vol: 0.11 });
      }
      if (st >= 2) {
        this._tone(a, { f0: f * 1.5, delay: 0.062, attack: 0.016, dur: 0.32, vol: 0.10 });
      }
    } else if (kind === 'liquid') {
      // Authentic soft water-droplet "bloop" when chopped fruit plops into the Big Bowl!
      const base = 310 + (st % 5) * 42;
      this._tone(a, { f0: base, f1: base * 1.85, attack: 0.008, dur: 0.095, vol: 0.075 });
    } else if (kind === 'fizz') {
      this._whoosh(a,{fStart:1100,fEnd:3600,q:.65,dur:.40,vol:.07});
      for(let i=0;i<5;i++){
        const hz=(st===2?270:390)*(1+i*.25);
        this._tone(a,{f0:hz,f1:hz*1.65,delay:i*.056,attack:.006,dur:.095,vol:.052});
      }
    } else if (kind === 'star') {
      // Silky warm harp arpeggio for ★ / ★★ / ★★★
      [587.33, 739.99, 880.00, 1174.66].forEach((hz, i) => {
        this._tone(a, { f0: hz, delay: i * 0.055, attack: 0.016, dur: 0.42, vol: 0.13, harmonic: true });
      });
    } else if (kind === 'special') {
      // Lush warm major-9th chord bloom
      const b = WARM_PENT_HZ[Math.min(4, st)];
      this._whoosh(a, { fStart: 1600, fEnd: 380, q: 1.0, dur: 0.22, vol: 0.12 });
      [b, b * 1.25, b * 1.5, b * 2.0].forEach((hz, i) => {
        this._tone(a, { f0: hz, delay: i * 0.038, attack: 0.016, dur: 0.38, vol: 0.13, harmonic: true });
      });
    } else if (kind === 'boom') {
      // Deep velvety sub-swell + soft juice wave + warm chord (zero distortion!)
      this._tone(a, { f0: 98, f1: 38, attack: 0.016, dur: 0.48, vol: 0.26 });
      this._whoosh(a, { fStart: 1100, fEnd: 260, q: 0.9, dur: 0.34, vol: 0.14 });
      [293.66, 369.99, 440.00, 587.33, 739.99].forEach((hz, i) => {
        this._tone(a, { f0: hz, delay: 0.05 + i * 0.042, attack: 0.018, dur: 0.44, vol: 0.11, harmonic: true });
      });
    } else if (kind === 'clink') {
      this._tone(a, { f0: 660, f1: 520, attack: 0.010, dur: 0.12, vol: 0.09, harmonic: true });
    } else if (kind === 'blend') {
      // Smooth cozy ASMR blender purr ramping up & dissolving cleanly over 1.55s!
      const t0 = a.currentTime;
      const o = a.createOscillator();
      const lp = a.createBiquadFilter();
      const g = a.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(72, t0);
      o.frequency.exponentialRampToValueAtTime(175, t0 + 0.55);
      o.frequency.exponentialRampToValueAtTime(145, t0 + 1.35);
      o.frequency.exponentialRampToValueAtTime(65, t0 + 1.62);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(240, t0);
      lp.frequency.exponentialRampToValueAtTime(620, t0 + 0.65);
      lp.frequency.exponentialRampToValueAtTime(200, t0 + 1.60);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.18);
      g.gain.setValueAtTime(0.13, t0 + 1.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.62);
      o.connect(lp); lp.connect(g); g.connect(this.sfxGain);
      o.start(t0); o.stop(t0 + 1.66);
      // Soft creamy liquid whirl noise layer
      this._whoosh(a, { fStart: 360, fEnd: 980, q: 1.2, delay: 0.05, dur: 0.70, vol: 0.09 });
      this._whoosh(a, { fStart: 920, fEnd: 340, q: 1.2, delay: 0.72, dur: 0.80, vol: 0.08 });
    } else if (kind === 'cocktail') {
      // Lush celebratory harp chord when your custom 3D swirled cocktail is served!
      [440.00, 587.33, 739.99, 880.00, 1174.66].forEach((hz, i) => {
        this._tone(a, { f0: hz, delay: i * 0.06, attack: 0.018, dur: 0.55, vol: 0.13, harmonic: true });
      });
    } else if (kind === 'cube_turn') {
      // Tactile kinetic brass-gear whoosh + gentle rising harmonic during 90-degree 3D cube rotation!
      this._whoosh(a, { fStart: 280, fEnd: 920, q: 1.4, dur: 0.55, vol: 0.14 });
      this._whoosh(a, { fStart: 880, fEnd: 340, q: 1.3, delay: 0.42, dur: 0.48, vol: 0.10 });
      this._tone(a, { f0: 146.83, f1: 220.00, delay: 0.04, attack: 0.04, dur: 0.52, vol: 0.14 });
      [329.63, 440.00, 587.33].forEach((hz, i) => {
        this._tone(a, { f0: hz, delay: 0.12 + i * 0.12, attack: 0.02, dur: 0.28, vol: 0.08, harmonic: true });
      });
    } else if (kind === 'cube_lock') {
      // Crisp satisfying mechanical latch click + golden chime as the new face locks dead-front!
      this._tone(a, { f0: 210, f1: 95, attack: 0.004, dur: 0.09, vol: 0.22 });
      this._tone(a, { f0: 880, f1: 1174.66, delay: 0.02, attack: 0.008, dur: 0.24, vol: 0.12, harmonic: true });
      this._tone(a, { f0: 587.33, delay: 0.05, attack: 0.012, dur: 0.34, vol: 0.11, harmonic: true });
    } else if (kind === 'blade_whoosh') {
      // Crisp silky katana air-cut swish during Fruit Ninja bonus round
      this._whoosh(a, { fStart: 2100, fEnd: 620, q: 1.5, dur: 0.09, vol: 0.11 });
    } else if (kind === 'slice') {
      // Razor-crisp juicy fruit chop + ascending D-major sparkle note for multi-slice combos!
      this._whoosh(a, { fStart: 2400, fEnd: 540, q: 1.3, dur: 0.11, vol: 0.15 });
      this._tone(a, { f0: 220, f1: 420, attack: 0.004, dur: 0.07, vol: 0.14 });
      this._tone(a, { f0: f * 1.25, attack: 0.008, dur: 0.22, vol: 0.16, harmonic: true });
      if (st >= 2) {
        this._tone(a, { f0: f * 1.5, delay: 0.028, attack: 0.010, dur: 0.24, vol: 0.13, harmonic: true });
      }
    } else if (kind === 'golden_slice') {
      // Shimmering celebratory chord burst for slicing Barons Muris's Golden Bonus Fruit!
      this._whoosh(a, { fStart: 2600, fEnd: 780, q: 1.2, dur: 0.15, vol: 0.15 });
      [587.33, 739.99, 880.00, 1174.66, 1479.98].forEach((hz, i) => {
        this._tone(a, { f0: hz, delay: i * 0.032, attack: 0.010, dur: 0.36, vol: 0.13, harmonic: true });
      });
    }
  }

  // Click-free smooth fade-in / fade-out playback of Barons Muris's real voice!
  playWellVoice(fullIntro = false, offsetSec = 0) {
    const durMs = fullIntro ? Math.max(2000, (8.1 - offsetSec) * 1000) : 3150;
    this.voiceSpeakingUntil = performance.now() + durMs;
    if (this.muted) return;
    const a = this._ensure();
    this._stopActiveVoice(false);

    const buf = this.buffers.custom || (fullIntro ? this.buffers.full : this.buffers.well);
    if (a && buf) {
      const src = a.createBufferSource();
      const env = a.createGain();
      src.buffer = buf;

      const off = Math.min(Math.max(0, offsetSec), Math.max(0, buf.duration - 0.5));
      const playDur = Math.max(0.4, buf.duration - off);
      const now = a.currentTime;

      // Silky 35ms fade-in and 140ms fade-out so voice NEVER clicks or cuts abruptly!
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(1.0, now + 0.035);
      env.gain.setValueAtTime(1.0, now + Math.max(0.05, playDur - 0.15));
      env.gain.linearRampToValueAtTime(0.0001, now + playDur);

      src.connect(env);
      env.connect(this.voiceBus);
      this._duckSfx(true);

      src.onended = () => {
        if (this.activeVoiceSrc === src) {
          this.activeVoiceSrc = null;
          this.activeVoiceEnv = null;
          this._duckSfx(false);
        }
      };

      src.start(now, off);
      this.activeVoiceSrc = src;
      this.activeVoiceEnv = env;
      this.voiceSpeakingUntil = performance.now() + playDur * 1000;
      return;
    }

    try {
      const clip = fullIntro ? this.voiceFullLoop : this.voiceWell;
      clip.currentTime = offsetSec || 0;
      clip.play().catch(() => {});
    } catch {}
  }
}
