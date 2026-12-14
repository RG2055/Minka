// Workshop effects only. The dashboard owns its radio and music.
export const RAT_SPEC = { x: 4.9, y: 3.4, bpm: 100 };
const VOICES = {
  wizard_cat:[587,880,1175], red_devil:[294,392,330], green_jelly:[698,1046,880],
  orange_cat:[494,660,554], cafe:[659,587,784], boss_chamber:[196,147,123]
};
const SFX_MUTE_KEY = 'minkaGallerySfxMutedV1';

function loadSfxMuted() {
  try { return localStorage.getItem(SFX_MUTE_KEY) === '1'; } catch { return false; }
}

export class GalleryAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.compressor = null;
    this.noiseBuf = null;
    this.sfxMuted = loadSfxMuted();
    this.awake = false;
    this._lastSfxAt = new Map();
  }

  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const a = new AC();
      this.ctx = a;
      this.compressor = a.createDynamicsCompressor();
      this.compressor.threshold.value = -12;
      this.compressor.ratio.value = 6;
      this.masterGain = a.createGain();
      this.masterGain.gain.value = 0.85;
      this.sfxGain = a.createGain();
      this.sfxGain.gain.value = this.sfxMuted ? 0 : 0.90;
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(a.destination);

      const buf = a.createBuffer(1, Math.floor(a.sampleRate * 0.5), a.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') {
      try { Promise.resolve(this.ctx.resume()).catch(() => {}); } catch {}
    }
    return this.ctx;
  }

  setSfxMuted(muted) {
    this.sfxMuted = !!muted;
    try { localStorage.setItem(SFX_MUTE_KEY, this.sfxMuted ? '1' : '0'); } catch {}
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxMuted ? 0 : 0.90;
    return this.sfxMuted;
  }

  toggleSfxMute() {
    return this.setSfxMuted(!this.sfxMuted);
  }

  wake() {
    this.awake=true;
  }

  sleep() {
    this.awake=false;
    if(this.ctx?.state==='running')this.ctx.suspend().catch(()=>{});
  }

  stop() {
    this.sleep();
    if (this.ctx) {
      const old = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.compressor = null;
      this.noiseBuf = null;
      try { Promise.resolve(old.close()).catch(() => {}); } catch {}
    }
  }

  sfx(kind) {
    if (this.sfxMuted) return;
    const nowMs = performance.now();
    const minGap = kind === 'step' ? 140 : 60;
    if (nowMs - (this._lastSfxAt.get(kind) || 0) < minGap) return;
    this._lastSfxAt.set(kind, nowMs);

    const a = this._ensureCtx();
    if (!a || a.state !== 'running' || !this.sfxGain) return;
    const now = a.currentTime;
    const tone = (freq, endFreq, dur, vol = 0.08, type = 'sine', delay = 0) => {
      const o = a.createOscillator(), g = a.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, now + delay);
      if (endFreq && endFreq !== freq) o.frequency.exponentialRampToValueAtTime(endFreq, now + delay + dur);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(vol, now + delay + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      o.connect(g).connect(this.sfxGain);
      o.start(now + delay);
      o.stop(now + delay + dur + 0.02);
    };

    const voice = VOICES[kind];
    if (voice) {
      voice.forEach((f,i)=>tone(f, f*(i===0?1.09:.96), .18, .046, i%2?'triangle':'sine', i*.092));
    }
    else if (kind === 'land') {
      tone(280,124,.085,.057);
      tone(880,625,.062,.024,'sine',.018);
    }
    else if (kind?.startsWith('chime')) {
      const note=[0,523,659,784,1047][Number(kind.at(-1))]||523;
      tone(note,note,.19,.05);tone(note*2,note*2,.09,.014,'sine',.02);
    }
    else if (kind === 'sip') { tone(420, 640, 0.14, 0.06); }
    else if (kind === 'brew') { tone(280, 520, 0.25, 0.05, 'triangle'); }
    else if (kind === 'plop') { tone(680, 310, 0.11, 0.065); }
    else if (kind === 'meow') { tone(620, 880, 0.14, 0.055, 'triangle'); tone(880, 540, 0.18, 0.045, 'triangle', 0.12); }
    else if (kind === 'switch') { tone(720, 460, 0.05, 0.045, 'triangle'); }
    else if (kind === 'door') { tone(180, 260, 0.22, 0.035, 'triangle'); }
    else if (kind === 'key' || kind === 'coin') { tone(784, 784, 0.09, 0.065, 'sine', 0); tone(1046.5, 1046.5, 0.18, 0.075, 'sine', 0.08); }
    else if (kind === 'medal') { tone(523.25, 523.25, 0.1, 0.065, 'triangle', 0); tone(659.25, 659.25, 0.1, 0.065, 'triangle', 0.09); tone(783.99, 1046.5, 0.26, 0.08, 'triangle', 0.18); }
    else if (kind === 'ghost') { tone(480, 620, 0.22, 0.05, 'sine'); tone(620, 420, 0.28, 0.04, 'sine', 0.18); }
    else if (kind === 'launch') { tone(240, 560, 0.14, 0.06, 'triangle'); tone(520, 780, 0.08, 0.035, 'sine', 0.04); }
    else if (kind === 'bounce') { tone(310, 480, 0.09, 0.055, 'sine'); }
    else if (kind === 'choir') {
      tone(523.25, 523.25, 0.55, 0.04, 'sine', 0);
      tone(659.25, 659.25, 0.55, 0.038, 'sine', 0.03);
      tone(783.99, 783.99, 0.62, 0.042, 'triangle', 0.06);
    }
    else if (kind === 'water_plop') {
      tone(520, 290, 0.08, 0.055, 'sine', 0);
      tone(340, 740, 0.11, 0.045, 'sine', 0.06);
      tone(560, 960, 0.09, 0.032, 'sine', 0.14);
    }
    else if (kind === 'fish_splash') {
      tone(420, 880, 0.12, 0.048, 'sine', 0);
      tone(640, 1080, 0.10, 0.038, 'sine', 0.07);
      if (this.noiseBuf) {
        const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
        n.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(1400, now);
        f.frequency.exponentialRampToValueAtTime(2800, now + 0.16);
        g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.045, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        n.connect(f).connect(g).connect(this.sfxGain); n.start(now); n.stop(now + 0.20);
      }
    }
    else if (kind === 'valve_turn') {
      // Tactile brass wheel metallic clank + pressurized steam hiss!
      tone(195, 130, 0.09, 0.075, 'triangle', 0);
      tone(310, 220, 0.07, 0.055, 'square', 0.045);
      tone(480, 390, 0.08, 0.04, 'triangle', 0.09);
      if (this.noiseBuf) {
        const n = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
        n.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.setValueAtTime(2200, now + 0.06);
        g.gain.setValueAtTime(0.0001, now + 0.06); g.gain.linearRampToValueAtTime(0.065, now + 0.11);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);
        n.connect(f).connect(g).connect(this.sfxGain); n.start(now + 0.06); n.stop(now + 0.46);
      }
    }
    else if (kind === 'boiler_clang') {
      tone(145, 78, 0.16, 0.075, 'triangle', 0);
      tone(410, 290, 0.11, 0.042, 'sine', 0.02);
    }
    else if (kind === 'portal_whoosh') {
      tone(340, 760, 0.18, 0.045, 'sine', 0);
      tone(510, 1020, 0.20, 0.036, 'triangle', 0.04);
    }
    else if (kind === 'step') { tone(140, 95, 0.045, 0.02, 'triangle'); }
    else { tone(520, 620, 0.08, 0.05); }
  }

  sfxClick() { this.sfx('plop'); }
  sfxBadge() { this.sfx('medal'); }
  sfxStep() { this.sfx('step'); }
  sfxCoin() { this.sfx('coin'); }
  sfxMeow() { this.sfx('meow'); }
  sfxSip() { this.sfx('sip'); }
  sfxBrew() { this.sfx('brew'); }
  sfxKey() { this.sfx('key'); }
  sfxDoor() { this.sfx('door'); }
  sfxBounce() { this.sfx('bounce'); }
  sfxWaterPlop() { this.sfx('water_plop'); }
  sfxFishSplash() { this.sfx('fish_splash'); }
  sfxValveTurn() { this.sfx('valve_turn'); }
  sfxBoilerClang() { this.sfx('boiler_clang'); }
  sfxPortalWhoosh() { this.sfx('portal_whoosh'); }
}
