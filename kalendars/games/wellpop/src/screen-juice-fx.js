// WELL WELL WELL! POP — Full-Screen Glossy Fruit Juice Splatters & Viscous Gravity Drips!
// Draws real glistening syrup splashes onto the screen glass that physically ooze & trickle down
// with wet-glass white specular highlights + flying juice arcs across the whole viewport!


export class ScreenJuiceFX {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.splats = [];
    this.drips = [];
    this.droplets = [];
    this.rings = [];
    this.edgeFlash = { color: '#ff2e58', alpha: 0 };
    this.w = 1280;
    this.h = 800;
    this.dpr = 1;
    this.resize();
  }

  reset() {
    this.splats.length = this.drips.length = this.droplets.length = this.rings.length = 0;
    this.edgeFlash.alpha = 0;
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.w = Math.max(320, rect.width);
    this.h = Math.max(420, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.round(this.w * this.dpr), height = Math.round(this.h * this.dpr);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  // Trigger lush splash + flying droplets + screen-glass oozing drips from a popped fruit!
  splashAt(nx, ny, hex, power = 1.0) {
    const cx = nx * this.w;
    const cy = ny * this.h;

    // 1. Flying glossy juice spray droplets (crisp & light — never overwhelming!)
    const dropCount = Math.min(14, Math.round(5 * power));
    for (let i = 0; i < dropCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (140 + Math.random() * 340) * Math.min(1.4, power);
      this.droplets.push({
        x: cx + (Math.random() - 0.5) * 18,
        y: cy + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 95 * Math.random(),
        r: (2.8 + Math.random() * 5.2) * Math.min(1.2, power),
        color: hex,
        life: 0,
        max: 0.42 + Math.random() * 0.30,
      });
    }

    // 2. Subtle splash shockwave ring
    this.rings.push({
      x: cx,
      y: cy,
      r: 12,
      maxR: (52 + Math.random() * 32) * Math.min(1.45, power),
      color: hex,
      life: 0,
      max: 0.28,
    });

    // 3. Tasteful smaller screen-glass splatter + delicate drips (keeps fruits 100% readable!)
    const splatCount = power >= 1.7 ? 1 : 0;
    for (let s = 0; s < splatCount; s++) {
      let sx = cx + (Math.random() - 0.5) * 150;
      let sy = cy + (Math.random() - 0.5) * 130;
      if (s > 0) {
        sx = Math.random() < 0.5 ? (36 + Math.random() * this.w * 0.14) : (this.w * 0.84 + Math.random() * (this.w * 0.12));
        sy = 70 + Math.random() * (this.h - 150);
      }
      sx = Math.max(24, Math.min(this.w - 24, sx));
      sy = Math.max(24, Math.min(this.h - 60, sy));

      this._addGlassSplat(sx, sy, hex, (14 + Math.random() * 14) * Math.min(1.3, power));
    }

    if (power >= 1.65) {
      this.edgeFlash.color = hex;
      this.edgeFlash.alpha = Math.min(0.16, 0.08 * power);
    }

    if (this.splats.length > 14) this.splats.splice(0, this.splats.length - 14);
    if (this.drips.length > 24) this.drips.splice(0, this.drips.length - 24);
    if (this.droplets.length > 100) this.droplets.splice(0, this.droplets.length - 100);
  }

  // Celebratory juice splash on "WELL... WELL... WELL!" or 4x+ Mega Combo (clean, framed at edges)
  megaScreenSplash(hex) {
    this.edgeFlash.color = hex;
    this.edgeFlash.alpha = 0.09;
    for (let i = 0; i < 12; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 200 + Math.random() * 440;
      this.droplets.push({
        x: this.w * (0.48 + Math.random() * 0.22),
        y: this.h * (0.36 + Math.random() * 0.28),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 120,
        r: 4 + Math.random() * 6.5,
        color: hex,
        life: 0,
        max: 0.55 + Math.random() * 0.35,
      });
    }
  }

  _addGlassSplat(x, y, hex, radius) {
    // Organic irregular splat polygon + satellite droplets
    const lobes = [];
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = radius * (0.68 + Math.random() * 0.52 + (i % 3 === 0 ? 0.28 : 0));
      lobes.push({ a, r });
    }
    const sat = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = radius * (1.2 + Math.random() * 0.9);
      sat.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: 2.5 + Math.random() * 5.5 });
    }
    this.splats.push({
      x, y, r: radius, color: hex, lobes, sat,
      life: 0, max: 1.85 + Math.random() * 0.75,
    });

    // Spawn 1 to 2 delicate glossy drips running gently down from the splatter
    const dripCount = 1 + ((Math.random() * 2) | 0);
    for (let d = 0; d < dripCount; d++) {
      const ox = (Math.random() - 0.5) * radius * 0.9;
      const startY = y + radius * (0.35 + Math.random() * 0.3);
      this.drips.push({
        x: x + ox,
        startY,
        len: 3,
        maxLen: 36 + Math.random() * 90,
        speed: 20 + Math.random() * 32,
        width: 3.0 + Math.random() * 3.4,
        color: hex,
        life: 0,
        max: 2.0 + Math.random() * 0.8,
      });
    }
  }

  update(dt) {
    const g = this.ctx;
    const hasWork = this.splats.length || this.drips.length || this.droplets.length || this.rings.length || this.edgeFlash.alpha > 0.004;
    if (!hasWork) {
      if (this._wasDirty) {
        g.clearRect(0, 0, this.w, this.h);
        this._wasDirty = false;
      }
      return;
    }
    this._wasDirty = true;
    g.clearRect(0, 0, this.w, this.h);

    // 1. Subtle chromatic juice edge-glow flash on big pops
    if (this.edgeFlash.alpha > 0.004) {
      this.edgeFlash.alpha = Math.max(0, this.edgeFlash.alpha - dt * 1.15);
      const rg = g.createRadialGradient(this.w * 0.5, this.h * 0.5, this.h * 0.32, this.w * 0.5, this.h * 0.5, Math.max(this.w, this.h) * 0.72);
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(1, this.edgeFlash.color);
      g.save();
      g.globalAlpha = this.edgeFlash.alpha;
      g.fillStyle = rg;
      g.fillRect(0, 0, this.w, this.h);
      g.restore();
    }

    // 2. Viscous Gravity Drips oozing down the glass!
    for (let i = this.drips.length - 1; i >= 0; i--) {
      const d = this.drips[i];
      d.life += dt;
      if (d.life >= d.max) { this.drips.splice(i, 1); continue; }
      const u = d.life / d.max;
      // Slow viscous trickle that decelerates gently as surface tension catches it
      if (d.len < d.maxLen) {
        const drag = Math.max(0.18, 1 - (d.len / d.maxLen) * 0.82);
        d.len += d.speed * drag * dt;
      }
      const alpha = u < 0.08 ? (u / 0.08) * 0.52 : u > 0.60 ? 0.52 * (1 - (u - 0.60) / 0.40) : 0.52;
      const tipY = d.startY + d.len;
      const wTop = d.width * 0.58;
      const wTip = d.width * 0.88;

      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = d.color;
      g.beginPath();
      g.moveTo(d.x - wTop, d.startY);
      g.quadraticCurveTo(d.x - wTop * 0.6, d.startY + d.len * 0.55, d.x - wTip, tipY - wTip);
      g.arc(d.x, tipY - wTip, wTip, Math.PI, 0, true);
      g.quadraticCurveTo(d.x + wTop * 0.6, d.startY + d.len * 0.55, d.x + wTop, d.startY);
      g.closePath();
      g.fill();

      // Wet-glass glossy white specular highlight streak along the dripping teardrop!
      g.fillStyle = 'rgba(255,255,255,0.68)';
      g.beginPath();
      g.ellipse(d.x - wTip * 0.28, tipY - wTip * 1.05, wTip * 0.28, wTip * 0.45, -0.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // 3. Glossy Screen-Glass Splatters!
    for (let i = this.splats.length - 1; i >= 0; i--) {
      const s = this.splats[i];
      s.life += dt;
      if (s.life >= s.max) { this.splats.splice(i, 1); continue; }
      const u = s.life / s.max;
      const pop = u < 0.05 ? 0.45 + (u / 0.05) * 0.62 : 1.04;
      const alpha = u > 0.58 ? 0.50 * (1 - (u - 0.58) / 0.42) : 0.50;

      g.save();
      g.translate(s.x, s.y + s.life * 4.5); // entire splat slowly sags under gravity!
      g.scale(pop, pop);
      g.globalAlpha = alpha;
      g.fillStyle = s.color;

      g.beginPath();
      for (let k = 0; k < s.lobes.length; k++) {
        const cur = s.lobes[k];
        const nxt = s.lobes[(k + 1) % s.lobes.length];
        const x1 = Math.cos(cur.a) * cur.r, y1 = Math.sin(cur.a) * cur.r;
        const x2 = Math.cos(nxt.a) * nxt.r, y2 = Math.sin(nxt.a) * nxt.r;
        const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
        if (k === 0) g.moveTo(mx, my);
        g.quadraticCurveTo(x2, y2, (x2 + Math.cos(s.lobes[(k + 2) % s.lobes.length].a) * s.lobes[(k + 2) % s.lobes.length].r) * 0.5,
          (y2 + Math.sin(s.lobes[(k + 2) % s.lobes.length].a) * s.lobes[(k + 2) % s.lobes.length].r) * 0.5);
      }
      g.closePath();
      g.fill();

      // Satellite spray dots
      for (const sd of s.sat) {
        g.beginPath();
        g.arc(sd.dx, sd.dy, sd.r, 0, Math.PI * 2);
        g.fill();
      }

      // Glossy wet-syrup specular crescent highlight!
      g.fillStyle = 'rgba(255,255,255,0.52)';
      g.beginPath();
      g.ellipse(-s.r * 0.24, -s.r * 0.24, s.r * 0.28, s.r * 0.14, -0.55, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // 4. Splash Shockwave Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.life += dt;
      if (rg.life >= rg.max) { this.rings.splice(i, 1); continue; }
      const u = rg.life / rg.max;
      const curR = rg.r + (rg.maxR - rg.r) * (1 - Math.pow(1 - u, 3));
      g.save();
      g.globalAlpha = (1 - u) * 0.72;
      g.strokeStyle = rg.color;
      g.lineWidth = Math.max(1.5, (1 - u) * 7);
      g.beginPath();
      g.arc(rg.x, rg.y, curR, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    // 5. Flying Glossy Juice Droplets arching across the entire screen!
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const p = this.droplets[i];
      p.life += dt;
      if (p.life >= p.max) { this.droplets.splice(i, 1); continue; }
      p.vy += 980 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const u = p.life / p.max;
      const rad = Math.max(1.2, p.r * (1 - u * 0.45));

      g.save();
      g.globalAlpha = 1 - u * 0.85;
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, rad, 0, Math.PI * 2);
      g.fill();
      // Tiny white wet-bead glint
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.beginPath();
      g.arc(p.x - rad * 0.28, p.y - rad * 0.28, rad * 0.34, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
}
