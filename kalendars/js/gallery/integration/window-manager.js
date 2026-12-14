// Mini & Max RG window integration inside .mk-cl-game-box.
// Handles ResizeObserver, Mini compact mode detection, and LittleJS canvas resolution updates
// without ever forcing fullscreen or overlapping the 3 top-right RG window discs.

export class WindowManager {
  constructor(rootEl, viewportEl, mountHost, onResize) {
    this.rootEl = rootEl;
    this.viewportEl = viewportEl;
    this.mountHost = mountHost || null;
    this.onResize = onResize;
    this.ro = null;
    this.lastW = 0;
    this.lastH = 0;
  }

  mount() {
    if (this.mountHost) {
      this.mountHost.appendChild(this.rootEl);
    } else {
      document.body.appendChild(this.rootEl);
    }
    this._sync();
    if (typeof ResizeObserver === 'function') {
      this.ro = new ResizeObserver(() => this._sync());
      this.ro.observe(this.mountHost || this.rootEl);
      this.ro.observe(this.viewportEl);
    }
    window.addEventListener('resize', this._winResize);
  }

  _winResize = () => this._sync();

  _sync() {
    const hostRect = (this.mountHost || this.rootEl).getBoundingClientRect();
    const isMini = hostRect.width > 0 && hostRect.width < 700;
    this.rootEl.classList.toggle('is-mini', isMini);

    const vpRect = this.viewportEl.getBoundingClientRect();
    const w = Math.max(240, Math.round(vpRect.width || 640));
    const h = Math.max(160, Math.round(vpRect.height || 360));
    if (w !== this.lastW || h !== this.lastH) {
      this.lastW = w;
      this.lastH = h;
      if (this.onResize) this.onResize(w, h, isMini);
    }
  }

  unmount() {
    window.removeEventListener('resize', this._winResize);
    if (this.ro) {
      this.ro.disconnect();
      this.ro = null;
    }
    if (this.rootEl && this.rootEl.parentElement) {
      this.rootEl.parentElement.removeChild(this.rootEl);
    }
  }
}
