// Auto-Prepared 9:16 Best-Move Replay Recorder for TikTok & Instagram Reels!
// Composites the live Three.js WebGL canvas into a crisp 540x960 (9:16) vertical highlight reel
// with the Nano Banana 3 WELL WELL WELL! POP logo, combo badge, and deadpan cat caption.

export class VerticalReplayRecorder {
  constructor(sourceCanvas, logoImg) {
    this.src = sourceCanvas;
    this.logo = logoImg;
    this.out = document.createElement('canvas');
    this.out.width = 540;
    this.out.height = 960;
    this.ctx = this.out.getContext('2d');

    this.recorder = null;
    this.chunks = [];
    this.recording = false;
    this.bestBlob = null;
    this.bestUrl = null;
    this.bestScore = 0;
    this.caption = 'WELL... WELL... WELL...';
    this.comboText = '';
    this.stopTimer = null;
  }

  captureHighlight(points, combo, caption = 'WELL... WELL... WELL...') {
    if (typeof MediaRecorder === 'undefined' || !this.out.captureStream) return;
    if (this.recording) return;
    if (points < this.bestScore && this.bestBlob) return;

    this.caption = caption;
    this.comboText = combo >= 2 ? `${combo}x KOMBO · +${points}` : `+${points}`;
    this.chunks = [];

    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';

    try {
      const stream = this.out.captureStream(30);
      this.recorder = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_800_000 }) : new MediaRecorder(stream);
      this.recorder.ondataavailable = e => { if (e.data && e.data.size > 0) this.chunks.push(e.data); };
      this.recorder.onstop = () => {
        this.recording = false;
        if (this.chunks.length) {
          const blob = new Blob(this.chunks, { type: mime || 'video/webm' });
          if (this.bestUrl) URL.revokeObjectURL(this.bestUrl);
          this.bestBlob = blob;
          this.bestUrl = URL.createObjectURL(blob);
          this.bestScore = Math.max(this.bestScore, points);
          window.dispatchEvent(new CustomEvent('replay-ready', { detail: { url: this.bestUrl, score: this.bestScore } }));
        }
      };
      this.recording = true;
      this.recorder.start(120);
      clearTimeout(this.stopTimer);
      this.stopTimer = setTimeout(() => this.stop(), 3400);
    } catch {}
  }

  stop() {
    if (this.recorder && this.recording) {
      try { this.recorder.stop(); } catch {}
    }
  }

  stepComposite() {
    if (!this.recording) return;
    const g = this.ctx;
    const W = this.out.width, H = this.out.height;
    g.fillStyle = '#0e1118';
    g.fillRect(0, 0, W, H);

    // Center-crop source WebGL canvas into 9:16 vertical frame
    const sw = this.src.width || 1, sh = this.src.height || 1;
    const targetAspect = W / H;
    const srcAspect = sw / sh;
    let sx = 0, sy = 0, cw = sw, ch = sh;
    if (srcAspect > targetAspect) {
      cw = sh * targetAspect;
      sx = (sw - cw) * 0.5;
    } else {
      ch = sw / targetAspect;
      sy = (sh - ch) * 0.5;
    }
    g.drawImage(this.src, sx, sy, cw, ch, 0, 0, W, H);

    // Top branding watermark (Nano Banana 3 Solar & Azure Logo!)
    if (this.logo && this.logo.complete && this.logo.naturalWidth) {
      const lw = 250;
      const lh = lw * (this.logo.naturalHeight / this.logo.naturalWidth);
      g.drawImage(this.logo, (W - lw) * 0.5, 16, lw, lh);
    }

    // Bottom viral caption pill
    g.fillStyle = 'rgba(10, 14, 24, 0.78)';
    g.beginPath();
    g.roundRect(36, H - 102, W - 72, 74, 18);
    g.fill();
    g.strokeStyle = 'rgba(72, 200, 255, 0.55)';
    g.lineWidth = 2;
    g.stroke();

    g.fillStyle = '#ffe566';
    g.font = '800 22px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(this.caption, W / 2, H - 68);
    g.fillStyle = '#9ce8ff';
    g.font = '700 16px system-ui, sans-serif';
    g.fillText(this.comboText + ' · 9:16 REPLAY', W / 2, H - 42);
  }

  download() {
    if (!this.bestUrl) return false;
    const a = document.createElement('a');
    a.href = this.bestUrl;
    a.download = `well-well-well-pop-9x16-${Date.now()}.webm`;
    a.click();
    return true;
  }
}
