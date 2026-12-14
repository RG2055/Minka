// Adaptive Q0 / Q1 / Q2 HiDPI quality manager tuned for Intel UHD 630 & Mac Retina.
// Adapts based on BOTH JS render CPU time AND actual wall-clock frame interval (catching GPU-bound slowness).

import { loadQualityTier, saveQualityTier } from '../integration/persistence.js';

export const QUALITY_TIERS = [
  { id: 0, label: 'Q0', scale: 1.0, maxDpr: 1.0, maxW: 960,  shadows: false, anisotropy: 4, smooth: true },
  { id: 1, label: 'Q1', scale: 1.0, maxDpr: 1.5, maxW: 1440, shadows: false, anisotropy: 8, smooth: true },
  { id: 2, label: 'Q2', scale: 1.0, maxDpr: 2.0, maxW: 1920, shadows: false, anisotropy: 8, smooth: true }
];

export class QualityController {
  constructor() {
    this.tier = loadQualityTier();
    this.slowStreak = 0;
    this.fastStreak = 0;
    this.auto = true;
  }

  get spec() {
    return QUALITY_TIERS[this.tier] || QUALITY_TIERS[1];
  }

  setTier(tier, persist = false) {
    const clamped = Math.max(0, Math.min(2, tier | 0));
    this.tier = clamped;
    this.slowStreak = 0;
    this.fastStreak = 0;
    if (persist) {
      this.auto = false;
      saveQualityTier(clamped);
    }
    return this.spec;
  }

  computeSize(cssW, cssH) {
    const s = this.spec;
    const dpr = Math.min(window.devicePixelRatio || 1, s.maxDpr);
    const w = Math.max(360, Math.min(s.maxW, Math.round(cssW * dpr * s.scale)));
    const aspect = cssH > 0 ? cssH / Math.max(1, cssW) : 0.5625;
    const h = Math.max(220, Math.round(w * aspect));
    return { w, h };
  }

  applyToRender3D(render3D) {
    if (!render3D) return;
    const s = this.spec;
    render3D.shadows = s.shadows;
    render3D.anisotropy = s.anisotropy;
    render3D.smoothShading = s.smooth;
    render3D.frustumCulling = true;
    render3D.instancing = true;
    render3D.mipmaps = true;
    render3D.sortTransparent = true;
  }

  // Called once per second with JS CPU ms & real frame interval ms (only adapts during active rendering)
  adapt(avgCpuMs, fpsCap, avgIntervalMs = 0, isActive = true) {
    if (!this.auto || !isActive) return false;
    const hiCpu = fpsCap === 30 ? 22 : 13.5;
    const hiInt = fpsCap === 30 ? 46 : 26.0;
    const loCpu = fpsCap === 30 ? 9 : 6.0;
    const loInt = fpsCap === 30 ? 36 : 19.5;
    const tooSlow = avgCpuMs > hiCpu || (avgIntervalMs > hiInt);
    const plentyFast = avgCpuMs < loCpu && (avgIntervalMs === 0 || avgIntervalMs < loInt);

    if (tooSlow && this.tier > 0) {
      this.slowStreak++;
      this.fastStreak = 0;
      if (this.slowStreak >= 3) { this.tier--; this.slowStreak = 0; return true; }
    } else if (plentyFast && this.tier < 2) {
      this.fastStreak++;
      this.slowStreak = 0;
      if (this.fastStreak >= 4) { this.tier++; this.fastStreak = 0; return true; }
    } else {
      this.slowStreak = 0;
      this.fastStreak = 0;
    }
    return false;
  }
}
