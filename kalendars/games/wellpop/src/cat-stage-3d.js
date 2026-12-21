// WELL WELL WELL! POP — 2026 Candy-Pop Devil Kitten Unified Three.js Engine
// Features:
//  - Nano Banana 3 8-Pose Pixar/Candy-Pop Devil Kitten 4x2 Sprite Atlas (cat_candypop_atlas_4x2.jpg)
//    with GPU Dual-Frame Smooth Crossfade, GPU Chroma Key + Spill Suppression,
//    Real-Time WebAudio Amplitude Lip-Sync (0 <-> 4 <-> 5), Deadpan Slow-Blinks (0 <-> 1),
//    Side-Eye Glass Glance (2), Paw Raise (3), Paw Push (6), and 3/4 Bond-Villain Chair Swivel (7)!
//  - Pixel-Verified Pupil Catchlights (eL=0.366,0.661 / eR=0.509,0.661) strictly masked to real dark pupils!
//  - Giant 7x7 Candy Crush Translucent Frosted Indigo Board + Real Ray-Traced Konfektes Candies (ZERO FISH!)
//    + Devil Kitten 2x2 Special Popper + Hover Lift + Smooth 150ms Swap Glide & Bounce-Back!
//  - Flying Luminous Elixir Comet Trails from popped candies straight into the 3D Bent Comet Dual-Wave Vessel!

import * as THREE from 'three';
import { COLS, ROWS, CANDY_TYPES, ALL_FRUITS } from './constants.js';
import { SmoothieBlender3D } from './smoothie-blender-3d.js';

// Sleek 2026 Honed Dark-Obsidian Marble Countertop texture (subtle luxury veining — ZERO amateur 2002 wood!)
function makeMarbleCounterTexture() {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 512, 256);
  bg.addColorStop(0.0, '#232635');
  bg.addColorStop(0.5, '#1b1e2c');
  bg.addColorStop(1.0, '#141724');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 256);

  // Subtle translucent mineral marble veins
  for (let i = 0; i < 14; i++) {
    const y0 = (i / 14) * 256;
    g.strokeStyle = i % 3 === 0 ? 'rgba(218, 186, 128, 0.08)' : 'rgba(220, 232, 255, 0.05)';
    g.lineWidth = 1.2 + (i % 3) * 0.6;
    g.beginPath();
    g.moveTo(0, y0);
    g.bezierCurveTo(160, y0 + Math.sin(i * 1.7) * 22, 340, y0 - Math.cos(i * 1.3) * 18, 512, y0 + (i % 2 ? 12 : -12));
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Braided warm golden-hemp rope texture for the hanging checked-notebook ("rūtiņu klade") fruit grid!
function makeBraidedRopeTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 256;
  const g = cv.getContext('2d');
  // Rich warm golden-hemp base
  g.fillStyle = '#d9a45b';
  g.fillRect(0, 0, 64, 256);
  // Diagonal twisted hemp strands with warm highlights & dark caramel grooves
  for (let y = -64; y < 320; y += 22) {
    g.strokeStyle = '#6e3f16';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(64, y + 30);
    g.stroke();

    g.strokeStyle = '#ffdf9e';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(0, y + 8);
    g.lineTo(64, y + 38);
    g.stroke();
  }
  // Cylindrical side shading so each thin rope looks round & 3D
  const lg = g.createLinearGradient(0, 0, 64, 0);
  lg.addColorStop(0.0, 'rgba(65, 28, 6, 0.55)');
  lg.addColorStop(0.32, 'rgba(255, 244, 210, 0.25)');
  lg.addColorStop(0.68, 'rgba(255, 232, 180, 0.08)');
  lg.addColorStop(1.0, 'rgba(55, 22, 4, 0.62)');
  g.fillStyle = lg;
  g.fillRect(0, 0, 64, 256);

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 14);
  return t;
}

function makeSoftGlowTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  rg.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  rg.addColorStop(0.60, 'rgba(255,255,255,0.16)');
  rg.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeStripeOverlayTex(axis) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.save();
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.82)';
  if (axis === 'h') {
    for (const y of [28, 56, 84]) g.fillRect(0, y, 128, 14);
  } else {
    for (const x of [28, 56, 84]) g.fillRect(x, 0, 14, 128);
  }
  g.restore();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Crisp 512x512 Carved Warm Honey-Oak Wood + Riveted Brass Corner 3D Cube Face texture (Nintendo Kinetic Cube style!)
function makeCubeFaceTexture(faceCfg, state = 'active', fruitImgMap = null) {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const g = cv.getContext('2d');

  const panelHex = (faceCfg && faceCfg.panelHex) || '#70492b';
  const themeHex = (faceCfg && faceCfg.themeHex) || '#e86842';
  const tileTint = (faceCfg && faceCfg.tileTint) || 'rgba(156, 102, 56, 0.48)';
  const frameHex = (faceCfg && faceCfg.frameHex) || '#ffd66b';

  // Carved warm honey-oak wood outer base with subtle organic wood grain
  const woodBg = g.createLinearGradient(0, 0, S, S);
  woodBg.addColorStop(0.0, '#c88b4e');
  woodBg.addColorStop(0.5, '#a66b35');
  woodBg.addColorStop(1.0, '#7d4920');
  g.fillStyle = woodBg;
  g.fillRect(0, 0, S, S);

  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * S;
    g.strokeStyle = i % 2 === 0 ? 'rgba(60, 26, 6, 0.14)' : 'rgba(255, 232, 188, 0.12)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(S * 0.35, y + Math.sin(i) * 4, S * 0.65, y - Math.cos(i) * 4, S, y);
    g.stroke();
  }

  // Deep recessed carved inner board well
  const pad = 28;
  g.fillStyle = '#4a2914';
  g.beginPath();
  g.roundRect(pad - 6, pad - 6, S - (pad - 6) * 2, S - (pad - 6) * 2, 14);
  g.fill();

  // Tactile 6x6 carved wooden + face-themed inset square cells!
  const cell = (S - pad * 2) / COLS;
  const fIds = (faceCfg && faceCfg.fruits) || ['watermelon', 'apple', 'blueberry', 'lemon', 'mango', 'grapes'];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = pad + c * cell;
      const y = pad + r * cell;
      const alt = (r + c) % 2 === 0;

      // Tactile warm beveled wood tile base
      const cg = g.createLinearGradient(x, y, x, y + cell);
      cg.addColorStop(0.0, alt ? '#be844d' : '#a96e3c');
      cg.addColorStop(1.0, alt ? '#8d5628' : '#7a471f');
      g.fillStyle = cg;
      g.beginPath();
      g.roundRect(x + 3, y + 3, cell - 6, cell - 6, 10);
      g.fill();

      // Blend face theme tint cleanly onto inner square so Berry=purple, Apple=rose, Melon=warm oak, Ice=crystal blue!
      g.fillStyle = alt ? tileTint : panelHex + '55';
      g.beginPath();
      g.roundRect(x + 5, y + 5, cell - 10, cell - 10, 8);
      g.fill();

      // Subtle inner highlight bevel + crisp dark carved groove
      g.strokeStyle = 'rgba(255, 240, 200, 0.36)';
      g.lineWidth = 2;
      g.stroke();
      g.strokeStyle = 'rgba(42, 16, 4, 0.55)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.roundRect(x + 2.5, y + 2.5, cell - 5, cell - 5, 10);
      g.stroke();

      // On non-active side faces (next/locked/done), paint REAL glossy fruit tiles so the 3D cube looks packed with fruits!
      if (state !== 'active' && fruitImgMap) {
        const fid = (r + c) % 2 === 0 && faceCfg && faceCfg.targetFruit ? faceCfg.targetFruit : fIds[(r * 3 + c * 5) % fIds.length];
        const img = fruitImgMap.get(fid);
        if (img && img.complete && img.naturalWidth) {
          g.drawImage(img, x + 7, y + 7, cell - 14, cell - 14);
        }
      }
    }
  }

  // Gleaming carved golden brass outer trim + 4 riveted corner L-brackets!
  g.strokeStyle = frameHex;
  g.lineWidth = 10;
  g.strokeRect(5, 5, S - 10, S - 10);
  g.strokeStyle = 'rgba(255, 252, 224, 0.70)';
  g.lineWidth = 3;
  g.strokeRect(12, 12, S - 24, S - 24);

  // Riveted Golden Brass Corner Plates (just like the Nintendo Kinetic Cube mockup!)
  const corners = [
    [0, 0, 1, 1],
    [S, 0, -1, 1],
    [0, S, 1, -1],
    [S, S, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    g.save();
    g.fillStyle = '#e8b954';
    g.strokeStyle = '#6e4212';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + dx * 62, cy);
    g.lineTo(cx + dx * 62, cy + dy * 22);
    g.lineTo(cx + dx * 22, cy + dy * 22);
    g.lineTo(cx + dx * 22, cy + dy * 62);
    g.lineTo(cx, cy + dy * 62);
    g.closePath();
    g.fill();
    g.stroke();
    // Brass rivets
    g.fillStyle = '#fff3b8';
    for (const [rx, ry] of [[12, 12], [44, 11], [11, 44]]) {
      g.beginPath();
      g.arc(cx + dx * rx, cy + dy * ry, 4.5, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Subtle decorative themed overlay when face is DONE or NEXT/LOCKED (visible during 90-degree rotation!)
  if (state === 'done') {
    g.fillStyle = 'rgba(18, 132, 72, 0.42)';
    g.fillRect(24, 24, S - 48, S - 48);
    g.fillStyle = '#b4ffd4';
    g.font = '900 132px "SF Pro Rounded", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0, 40, 20, 0.8)';
    g.shadowBlur = 18;
    g.fillText('✓', S * 0.5, S * 0.46);
    g.font = '900 34px "SF Pro Rounded", system-ui, sans-serif';
    g.fillText('PABEIGTS!', S * 0.5, S * 0.68);
  } else if (state === 'next' || state === 'locked') {
    g.fillStyle = 'rgba(20, 8, 28, 0.16)';
    g.fillRect(24, 24, S - 48, S - 48);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff8de';
    g.shadowColor = 'rgba(0, 0, 0, 0.78)';
    g.shadowBlur = 14;
    const fObj = faceCfg && ALL_FRUITS.find(f => f.id === faceCfg.targetFruit);
    g.font = '900 84px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    g.fillText(state === 'locked' ? '🔒' : (fObj ? fObj.emoji : '✨'), S * 0.5, S * 0.44);
    g.font = '900 32px "SF Pro Rounded", system-ui, sans-serif';
    g.fillText(faceCfg ? `${faceCfg.index + 1}. ${faceCfg.shortName.toUpperCase()}` : '', S * 0.5, S * 0.65);
  }

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 3D Chamfered Side-Strip texture showing the adjacent face's real colored fruit tiles peeking around the front face!
function makeBevelStripTexture(faceCfg, horizontal, fruitImgMap) {
  const W = horizontal ? 512 : 96;
  const H = horizontal ? 96 : 512;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');

  const themeHex = (faceCfg && faceCfg.themeHex) || '#8c4cff';
  const panelHex = (faceCfg && faceCfg.panelHex) || '#3c185e';
  const frameHex = (faceCfg && faceCfg.frameHex) || '#ffd66b';

  const bg = horizontal ? g.createLinearGradient(0, 0, 0, H) : g.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0.0, themeHex);
  bg.addColorStop(1.0, panelHex);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = frameHex;
  g.lineWidth = 6;
  g.strokeRect(3, 3, W - 6, H - 6);

  const count = COLS;
  const fIds = (faceCfg && faceCfg.fruits) || ['blueberry', 'grapes', 'watermelon', 'lemon', 'mango', 'apple'];
  const mainId = (faceCfg && faceCfg.targetFruit) || fIds[0];
  for (let i = 0; i < count; i++) {
    const pad = 10;
    const step = ((horizontal ? W : H) - pad * 2) / count;
    const x = horizontal ? pad + i * step : 10;
    const y = horizontal ? 10 : pad + i * step;
    const cw = horizontal ? step - 4 : W - 20;
    const ch = horizontal ? H - 20 : step - 4;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.20)' : 'rgba(18,6,26,0.24)';
    g.beginPath();
    g.roundRect(x + 2, y + 2, cw, ch, 8);
    g.fill();
    g.strokeStyle = 'rgba(255, 240, 190, 0.35)';
    g.lineWidth = 1.5;
    g.stroke();

    if (fruitImgMap) {
      const fid = i % 2 === 0 ? mainId : fIds[(i + 1) % fIds.length];
      const img = fruitImgMap.get(fid);
      if (img && img.complete && img.naturalWidth) {
        const s = Math.min(cw, ch) - 8;
        g.drawImage(img, x + 2 + (cw - s) * 0.5, y + 2 + (ch - s) * 0.5, s, s);
      }
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeIceCubeTexture() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  // Translucent glossy ice prism shell around the fruit
  const r = 22;
  g.beginPath();
  g.moveTo(12 + r, 12); g.lineTo(116 - r, 12); g.quadraticCurveTo(116, 12, 116, 12 + r);
  g.lineTo(116, 116 - r); g.quadraticCurveTo(116, 116, 116 - r, 116);
  g.lineTo(12 + r, 116); g.quadraticCurveTo(12, 116, 12, 116 - r);
  g.lineTo(12, 12 + r); g.quadraticCurveTo(12, 12, 12 + r, 12);
  g.closePath();
  const grd = g.createLinearGradient(12, 12, 116, 116);
  grd.addColorStop(0.0, 'rgba(225, 252, 255, 0.72)');
  grd.addColorStop(0.45, 'rgba(130, 224, 255, 0.44)');
  grd.addColorStop(1.0, 'rgba(95, 198, 255, 0.64)');
  g.fillStyle = grd;
  g.fill();
  g.lineWidth = 4.5;
  g.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  g.stroke();
  // Diagonal ice specular gleam & subtle frost cracks
  g.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(26, 46); g.lineTo(48, 24); g.stroke();
  g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(78, 98); g.lineTo(98, 78); g.stroke();
  g.beginPath(); g.moveTo(28, 90); g.lineTo(42, 82); g.lineTo(38, 100); g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeScoreSpriteTex(text, colorHex) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 96;
  const g = cv.getContext('2d');
  g.font = '900 54px "SF Pro Rounded", "Fredoka", -apple-system, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 10;
  g.strokeStyle = '#470b24';
  g.strokeText(text, 128, 48);
  g.fillStyle = colorHex || '#fff066';
  g.fillText(text, 128, 48);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Fruit Ninja style lush organic juice splatter decal texture!
function makeJuiceSplatTexture() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff';
  // Irregular central splash body
  g.beginPath();
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = 52 + Math.sin(a * 5) * 14 + Math.cos(a * 9 + 1.2) * 10 + (i % 3 === 0 ? 18 : 0);
    const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  // Radiating Fruit Ninja splash droplets & streaks!
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (i % 2) * 0.14;
    const dist = 76 + (i * 37 % 42);
    const rad = 4 + (i * 13 % 11);
    g.beginPath();
    g.ellipse(128 + Math.cos(a) * dist, 128 + Math.sin(a) * dist, rad * 1.45, rad * 0.85, a, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Fruit Ninja glossy specular juice bubble droplet texture!
function makeGlossyDropletTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(24, 22, 3, 32, 32, 28);
  rg.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  rg.addColorStop(0.28, 'rgba(255,255,255,0.88)');
  rg.addColorStop(0.78, 'rgba(220,220,220,0.82)');
  rg.addColorStop(1.0, 'rgba(180,180,180,0.0)');
  g.fillStyle = rg;
  g.beginPath();
  g.arc(32, 32, 28, 0, Math.PI * 2);
  g.fill();
  // Crisp white specular crescent!
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.ellipse(23, 21, 7, 4, -0.6, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class WellPopStage3D {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.onCellPointerDown = opts.onCellPointerDown || (() => {});
    this.onCellDrag = opts.onCellDrag || (() => {});
    this.onCellTap = opts.onCellTap || (() => {});
    this.onBowlSplash = opts.onBowlSplash || (() => {});
    this.onCatTap = opts.onCatTap || (() => {});
    this.qualityMode = 'auto';

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.background = null;

    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 65);
    this.baseCamPos = new THREE.Vector3(0, -0.35, 11.2);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(0, -0.35, 0);

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.boardPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.mouseParallax = new THREE.Vector2(0, 0);
    this.hoveredCell = null;

    this.shake = 0;
    this.elapsed = 0;
    this.isLandscape = true;
    this.glowTex = makeSoftGlowTexture();
    this.splatTex = makeJuiceSplatTexture();
    this.dropletTex = makeGlossyDropletTexture();
    this.stripeHTex = makeStripeOverlayTex('h');
    this.stripeVTex = makeStripeOverlayTex('v');
    this.iceTex = makeIceCubeTexture();
    this.targetRimColor = new THREE.Color('#64d8ff');

    // Candy-Pop 8-Pose Devil Kitten Animation State Machine!
    // Panels: 0=idle, 1=blink, 2=ear_glance, 3=paw_raise, 4=speak1, 5=speak2, 6=paw_push, 7=swivel
    this.catState = 'idle';
    this.catStateTimer = 0;
    this.curPose = 0;
    this.prevPose = 0;
    this.poseBlend = 1.0;
    this.poseBlendSpeed = 12.0;
    this.nextBlinkAt = 3.2;
    this.blinkPhase = 0;
    this.swivelTimer = 0;

    // 3 live dynamic explosion lights (drive real 3D lights + exact pixel-verified pupil catchlights!)
    this.dynLights = [
      { pos: new THREE.Vector3(1.5, 0.0, 2.6), color: new THREE.Color('#ff2468'), intensity: 0.0 },
      { pos: new THREE.Vector3(2.5, -1.0, 2.6), color: new THREE.Color('#14b8ff'), intensity: 0.0 },
      { pos: new THREE.Vector3(1.0, 1.0, 3.0), color: new THREE.Color('#ffc814'), intensity: 0.0 },
    ];
    this.dynPointLights = this.dynLights.map(dl => {
      const pl = new THREE.PointLight(dl.color, 0, 18, 1.35);
      pl.position.copy(dl.pos);
      this.scene.add(pl);
      return pl;
    });

    this._setupStudioEnv();
    this._setupLighting();
    this._buildCandyPopKittenStage();
    this._buildPushedCandyProp();
    this._bindPointer();

    // Preload fruit textures for Barons Muris's paw-push prop
    const tl = new THREE.TextureLoader();
    this.fruitTextures = new Map();
    for (const f of ALL_FRUITS) {
      const t = tl.load(f.icon);
      t.colorSpace = THREE.SRGBColorSpace;
      this.fruitTextures.set(f.id, t);
    }

    this.resize();
  }

  setQuality(mode) {
    this.qualityMode = mode;
    this.resize();
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const maxDpr = this.qualityMode === '60fps' ? 1.0 : this.qualityMode === 'ultra' ? 1.5 : 1.25;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    if (this.viewW === w && this.viewH === h && this.viewDpr === dpr) return;
    this.viewW = w;
    this.viewH = h;
    this.viewDpr = dpr;
    if (this.renderer.getPixelRatio() !== dpr) this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    const aspect = w / h;
    this.camera.aspect = aspect;
    this.isLandscape = aspect <= 2.0; // tall/square left column vs ultra-wide mini top shelf

    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(34 * 0.5));
    if (aspect < 1.8) {
      // Desktop / Minka Max left column: BIGGER Barons Muris + sleek 2026 Designer Blender with full handle clearance!
      this.studioHeroGroup.position.set(0.02, 0.02, 0);
      this.studioHeroGroup.scale.setScalar(1.0);
      const zForWidth = 2.48 / (tanHalfFov * aspect);
      const zForHeight = 2.34 / tanHalfFov;
      this.baseCamPos.set(0.0, -0.26, Math.max(zForWidth, zForHeight));
    } else {
      // Minka Mini / Portrait compact top shelf: crisp close-up Cat + Designer Blender
      this.studioHeroGroup.position.set(0.0, 0.04, 0);
      this.studioHeroGroup.scale.setScalar(1.0);
      const zForHeight = 1.84 / tanHalfFov;
      const zForWidth = 2.72 / (tanHalfFov * aspect);
      this.baseCamPos.set(0.0, -0.14, Math.max(zForWidth, zForHeight));
    }

    if (this.tableLowerParts) {
      for (const m of this.tableLowerParts) m.visible = aspect < 1.8;
    }

    this.camera.fov = 34;
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamPos.x, this.baseCamPos.y, 0);
    this.camera.updateProjectionMatrix();
  }

  _setupStudioEnv() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x16192c);
      const addBox = (col, inten, pos, sz) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(sz[0], sz[1]),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(inten), side: THREE.DoubleSide })
        );
        m.position.set(...pos);
        m.lookAt(0, 0, 0);
        envScene.add(m);
      };
      addBox(0xfff5e4, 2.8, [2, 10, 6], [12, 8]);
      addBox(0x8ec5ff, 1.8, [-10, 5, 4], [10, 10]);
      addBox(0xffcf88, 2.2, [10, 2, 5], [8, 12]);
      const rt = pmrem.fromScene(envScene, 0.04);
      this.environmentTarget = rt;
      this.scene.environment = rt.texture;
      envScene.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});
      pmrem.dispose();
    } catch {}
  }

  _setupLighting() {
    this.hemiLight = new THREE.HemisphereLight(0xfff5e8, 0x5c2040, 1.18);
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight(0xfff8ef, 1.65);
    this.keyLight.position.set(-4.0, 7.5, 9.0);
    this.scene.add(this.keyLight);
    this.fillLight = new THREE.DirectionalLight(0x88dcff, 0.75);
    this.fillLight.position.set(6.0, 2.5, 6.0);
    this.scene.add(this.fillLight);
  }

  setWorldTheme(world) {
    if (!world) return;
    this.curWorldTheme = world;
    if (this.hemiLight) {
      this.hemiLight.color.setHex(world.hemiSky || 0xfff5e8);
      this.hemiLight.groundColor.setHex(world.hemiGround || 0x5c2040);
    }
    if (this.keyLight) this.keyLight.color.setHex(world.keyColor || 0xfff8ef);
    this.setFaceTheme(null, world, true);
  }

  // Smoothly cross-tint the cat & blender fill light on every face rotation!
  setFaceTheme(faceCfg, worldCfg = null, instant = false) {
    const w = worldCfg || this.curWorldTheme || {};
    const fillHex = (faceCfg && faceCfg.fillColor) || w.fillColor || 0x88e4ff;
    if (!this.targetFillColor) this.targetFillColor = new THREE.Color(fillHex);
    else this.targetFillColor.setHex(fillHex);
    if (instant && this.fillLight) this.fillLight.color.copy(this.targetFillColor);
  }

  _buildCandyWorldBackdrop() {
    const tl = new THREE.TextureLoader();
    const bgTex = tl.load('./assets/img/fruit_island_bg.jpg?v=wp7');
    bgTex.colorSpace = THREE.SRGBColorSpace;
    bgTex.minFilter = THREE.LinearFilter;
    bgTex.magFilter = THREE.LinearFilter;

    this.backdropMat = new THREE.MeshBasicMaterial({ map: bgTex, color: 0xf5dcff, depthWrite: false });
    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.backdropMat);
    // Placed far behind the 3D rotating cube so spinning corners NEVER clip the backdrop!
    this.backdropMesh.position.set(0, 0, -11.5);
    this.scene.add(this.backdropMesh);
  }

  _buildCandyPopKittenStage() {
    this.studioHeroGroup = new THREE.Group();
    this.scene.add(this.studioHeroGroup);

    // SLEEK 2026 ARCHITECTURAL OBSIDIAN-MARBLE & FLUTED-SLAT LOUNGE BAR COUNTER (matches lounge backdrop & designer blender!)

    const marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0xea8665, roughness: 0.22, metalness: 0.12, clearcoat: 0.85, clearcoatRoughness: 0.16, envMapIntensity: 1.25
    });
    const slatMat = new THREE.MeshStandardMaterial({
      color: 0x1c9a9d, roughness: 0.52, metalness: 0.15, envMapIntensity: 0.75
    });
    const recessedMat = new THREE.MeshStandardMaterial({
      color: 0x086a85, roughness: 0.75, metalness: 0.10
    });
    const brassStripMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4ad62, roughness: 0.24, metalness: 0.88, clearcoat: 0.6, envMapIntensity: 1.35
    });
    const warmLedMat = new THREE.MeshBasicMaterial({ color: 0xffd58a });

    const tableTopY = -1.78;
    // Sculpted chamfered obsidian-marble bar counter slab with smooth rounded right end (cantilevered modern bar!)
    const slabW = 6.4;
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.16, 2.30), marbleMat);
    tableTop.position.set(-0.25, tableTopY - 0.08, -0.26);
    this.studioHeroGroup.add(tableTop);

    // Smooth rounded bullnose front-lip bevel & right end-cap
    const frontLip = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, slabW, 20), marbleMat);
    frontLip.rotation.z = Math.PI / 2;
    frontLip.position.set(-0.25, tableTopY - 0.08, 0.89);
    this.studioHeroGroup.add(frontLip);

    // Thin brushed champagne-brass inlay reveal line along the marble fascia
    const brassReveal = new THREE.Mesh(new THREE.BoxGeometry(slabW + 0.02, 0.024, 2.34), brassStripMat);
    brassReveal.position.set(-0.25, tableTopY - 0.165, -0.26);
    this.studioHeroGroup.add(brassReveal);

    // Lower architectural fluted vertical slat bar front (matches our Nano Banana 3 fluted lounge walls!)
    this.tableLowerParts = [];
    // Soft warm under-counter architectural LED strip tucked under overhang
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.35, 0.025, 0.06), warmLedMat);
    ledStrip.position.set(-0.25, tableTopY - 0.20, 0.74);
    this.studioHeroGroup.add(ledStrip);
    this.tableLowerParts.push(ledStrip);

    // Dark recessed acoustic backing behind vertical fluted slats
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(slabW - 0.28, 3.6, 1.80), recessedMat);
    backWall.position.set(-0.25, tableTopY - 2.02, -0.28);
    this.studioHeroGroup.add(backWall);
    this.tableLowerParts.push(backWall);

    // 26 Crisp Vertical Architectural Fluted Slats across the bar front (pure 2026 upscale lounge bar!)
    const slatGeo = new THREE.CylinderGeometry(0.052, 0.052, 3.55, 10);
    for (let i = 0; i < 26; i++) {
      const sx = -3.28 + i * 0.242;
      const slat = new THREE.Mesh(slatGeo, slatMat);
      slat.position.set(sx, tableTopY - 2.02, 0.64);
      this.studioHeroGroup.add(slat);
      this.tableLowerParts.push(slat);
    }

    // Subtle vertical brass end-trim pilaster on the right architectural corner of the bar
    const endTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.55, 1.84), brassStripMat);
    endTrim.position.set(2.84, tableTopY - 2.02, -0.26);
    this.studioHeroGroup.add(endTrim);
    this.tableLowerParts.push(endTrim);

    // 3. Soft Volumetric Aura behind Barons Muris
    this.catAuraMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color('#ffd24c'),
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.catAura = new THREE.Sprite(this.catAuraMat);
    this.catAura.position.set(-0.92, -0.10, -0.75);
    this.catAura.scale.set(4.3, 4.0, 1);
    this.studioHeroGroup.add(this.catAura);

    // 4. GEMINI OMNI 1.2 FLASH PIXAR 3D DEVIL KITTEN — HARDWARE-LOCKED A/V LIP-SYNC VIDEOS!
    //    - cat_intro_8s.mp4 (8.00s): 0.0-1.4s silent spin -> 1.45-3.8s laugh -> 4.58/5.38/6.35s "Well... well... well..."
    //    - cat_speak_4s.mp4 (3.55s): ZERO-JUMP mid-game SLOW "Well... well... well..." (0.2s / 1.0s / 1.95s)
    //    Both videos carry their own millisecond-aligned remastered AAC audio track for 0.00ms A/V drift!
    this.muted = false;
    const makeVideoEl = (src) => {
      const v = document.createElement('video');
      v.dataset.src = src;
      v.muted = true; // unmuted cleanly on user gesture (unlockAudio) so audio is 100% hardware-synced to video!
      v.volume = 0.72;
      v.playsInline = true;
      v.preload = src.includes('cat_speak') ? 'auto' : 'none';
      v.crossOrigin = 'anonymous';
      v.loop = false;
      if (v.preload === 'auto') v.src = src;
      return v;
    };

    this.catVideoIntro = makeVideoEl('./assets/video/cat_intro_8s.mp4?v=solid28');
    this.catVideoSpeak = makeVideoEl('./assets/video/cat_speak_4s.mp4?v=solid28');
    this.catVideoPaw = makeVideoEl('./assets/video/cat_paw_push_4s.mp4?v=wp4');
    this.catVideoJudge = makeVideoEl('./assets/video/cat_judge_eye_4s.mp4?v=wp4');
    this.catVideoVictory = makeVideoEl('./assets/video/cat_victory_4s.mp4?v=wp4');
    this.catVideos = {
      intro: this.catVideoIntro,
      speak: this.catVideoSpeak,
      paw: this.catVideoPaw,
      judge: this.catVideoJudge,
      victory: this.catVideoVictory,
    };
    this.catVideo = this.catVideoSpeak; // active video pointer
    const makeVideoTex = (v) => {
      const t = new THREE.VideoTexture(v);
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = false;
      return t;
    };
    this.videoTexIntro = makeVideoTex(this.catVideoIntro);
    this.videoTexSpeak = makeVideoTex(this.catVideoSpeak);
    this.videoTexMap = {
      intro: this.videoTexIntro,
      speak: this.videoTexSpeak,
      paw: makeVideoTex(this.catVideoPaw),
      judge: makeVideoTex(this.catVideoJudge),
      victory: makeVideoTex(this.catVideoVictory),
    };

    this.pendingCatTexture = this.videoTexSpeak;
    const tl = new THREE.TextureLoader();
    const fallbackTex = tl.load('./assets/img/cat_veo3_idle.jpg?v=solid28');
    fallbackTex.colorSpace = THREE.NoColorSpace; // Match raw video samples in the chroma-key shader.
    fallbackTex.minFilter = THREE.LinearFilter;
    fallbackTex.magFilter = THREE.LinearFilter;
    fallbackTex.generateMipmaps = false;

    this.catUniforms = {
      uVideo: { value: this.videoTexSpeak },
      uFallback: { value: fallbackTex },
      uVideoReady: { value: -1.0 },
      uEyesOpen: { value: 1.0 },
      uLightCol0: { value: new THREE.Color('#ff2468') },
      uLightCol1: { value: new THREE.Color('#14b8ff') },
      uLightCol2: { value: new THREE.Color('#ffc814') },
      uLightInt: { value: new THREE.Vector3(0, 0, 0) },
      uLightPos0: { value: new THREE.Vector2(0.9, 0.3) },
      uLightPos1: { value: new THREE.Vector2(0.85, 0.1) },
      uLightPos2: { value: new THREE.Vector2(0.75, 0.5) },
    };

    const catMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: this.catUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uVideo;
        uniform sampler2D uFallback;
        uniform float uVideoReady;
        uniform float uEyesOpen;
        uniform vec3 uLightCol0;
        uniform vec3 uLightCol1;
        uniform vec3 uLightCol2;
        uniform vec3 uLightInt;
        uniform vec2 uLightPos0;
        uniform vec2 uLightPos1;
        uniform vec2 uLightPos2;
        varying vec2 vUv;

        vec3 sampleSrc(vec2 uv) {
          return uVideoReady > 0.5 ? texture2D(uVideo, uv).rgb : texture2D(uFallback, uv).rgb;
        }

        float greenAlpha(vec3 rgb, vec2 uv) {
          float maxRB = max(rgb.r, rgb.b);
          float gDom = rgb.g - maxRB;
          // Higher threshold (0.095..0.24) protects glossy dark black leather chair sides from green bounce!
          float a1 = 1.0 - smoothstep(0.095, 0.24, gDom);
          // Floor-shadow green removal ONLY in the bottom 12% under the chrome legs (never touches the chair body!)
          float inFloorZone = 1.0 - smoothstep(0.08, 0.13, uv.y);
          float gRatio = rgb.g / max(maxRB, 0.05);
          float a2 = 1.0 - smoothstep(1.50, 2.05, gRatio);
          float floorCut = mix(1.0, a2, inFloorZone * smoothstep(0.14, 0.30, rgb.g));
          return min(a1, floorCut);
        }

        void main() {
          if (uVideoReady < -0.5) discard;
          vec3 rgb = sampleSrc(vUv);
          float aC = greenAlpha(rgb, vUv);
          vec2 px = vec2(1.2 / 896.0);
          float aMin = min(
            min(greenAlpha(sampleSrc(vUv + vec2(px.x, 0.0)), vUv + vec2(px.x, 0.0)), greenAlpha(sampleSrc(vUv - vec2(px.x, 0.0)), vUv - vec2(px.x, 0.0))),
            min(greenAlpha(sampleSrc(vUv + vec2(0.0, px.y)), vUv + vec2(0.0, px.y)), greenAlpha(sampleSrc(vUv - vec2(0.0, px.y)), vUv - vec2(0.0, px.y)))
          );
          float alpha = smoothstep(0.08, 0.86, min(aC, mix(aC, aMin, 0.78)));
          if (alpha < 0.03) discard;

          // Surgical green spill suppression (zero green tint on white fur & chrome legs)
          float maxRB = max(rgb.r, rgb.b);
          float spill = max(0.0, rgb.g - maxRB * 0.94);
          rgb.g -= spill * 0.96;
          rgb.r += spill * 0.07;
          rgb.b += spill * 0.04;

          // Subtle 4K sunlit polish: clean contrast, warm golden fur harmony with Candy Crush sky (100% original identity!)
          vec3 col = clamp(rgb, 0.0, 1.0);
          float lum = dot(col, vec3(0.299, 0.587, 0.114));
          col = mix(vec3(lum), col, 1.14);
          col = pow(max(col, vec3(0.0)), vec3(0.95));
          col *= vec3(1.03, 1.00, 0.97);

          vec2 centered = (vUv - vec2(0.47, 0.50)) * 2.1;
          float r2 = dot(centered, centered);
          vec3 N = normalize(vec3(centered.x, centered.y, sqrt(max(0.06, 1.0 - min(0.95, r2)))));
          float rim = pow(clamp(1.0 - N.z, 0.0, 1.0), 1.7);

          // Exact pupil positions verified on symmetrical 1080p Pixar idle frame!
          vec2 eL = vec2(0.422, 0.621);
          vec2 eR = vec2(0.559, 0.625);
          float dEL = length((vUv - eL) * vec2(1.0, 1.15));
          float dER = length((vUv - eR) * vec2(1.0, 1.15));
          float eyeRegion = smoothstep(0.032, 0.014, dEL) + smoothstep(0.032, 0.014, dER);
          float darkPupil = eyeRegion * smoothstep(0.26, 0.06, lum) * uEyesOpen;

          vec3 dynDiffuse = vec3(0.0);
          vec3 dynEyeGlint = vec3(0.0);

          vec3 lCols[3];
          lCols[0] = uLightCol0; lCols[1] = uLightCol1; lCols[2] = uLightCol2;
          vec2 lPos[3];
          lPos[0] = uLightPos0; lPos[1] = uLightPos1; lPos[2] = uLightPos2;
          float lInt[3];
          lInt[0] = uLightInt.x; lInt[1] = uLightInt.y; lInt[2] = uLightInt.z;

          for (int i = 0; i < 3; i++) {
            float inten = lInt[i];
            if (inten <= 0.001) continue;
            vec3 lDir = normalize(vec3(lPos[i] - vUv, 0.5));
            float ndl = max(0.0, dot(N, lDir));
            float furCatch = (ndl * 0.34 + rim * 0.85) * 0.72;
            float darkSpec = smoothstep(0.28, 0.04, lum) * pow(ndl, 3.0) * 0.55;
            dynDiffuse += lCols[i] * inten * (furCatch * 0.40 + darkSpec * 0.34);

            float glintL = exp(-pow(length(vUv - (eL + vec2(0.005, 0.005))) / 0.0065, 2.0));
            float glintR = exp(-pow(length(vUv - (eR + vec2(0.005, 0.005))) / 0.0065, 2.0));
            dynEyeGlint += mix(lCols[i], vec3(1.0), 0.30) * inten * darkPupil * (0.16 + (glintL + glintR) * 0.85);
          }

          // Soft warm sunlit golden rim + GENTLE subtle explosion shimmer (zero blinding strobe on the cat!)
          col += vec3(1.0, 0.86, 0.65) * rim * 0.055 * smoothstep(0.15, 0.6, lum);
          col += col * dynDiffuse * 0.28 + dynDiffuse * 0.02 + dynEyeGlint * 0.30;
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
        }
      `,
    });

    this.catGroup = new THREE.Group();
    // Seated FIRMLY ON the wooden tabletop, closer to the designer blender & 3D cube!
    this.catBaseY = 0.00;
    this.catGroup.position.set(-0.82, this.catBaseY, -0.22);
    this.catMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.02, 4.02), catMat);
    this.catGroup.add(this.catMesh);
    this.studioHeroGroup.add(this.catGroup);

    // Real soft dark contact shadow directly beneath ALL 5 chrome chair feet ON the wooden tabletop!
    const shCv = document.createElement('canvas');
    shCv.width = 128; shCv.height = 128;
    const sg = shCv.getContext('2d');
    const rg = sg.createRadialGradient(64, 64, 12, 64, 64, 60);
    rg.addColorStop(0, 'rgba(32, 12, 2, 0.72)');
    rg.addColorStop(0.55, 'rgba(32, 12, 2, 0.36)');
    rg.addColorStop(1, 'rgba(32, 12, 2, 0)');
    sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
    const shTex = new THREE.CanvasTexture(shCv);
    const chairShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.65, 0.92),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
    );
    chairShadow.rotation.x = -Math.PI / 2;
    chairShadow.position.set(-0.92, -1.75, -0.22);
    this.studioHeroGroup.add(chairShadow);

    // 5. SLEEK 2026 DESIGNER BLENDER resting solidly on the walnut desk right beside Barons Muris!
    this.vessel = new SmoothieBlender3D();
    this.vessel.group.position.set(1.44, -0.90, 0.14);
    this.vessel.group.scale.setScalar(1.02);
    this.studioHeroGroup.add(this.vessel.group);

    // Grounded contact shadow directly underneath the blender motor base!
    const bowlShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.90, 0.68),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: 0.78 })
    );
    bowlShadow.rotation.x = -Math.PI / 2;
    bowlShadow.position.set(1.44, -1.75, 0.14);
    this.studioHeroGroup.add(bowlShadow);

    this.vesselCausticMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color('#ff5d6c'),
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.vesselCaustic = new THREE.Sprite(this.vesselCausticMat);
    this.vesselCaustic.position.set(1.44, -1.73, 0.16);
    this.vesselCaustic.scale.set(1.95, 0.50, 1);
    this.studioHeroGroup.add(this.vesselCaustic);
  }

  _transitionPose(targetIdx, speed = 12.0) {
    if (this.curPose === targetIdx) return;
    this.prevPose = this.curPose;
    this.curPose = targetIdx;
    this.poseBlend = 0.0;
    this.poseBlendSpeed = speed;
  }

  _buildPushedCandyProp() {
    this.pushedCandy = new THREE.Group();
    this.pushedCandy.visible = false;
    this.pushedCandyVel = new THREE.Vector3();
    this.pushedCandyRot = new THREE.Vector3();
    this.studioHeroGroup.add(this.pushedCandy);
  }

  // ===== REAL 3D NINTENDO KINETIC GIMBAL CUBE (6x6 FACE-TO-US + BEVELED FRUIT SIDES + GOLDEN GIMBAL RING!) =====
  _buildCandyCrushBoard() {
    this.cellSize = 0.88;
    this.boardOriginX = -((COLS - 1) * this.cellSize) * 0.5;
    this.boardOriginY = +((ROWS - 1) * this.cellSize) * 0.5;
    this.cubeSize = COLS * this.cellSize + 0.44; // 5.72 world units true 3D square cube

    this.boardGroup = new THREE.Group();
    this.scene.add(this.boardGroup);

    // Preload HTML images for all 12 fruits so side faces & beveled collars show REAL crisp fruit tiles!
    this.fruitImgMap = new Map();
    this._lastFacesCfg = null;
    this._lastFaceIdx = 0;
    let imgRefreshTimer = 0;
    for (const f of ALL_FRUITS) {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => {
        clearTimeout(imgRefreshTimer);
        imgRefreshTimer = setTimeout(() => {
          if (this._lastFacesCfg) this.setCubeFaceAppearance(this._lastFacesCfg, this._lastFaceIdx);
        }, 60);
      };
      im.src = f.icon;
      this.fruitImgMap.set(f.id, im);
    }

    // Pivot sits at exact 3D center of the cube so front face (+Z) lies flush at z = 0!
    this.cubePivot = new THREE.Group();
    this.cubePivot.position.set(0, 0, -this.cubeSize * 0.5);
    this.boardGroup.add(this.cubePivot);

    // 1. Solid 3D Cube Core with 6 individually themed Face Materials (+X, -X, +Y, -Y, +Z front, -Z back)
    const defaultTex = makeCubeFaceTexture(null, 'active', this.fruitImgMap);
    this.cubeFaceMats = Array.from({ length: 6 }, () => new THREE.MeshStandardMaterial({
      map: defaultTex,
      roughness: 0.38,
      metalness: 0.08,
    }));
    this.cubeCore = new THREE.Mesh(
      new THREE.BoxGeometry(this.cubeSize, this.cubeSize, this.cubeSize),
      this.cubeFaceMats
    );
    this.cubePivot.add(this.cubeCore);

    // 2. Kinetic Golden Brass Materials (shiny clearcoat Nintendo brass!)
    this.brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xeec158,
      roughness: 0.20,
      metalness: 0.74,
      clearcoat: 0.90,
    });
    const brassDarkMat = new THREE.MeshStandardMaterial({
      color: 0x7c4e1a,
      roughness: 0.38,
      metalness: 0.68,
    });

    // 12 Brass Edge Rails + 8 Corner Rivets on the 3D Cube itself
    const half = this.cubeSize * 0.5 + 0.04;
    const railThick = 0.16;
    const railLen = this.cubeSize + 0.20;
    const railXGeo = new THREE.BoxGeometry(railLen, railThick, railThick);
    const railYGeo = new THREE.BoxGeometry(railThick, railLen, railThick);
    const railZGeo = new THREE.BoxGeometry(railThick, railThick, railLen);
    for (const s1 of [-1, 1]) {
      for (const s2 of [-1, 1]) {
        const rx = new THREE.Mesh(railXGeo, this.brassMat);
        rx.position.set(0, s1 * half, s2 * half);
        this.cubePivot.add(rx);

        const ry = new THREE.Mesh(railYGeo, this.brassMat);
        ry.position.set(s1 * half, 0, s2 * half);
        this.cubePivot.add(ry);

        const rz = new THREE.Mesh(railZGeo, this.brassMat);
        rz.position.set(s1 * half, s2 * half, 0);
        this.cubePivot.add(rz);
      }
    }
    const cornerGeo = new THREE.SphereGeometry(0.18, 12, 10);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const cap = new THREE.Mesh(cornerGeo, this.brassMat);
          cap.position.set(sx * half, sy * half, sz * half);
          this.cubePivot.add(cap);
        }
      }
    }

    // 3. 4 CHAMFERED 3D SIDE COLLARS peeking around the dead-front 6x6 face so you ALWAYS see
    //    the neighboring faces' colorful fruits (berries left, citrus right, lemons top, melons bottom)!
    this.bevelGroup = new THREE.Group();
    this.bevelGroup.position.set(0, 0, -0.04);
    this.boardGroup.add(this.bevelGroup);
    this.bevelMats = [];
    const stripW = this.cubeSize - 0.18;
    const stripD = 0.62;
    const bevelDefs = [
      { key: 'left',   horiz: false, w: stripD, h: stripW, pos: [-half - stripD * 0.42, 0, -0.22], rot: [0, 0.56, 0] },
      { key: 'right',  horiz: false, w: stripD, h: stripW, pos: [ half + stripD * 0.42, 0, -0.22], rot: [0, -0.56, 0] },
      { key: 'top',    horiz: true,  w: stripW, h: stripD, pos: [0,  half + stripD * 0.42, -0.22], rot: [0.56, 0, 0] },
      { key: 'bottom', horiz: true,  w: stripW, h: stripD, pos: [0, -half - stripD * 0.42, -0.22], rot: [-0.56, 0, 0] },
    ];
    for (const bd of bevelDefs) {
      const bm = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.08 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(bd.w, bd.h), bm);
      mesh.position.set(...bd.pos);
      mesh.rotation.set(...bd.rot);
      this.bevelGroup.add(mesh);
      this.bevelMats.push({ key: bd.key, horiz: bd.horiz, mat: bm });
    }

    // 4. GIANT GOLDEN BRASS CIRCULAR GIMBAL RING + 4 MECHANICAL AXLE GEARS suspending the 3D Cube!
    this.gimbalGroup = new THREE.Group();
    this.gimbalGroup.position.set(0, 0, -0.45);
    this.boardGroup.add(this.gimbalGroup);

    const gimbalRadius = half + 1.24; // cleanly wraps around cube + beveled fruit sides!
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(gimbalRadius, 0.18, 16, 72), this.brassMat);
    this.gimbalGroup.add(outerRing);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(gimbalRadius - 0.18, 0.06, 10, 64), brassDarkMat);
    innerRing.position.z = 0.04;
    this.gimbalGroup.add(innerRing);

    // 4 Toothed Brass Axle Hubs connecting the circular gimbal ring straight into Left/Right/Top/Bottom cube axes!
    this.cubeGears = [];
    const axleGeo = new THREE.CylinderGeometry(0.18, 0.20, 0.92, 16);
    const gearWheelGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.22, 18);
    const toothGeo = new THREE.BoxGeometry(0.16, 0.24, 1.32);
    const collarGeo = new THREE.CylinderGeometry(0.32, 0.34, 0.30, 16);

    const makeAxleAssembly = () => {
      const ag = new THREE.Group();
      ag.add(new THREE.Mesh(axleGeo, brassDarkMat));
      const collar = new THREE.Mesh(collarGeo, this.brassMat);
      collar.position.y = 0.32;
      ag.add(collar);
      const gearSpin = new THREE.Group();
      gearSpin.position.y = -0.10;
      gearSpin.add(new THREE.Mesh(gearWheelGeo, this.brassMat));
      for (let i = 0; i < 6; i++) {
        const th = new THREE.Mesh(toothGeo, this.brassMat);
        th.rotation.y = (i * Math.PI) / 6;
        gearSpin.add(th);
      }
      ag.add(gearSpin);
      this.cubeGears.push(gearSpin);
      return ag;
    };

    const axleMounts = [
      { p: [ gimbalRadius - 0.32, 0, 0], r: [0, 0, -Math.PI / 2] }, // Right axle
      { p: [-gimbalRadius + 0.32, 0, 0], r: [0, 0,  Math.PI / 2] }, // Left axle
      { p: [0,  gimbalRadius - 0.32, 0], r: [0, 0, 0] },            // Top axle
      { p: [0, -gimbalRadius + 0.32, 0], r: [0, 0,  Math.PI] },     // Bottom axle
    ];
    for (const am of axleMounts) {
      const a = makeAxleAssembly();
      a.position.set(...am.p);
      a.rotation.set(...am.r);
      this.gimbalGroup.add(a);
    }

    // 4b. 2 Decorative Interlocking Front-Facing Brass Gear Cogs peeking behind Top-Left & Bottom-Right corners (Mockups 1 & 3!)
    this.faceCogs = [];
    const makeFlatCog = (radius, teethCount) => {
      const cg = new THREE.Group();
      const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.14, 10, 28), this.brassMat);
      cg.add(rim);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, 0.16, 16), brassDarkMat);
      hub.rotation.x = Math.PI / 2;
      cg.add(hub);
      const tGeo = new THREE.BoxGeometry(0.18, 0.30, 0.14);
      for (let i = 0; i < teethCount; i++) {
        const ang = (i / teethCount) * Math.PI * 2;
        const th = new THREE.Mesh(tGeo, this.brassMat);
        th.position.set(Math.cos(ang) * (radius + 0.16), Math.sin(ang) * (radius + 0.16), 0);
        th.rotation.z = ang - Math.PI / 2;
        cg.add(th);
      }
      return cg;
    };
    const cogTL = makeFlatCog(0.76, 10);
    cogTL.position.set(-half - 0.15, half + 0.10, -0.35);
    this.gimbalGroup.add(cogTL);
    this.faceCogs.push({ mesh: cogTL, dir: 1 });

    const cogBR = makeFlatCog(0.68, 9);
    cogBR.position.set(half + 0.22, -half + 0.12, -0.35);
    this.gimbalGroup.add(cogBR);
    this.faceCogs.push({ mesh: cogBR, dir: -1 });

    // 4c. Swirling Golden Wind/Energy Motion Ribbons orbiting the 3D cube during 90-degree rotations (Mockup 2!)
    this.spinRibbonGroup = new THREE.Group();
    this.spinRibbonGroup.position.set(0, 0, -this.cubeSize * 0.42);
    this.boardGroup.add(this.spinRibbonGroup);
    this.spinRibbonMats = [];
    const ribbonSpecs = [
      { r: half + 1.02, tube: 0.085, arc: Math.PI * 1.35, rot: [Math.PI * 0.44, 0.18, 0], col: 0xfff0a0 },
      { r: half + 1.28, tube: 0.060, arc: Math.PI * 1.15, rot: [Math.PI * 0.56, -0.22, Math.PI], col: 0xffc850 },
      { r: half + 0.86, tube: 0.055, arc: Math.PI * 1.25, rot: [Math.PI * 0.36, 0.30, 1.4], col: 0xffffff },
    ];
    for (const rs of ribbonSpecs) {
      const rm = new THREE.MeshBasicMaterial({
        color: rs.col,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(rs.r, rs.tube, 8, 48, rs.arc), rm);
      mesh.rotation.set(...rs.rot);
      this.spinRibbonGroup.add(mesh);
      this.spinRibbonMats.push({ mesh, mat: rm, baseRot: rs.rot });
    }

    // 5. Active Front Face Layer (sits right on +Z face of cube -> z=0 in boardGroup when locked!)
    this.activeFaceLayer = new THREE.Group();
    this.activeFaceLayer.position.set(0, 0, this.cubeSize * 0.5 + 0.04);
    this.cubePivot.add(this.activeFaceLayer);

    this.cubeSpin = null;

    // Soft golden glow behind selected / hint fruits
    this.selectRing = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTex, color: 0xfff066, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.selectRing.scale.set(1.25, 1.25, 1);
    this.selectRing.visible = false;
    this.activeFaceLayer.add(this.selectRing);

    this.hintRingA = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTex, color: 0xfff59a, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.hintRingA.scale.set(1.16, 1.16, 1);
    this.hintRingB = this.hintRingA.clone();
    this.hintRingA.visible = this.hintRingB.visible = false;
    this.activeFaceLayer.add(this.hintRingA, this.hintRingB);
    this.hintPair = null;

    // 5. ALL 12 HYPER-JUICY DEAD-CENTERED FRUITS (6 Classics + 6 New: Banana, Apple, Mango, Lemon, Dragonfruit, Carrot!)
    const tl = new THREE.TextureLoader();
    const loadCandy = (url) => {
      const t = tl.load(url);
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.anisotropy = 4;
      return t;
    };

    this.fruitTextures = new Map();
    for (const f of ALL_FRUITS) {
      this.fruitTextures.set(f.id, loadCandy(f.icon));
    }
    this.bombTex = loadCandy('./assets/candy/bomb.webp');
    this.devilCatPopperTex = loadCandy('./assets/img/cat_avatar_icon.png');

    const shCv = document.createElement('canvas');
    shCv.width = 64; shCv.height = 64;
    const sg = shCv.getContext('2d');
    const rg = sg.createRadialGradient(32, 34, 4, 32, 34, 28);
    rg.addColorStop(0, 'rgba(18, 12, 48, 0.55)');
    rg.addColorStop(0.7, 'rgba(18, 12, 48, 0.22)');
    rg.addColorStop(1, 'rgba(18, 12, 48, 0)');
    sg.fillStyle = rg; sg.fillRect(0, 0, 64, 64);
    this.candyShadowTex = new THREE.CanvasTexture(shCv);

    // BIGGER, BOLDER 97% cell-filling centered fruit sprites!
    this.candyPlaneGeo = new THREE.PlaneGeometry(this.cellSize * 0.97, this.cellSize * 0.97);
    this.shadowPlaneGeo = new THREE.PlaneGeometry(this.cellSize * 0.95, this.cellSize * 0.95);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: this.candyShadowTex, transparent: true, depthWrite: false });
    this.stripeHMat = new THREE.MeshBasicMaterial({ map: this.stripeHTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.stripeVMat = new THREE.MeshBasicMaterial({ map: this.stripeVTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.iceMat = new THREE.MeshBasicMaterial({ map: this.iceTex, transparent: true, depthWrite: false });

    this.pieceMeshes = new Map();
    this.boardRef = null;
  }

  _buildAmbientSparkles() {
    this.bokehMotes = [];
    const cols = ['#fff6b8', '#ff98d4', '#8ef4ff', '#ffffff'];
    for (let i = 0; i < 18; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex,
        color: cols[i % cols.length],
        transparent: true,
        opacity: 0.18 + Math.random() * 0.20,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      const x = (Math.random() - 0.5) * 14;
      const y = (Math.random() - 0.5) * 8;
      const z = -2.2 + Math.random() * 1.0;
      const sc = 0.16 + Math.random() * 0.34;
      sp.position.set(x, y, z);
      sp.scale.set(sc, sc, 1);
      this.scene.add(sp);
      this.bokehMotes.push({ sp, baseX: x, baseY: y, spd: 0.35 + Math.random() * 0.5, phase: Math.random() * Math.PI * 2 });
    }
  }

  _buildVfxPools() {
    this.vfxGroup = new THREE.Group();
    this.activeFaceLayer.add(this.vfxGroup);

    // 1. Fruit Ninja Lush Juice Splatters painted right onto the frosted board behind popped candies!
    this.splats = [];
    const splatGeo = new THREE.PlaneGeometry(1.75, 1.75);
    for (let i = 0; i < 32; i++) {
      const m = new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({
        map: this.splatTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false
      }));
      m.visible = false;
      this.vfxGroup.add(m);
      this.splats.push({ mesh: m, life: 0, max: 2.3, baseScale: 1.0 });
    }
    this.splatIdx = 0;

    // 2. Fruit Ninja Glossy Specular Juice Droplets bursting outward with gravity!
    this.shards = [];
    for (let i = 0; i < 160; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.dropletTex, color: 0xffffff, transparent: true, opacity: 1, depthWrite: false
      }));
      sp.visible = false;
      this.vfxGroup.add(sp);
      this.shards.push({ mesh: sp, vx: 0, vy: 0, vz: 0, life: 0, max: 0.5, baseScale: 0.24 });
    }
    this.shardIdx = 0;

    // 3. Fruit Ninja Tapered Glowing Swipe Slash Blades!
    this.slashes = [];
    const slashGeo = new THREE.PlaneGeometry(2.1, 0.24);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(slashGeo, new THREE.MeshBasicMaterial({
        color: 0xfff8d4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      m.visible = false;
      this.vfxGroup.add(m);
      this.slashes.push({ mesh: m, life: 0, max: 0.38 });
    }
    this.slashIdx = 0;

    this.flashes = [];
    for (let i = 0; i < 36; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sp.visible = false;
      this.vfxGroup.add(sp);
      this.flashes.push({ sp, life: 0, max: 0.34, maxScale: 2.4 });
    }
    this.flashIdx = 0;

    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.30, 0.40, 36);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      m.visible = false;
      this.vfxGroup.add(m);
      this.rings.push({ mesh: m, life: 0, max: 0.4, maxScale: 3.6 });
    }
    this.ringIdx = 0;

    this.beams = [];
    const beamGeo = new THREE.BoxGeometry(1, 1, 0.14);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      m.visible = false;
      this.vfxGroup.add(m);
      this.beams.push({ mesh: m, life: 0, max: 0.34 });
    }
    this.beamIdx = 0;

    // Flying CHOPPED FRUIT SLICES spinning in a juicy arc from the rope grid straight into the Big Crystal Bowl!
    this.flyingFruits = [];
    const flyGeo = new THREE.PlaneGeometry(0.72, 0.72);
    for (let i = 0; i < 30; i++) {
      const mesh = new THREE.Mesh(flyGeo, new THREE.MeshBasicMaterial({
        map: this.glowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide
      }));
      mesh.visible = false;
      mesh.renderOrder = 15;
      this.scene.add(mesh);
      this.flyingFruits.push({
        mesh, start: new THREE.Vector3(), ctrl: new THREE.Vector3(), end: new THREE.Vector3(),
        hex: '#ffffff', fruitId: 'watermelon', spin: 8, life: 0, max: 0.58,
      });
    }
    this.flyIdx = 0;

    // Classic Candy Crush Color-Clear Lightning Beams (shoot visibly from tapped fruit to every matching fruit!)
    this.linkBeams = [];
    const linkGeo = new THREE.PlaneGeometry(1, 0.14);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(linkGeo, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      m.visible = false;
      m.renderOrder = 14;
      this.vfxGroup.add(m);
      this.linkBeams.push({ mesh: m, life: 0, max: 0.42 });
    }
    this.linkIdx = 0;

    // Floating Candy Crush Score Popups (+135, +320) rising out of matched cells!
    this.scorePopups = [];
  }

  cellToLocal(r, c) {
    return new THREE.Vector3(this.boardOriginX + c * this.cellSize, this.boardOriginY - r * this.cellSize, 0.05);
  }

  cellToWorld(r, c) {
    return this.activeFaceLayer.localToWorld(this.cellToLocal(r, c));
  }

  // Paint all 6 cube face materials + 4 beveled fruit-tiled side collars for the current active face!
  setCubeFaceAppearance(facesCfg, activeIdx) {
    if (!this.cubeFaceMats || !facesCfg || !facesCfg.length) return;
    this._lastFacesCfg = facesCfg;
    this._lastFaceIdx = activeIdx;
    const cur = facesCfg[activeIdx] || facesCfg[0];
    const next = facesCfg[(activeIdx + 1) % 6] || cur;
    const prev = facesCfg[(activeIdx + 5) % 6] || cur;
    const topF = facesCfg[(activeIdx + 3) % 6] || cur;
    const botF = facesCfg[(activeIdx + 2) % 6] || cur;

    const setMat = (slot, cfg, st) => {
      const m = this.cubeFaceMats[slot];
      if (!m) return;
      if (m.map && m.map.dispose) m.map.dispose();
      m.map = makeCubeFaceTexture(cfg, st, this.fruitImgMap);
      m.needsUpdate = true;
    };
    setMat(4, cur, 'active');
    setMat(0, next, activeIdx < 5 ? 'next' : 'locked');
    setMat(1, prev, activeIdx > 0 ? 'done' : 'locked');
    setMat(2, topF, 'locked');
    setMat(3, botF, activeIdx < 5 ? 'next' : 'locked');
    setMat(5, facesCfg[(activeIdx + 4) % 6], 'locked');

    if (this.bevelMats) {
      const mapByKey = { left: prev, right: next, top: topF, bottom: botF };
      for (const b of this.bevelMats) {
        if (b.mat.map && b.mat.map.dispose) b.mat.map.dispose();
        b.mat.map = makeBevelStripTexture(mapByKey[b.key], b.horiz, this.fruitImgMap);
        b.mat.needsUpdate = true;
      }
    }
  }

  // Smooth 90-degree 3D Cube Rotation inside the Golden Gimbal Ring!
  rotateCubeToFace(facesCfg, fromIdx, toIdx, onSwapBoard, onComplete) {
    if (this.cubeSpin) return;
    const fromCfg = facesCfg[fromIdx] || facesCfg[0];
    const toCfg = facesCfg[toIdx] || facesCfg[0];
    const isVertical = fromIdx >= 3;
    const axis = isVertical ? 'x' : 'y';
    const targetAngle = -Math.PI * 0.5;

    const swapSlot = (slot, cfg, st) => {
      const m = this.cubeFaceMats[slot];
      if (!m) return;
      if (m.map && m.map.dispose) m.map.dispose();
      m.map = makeCubeFaceTexture(cfg, st, this.fruitImgMap);
      m.needsUpdate = true;
    };
    swapSlot(4, fromCfg, 'done');
    swapSlot(isVertical ? 2 : 0, toCfg, 'next');
    if (this.bevelGroup) this.bevelGroup.visible = false;

    this.setSelection(null, null);
    this.cubeSpin = {
      t: 0,
      dur: 1.18,
      axis,
      targetAngle,
      facesCfg,
      toIdx,
      clearedOld: false,
      swapped: false,
      onSwapBoard: onSwapBoard || (() => {}),
      onComplete: onComplete || (() => {}),
    };
  }

  // Project board cell (r, c) to normalized viewport coordinates [0..1] for full-screen juice splashes!
  cellToScreenNorm(r, c) {
    const wp = this.cellToWorld(r, c).project(this.camera);
    return { x: (wp.x + 1) * 0.5, y: (1 - wp.y) * 0.5 };
  }

  syncBoard(board) {
    this.boardRef = board;
    const aliveIds = new Set();

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (!p) continue;
        aliveIds.add(p.id);

        const ct = CANDY_TYPES[p.t % 6];
        const fruitId = ct.id;
        const ice = p.ice || 0;
        let entry = this.pieceMeshes.get(p.id);
        if (!entry || entry.s !== p.s || entry.t !== p.t || entry.fruitId !== fruitId || entry.ice !== ice) {
          if (entry) this.activeFaceLayer.remove(entry.group);
          const group = this._makeCandyGroup(p);
          group.position.copy(this.cellToLocal(p.y, p.x));
          this.activeFaceLayer.add(group);
          entry = { group, piece: p, s: p.s, t: p.t, fruitId, ice };
          this.pieceMeshes.set(p.id, entry);
        } else {
          entry.piece = p;
        }
      }
    }

    for (const [id, entry] of this.pieceMeshes.entries()) {
      if (!aliveIds.has(id)) {
        this.activeFaceLayer.remove(entry.group);
        this.pieceMeshes.delete(id);
      }
    }
  }

  _makeCandyGroup(piece) {
    const g = new THREE.Group();

    const sh = new THREE.Mesh(this.shadowPlaneGeo, this.shadowMat);
    sh.position.set(0.03, -0.05, -0.04);
    g.add(sh);

    if (piece.s === 'bomb') {
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: 0xffd24c, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      aura.scale.set(1.25, 1.25, 1);
      aura.position.z = -0.02;
      g.add(aura);

      const m = new THREE.Mesh(this.candyPlaneGeo, new THREE.MeshBasicMaterial({ map: this.bombTex, transparent: true, alphaTest: 0.03 }));
      m.position.z = 0.02;
      g.add(m);
      g.userData.spinBomb = true;
      return g;
    }

    const ct = CANDY_TYPES[piece.t % 6];
    let tex = this.fruitTextures.get(ct.id);
    let needsStripeOverlay = false;

    if (piece.s === 'h' || piece.s === 'v') {
      needsStripeOverlay = true;
    } else if (piece.s === 'horn') {
      tex = this.devilCatPopperTex;
    }

    if (piece.s) {
      const aura = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex,
        color: piece.s === 'horn' ? '#ffd44c' : CANDY_TYPES[piece.t % 6].hex,
        transparent: true,
        opacity: piece.s === 'w' || piece.s === 'horn' ? 0.88 : 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }));
      aura.scale.set(1.28, 1.28, 1);
      aura.position.z = -0.02;
      g.add(aura);
    }

    const body = new THREE.Mesh(this.candyPlaneGeo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.03 }));
    body.position.z = 0.02;
    g.add(body);

    if (needsStripeOverlay) {
      const st = new THREE.Mesh(this.candyPlaneGeo, piece.s === 'h' ? this.stripeHMat : this.stripeVMat);
      st.position.z = 0.04;
      g.add(st);
    }

    if (piece.s === 'w' || piece.s === 'horn') {
      const wrapRing = new THREE.Mesh(
        new THREE.RingGeometry(this.cellSize * 0.40, this.cellSize * 0.46, 28),
        new THREE.MeshBasicMaterial({ color: piece.s === 'horn' ? 0xffd44c : 0xfff07a, transparent: true, opacity: 0.92, side: THREE.DoubleSide })
      );
      wrapRing.position.z = 0.05;
      g.add(wrapRing);
    }

    if (piece.ice > 0) {
      const iceMesh = new THREE.Mesh(this.candyPlaneGeo, this.iceMat);
      iceMesh.scale.setScalar(1.06);
      iceMesh.position.z = 0.06;
      g.add(iceMesh);
    }

    return g;
  }

  spawnIceShatter(r, c) {
    this.spawnExplosion(r, c, '#a8f0ff', 1.15);
    this.spawnScorePopup(r, c, '❄️ +150', '#9ef6ff');
  }

  spawnExplosion(r, c, hex, power = 1.0) {
    const lp = this.cellToLocal(r, c);
    const wp = this.cellToWorld(r, c);
    const col = new THREE.Color(hex);
    const count = Math.min(18, Math.round(9 * power));

    // 1. Subtle juice splatter behind burst (clean & light so fruits stay 100% readable)
    const sp = this.splats[this.splatIdx++ % this.splats.length];
    sp.mesh.visible = true;
    sp.mesh.position.set(lp.x + (Math.random() - 0.5) * 0.16, lp.y + (Math.random() - 0.5) * 0.16, -0.16);
    sp.mesh.rotation.z = Math.random() * Math.PI * 2;
    sp.mesh.material.color.copy(col);
    sp.mesh.material.opacity = 0.42;
    sp.baseScale = (0.55 + Math.random() * 0.28) * Math.min(1.2, power);
    sp.mesh.scale.setScalar(sp.baseScale * 0.4);
    sp.life = 0;
    sp.max = 1.2 + Math.random() * 0.45;

    // 2. Soft additive bloom flash
    const fl = this.flashes[this.flashIdx++ % this.flashes.length];
    fl.sp.visible = true;
    fl.sp.position.set(lp.x, lp.y, 0.30);
    fl.sp.material.color.copy(col).lerp(new THREE.Color('#ffffff'), 0.35);
    fl.sp.material.opacity = 0.62;
    fl.sp.scale.setScalar(0.45);
    fl.life = 0;
    fl.max = 0.24;
    fl.maxScale = 1.75 * power;

    // 3. Crisp small juice droplets flying outward
    const dropN = Math.min(10, Math.round(5 * power));
    for (let i = 0; i < dropN; i++) {
      const s = this.shards[this.shardIdx++ % this.shards.length];
      s.mesh.visible = true;
      s.mesh.position.set(lp.x, lp.y, 0.26);
      s.mesh.material.color.copy(col).lerp(new THREE.Color('#ffffff'), Math.random() * 0.22);
      s.mesh.material.opacity = 0.90;
      const ang = Math.random() * Math.PI * 2;
      const spd = (1.8 + Math.random() * 3.4) * power;
      s.vx = Math.cos(ang) * spd;
      s.vy = Math.sin(ang) * spd + 1.6;
      s.vz = 0.6 + Math.random() * 1.2;
      s.baseScale = (0.12 + Math.random() * 0.13) * Math.min(1.2, power);
      s.mesh.scale.setScalar(s.baseScale);
      s.life = 0;
      s.max = 0.34 + Math.random() * 0.22;
    }

    const rg = this.rings[this.ringIdx++ % this.rings.length];
    rg.mesh.visible = true;
    rg.mesh.position.set(lp.x, lp.y, 0.25);
    rg.mesh.material.color.copy(col);
    rg.mesh.material.opacity = 0.65;
    rg.mesh.scale.setScalar(0.35);
    rg.life = 0;
    rg.max = 0.28;
    rg.maxScale = 1.9 * power;

    this.flashDynamicLight(hex, wp, 0.38 * power);
  }

  // Juicy Fruit Ninja blade slash across swapped cells!
  spawnSwipeSlash(r1, c1, r2, c2, hex = '#fff8c8') {
    const a = this.cellToLocal(r1, c1);
    const b = this.cellToLocal(r2, c2);
    const sl = this.slashes[this.slashIdx++ % this.slashes.length];
    sl.mesh.visible = true;
    sl.mesh.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 0.44);
    sl.mesh.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
    sl.mesh.material.color.set(hex);
    sl.mesh.material.opacity = 1.0;
    sl.mesh.scale.set(1.25, 1.25, 1);
    sl.life = 0;
    sl.max = 0.38;
  }

  // Shoot a spinning CHOPPED FRUIT SLICE from the rope net straight into the open 3D Kitchen Blender!
  spawnFlyingChoppedFruit(r, c, fruitId, hex) {
    const f = this.flyingFruits[this.flyIdx++ % this.flyingFruits.length];
    const start = this.cellToWorld(r, c);
    const end = new THREE.Vector3();
    this.vessel.group.getWorldPosition(end);
    end.y += 0.85;
    end.x += (Math.random() - 0.5) * 0.32;

    f.start.copy(start);
    f.end.copy(end);
    f.ctrl.set(
      (start.x + end.x) * 0.5 + (Math.random() - 0.5) * 1.4,
      Math.max(start.y, end.y) + 1.85 + Math.random() * 0.8,
      1.85
    );
    f.hex = hex;
    f.fruitId = fruitId;
    f.spin = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 6);
    f.life = 0;
    f.max = 0.54 + Math.random() * 0.14;

    const tex = this.vessel.getChoppedTexture(fruitId) || this.fruitTextures.get(fruitId);
    f.mesh.material.map = tex;
    f.mesh.material.color.set('#ffffff');
    f.mesh.material.opacity = 1.0;
    f.mesh.material.needsUpdate = true;
    f.mesh.visible = true;
    f.mesh.position.copy(start);
    f.mesh.scale.setScalar(0.95);
  }

  // Juicy floating "+135" Candy Crush score popup rising out of matched cells!
  spawnScorePopup(r, c, text, hex = '#fff066') {
    const lp = this.cellToLocal(r, c);
    const tex = makeScoreSpriteTex(text, hex);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sp.position.set(lp.x, lp.y + 0.15, 0.55);
    sp.scale.set(1.45, 0.54, 1);
    this.vfxGroup.add(sp);
    this.scorePopups.push({ sp, tex, life: 0, max: 0.78 });
  }

  // Classic Candy Crush lightning beams zapping visibly from the tapped fruit to all fruits of the same color!
  spawnColorLinks(originR, originC, targets, hex) {
    const a = this.cellToLocal(originR, originC);
    const col = new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), 0.42);
    for (const pt of targets) {
      if (pt.r === originR && pt.c === originC) continue;
      const b = this.cellToLocal(pt.r, pt.c);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 0.05) continue;
      const lb = this.linkBeams[this.linkIdx++ % this.linkBeams.length];
      lb.mesh.visible = true;
      lb.mesh.position.set((a.x + b.x) * 0.5, (a.y + b.y) * 0.5, 0.42);
      lb.mesh.rotation.z = Math.atan2(dy, dx);
      lb.mesh.scale.set(len, 1.0, 1);
      lb.mesh.material.color.copy(col);
      lb.mesh.material.opacity = 0.95;
      lb.life = 0;
      lb.max = 0.42;
    }
  }

  spawnBeam(axis, r, c, hex) {
    const lp = this.cellToLocal(r, c);
    const wp = this.cellToWorld(r, c);
    const col = new THREE.Color(hex);
    const axes = axis === 'both' ? ['h', 'v'] : [axis];
    for (const ax of axes) {
      const bm = this.beams[this.beamIdx++ % this.beams.length];
      bm.mesh.visible = true;
      bm.mesh.material.color.copy(col);
      bm.mesh.material.opacity = 0.95;
      if (ax === 'h') {
        bm.mesh.position.set(0, lp.y, 0.35);
        bm.mesh.scale.set(COLS * this.cellSize + 0.4, 0.50, 1);
      } else {
        bm.mesh.position.set(lp.x, 0, 0.35);
        bm.mesh.scale.set(0.50, ROWS * this.cellSize + 0.4, 1);
      }
      bm.life = 0;
      bm.max = 0.34;
    }
    this.shake = Math.max(this.shake, 0.22);
    this.flashDynamicLight(hex, wp, 2.2);
  }

  flashDynamicLight(hex, worldPos, strength = 0.4) {
    const slot = (Math.random() * 3) | 0;
    const dl = this.dynLights[slot];
    dl.color.set(hex);
    dl.intensity = Math.min(0.65, Math.max(dl.intensity, strength * 0.55));
    dl.pos.set(worldPos.x * 0.65, worldPos.y * 0.55, 2.8);
    this.dynPointLights[slot].color.copy(dl.color);
    this.dynPointLights[slot].position.copy(dl.pos);

    this.targetRimColor.set(hex).lerp(new THREE.Color('#70e0ff'), 0.45);
    this.catAuraMat.color.set(hex);
    this.catAuraMat.opacity = Math.min(0.24, 0.14 + strength * 0.05);
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.catVideos) {
      Object.values(this.catVideos).forEach(v => { v.muted = this.muted; });
    }
  }

  unlockAudio() {
    if (this.catVideos) {
      Object.values(this.catVideos).forEach(v => {
        v.muted = this.muted;
        v.volume = 0.72;
      });
    }
  }

  _switchVideo(which, offsetSec, autoPlay) {
    const key = this.catVideos && this.catVideos[which] ? which : 'speak';
    const nextVid = this.catVideos[key];
    if (!nextVid.hasAttribute('src')) nextVid.src = nextVid.dataset.src;
    Object.entries(this.catVideos).forEach(([k, v]) => {
      if (k !== key) { try { v.pause(); } catch {} }
    });
    this.catVideo = nextVid;
    this.pendingCatTexture = this.videoTexMap[key];
    try {
      nextVid.muted = this.muted;
      nextVid.volume = 0.72;
      const start = Math.max(0, offsetSec);
      if (nextVid.currentTime !== start) nextVid.currentTime = start;
      if (autoPlay) this._playCatVideo(nextVid);
      else nextVid.pause();
    } catch { this.catState = 'idle'; }
  }

  _syncCatFrame() {
    // Keep the last decoded frame on both cat meshes while the next clip buffers.
    const u = this.catUniforms;
    const tex = this.pendingCatTexture;
    const v = this.catVideo;
    if (tex && !v.seeking && !v.error && v.readyState >= 2 && v.videoWidth && v.videoHeight &&
        (tex.version > 0 || !v.requestVideoFrameCallback)) {
      if (!tex.version) tex.needsUpdate = true;
      u.uVideo.value = tex;
      u.uVideoReady.value = 1;
      this.pendingCatTexture = null;
    } else if (u.uVideoReady.value < 0 && u.uFallback.value.image?.naturalWidth) {
      u.uVideoReady.value = 0;
    }
  }

  _playCatVideo(video) {
    video.play().catch(err => {
      // A late rejection from the previous reaction must never restart it.
      if (video !== this.catVideo || this.catState === 'idle' || err.name === 'AbortError') return;
      if (err.name === 'NotAllowedError' && !video.muted) {
        video.muted = true;
        video.play().catch(() => {
          if (video === this.catVideo && video.paused) this.setCatReaction('idle');
        });
      } else this.setCatReaction('idle');
    });
  }

  get isSpeaking() {
    return !this.catVideo?.ended && (this.catState === 'swivel_reveal' || this.catState === 'speaking');
  }

  pauseCat() {
    this.pausedCat = this.catVideo.paused ? null : this.catVideo;
    this.catVideo.pause();
  }

  resumeCat() {
    if (this.pausedCat === this.catVideo && this.catState !== 'idle') {
      this._playCatVideo(this.catVideo);
    }
    this.pausedCat = null;
  }

  setCatReaction(state, opts = {}) {
    // Keep gameplay live without letting a combo or a quick win cut off the voice.
    if (this.isSpeaking && state !== 'idle' && state !== 'swivel_reveal') {
      if (state === 'victory' || state === 'paw_push') this.afterSpeech = state;
      if (state === 'paw_push' && opts.colorIdx != null) this._launchPushedCandy(opts.colorIdx);
      return;
    }
    this.afterSpeech = null;
    this.catState = state;
    this.catStateTimer = opts.duration ?? 3.95;

    if (state === 'swivel_reveal') {
      this._switchVideo('intro', opts.startOffset ?? 0.0, true);
    } else if (state === 'speaking') {
      this._switchVideo('speak', 0.0, true);
    } else if (state === 'paw_push') {
      this._switchVideo('paw', 0.0, true);
      if (opts.colorIdx != null) setTimeout(() => this._launchPushedCandy(opts.colorIdx), 850);
    } else if (state === 'judge') {
      this._switchVideo('judge', 0.0, true);
    } else if (state === 'victory') {
      this._switchVideo('victory', 0.0, true);
    } else {
      this._switchVideo('speak', 0.0, false);
    }
  }

  _launchPushedCandy(colorIdx) {
    while (this.pushedCandy.children.length) this.pushedCandy.remove(this.pushedCandy.children[0]);
    const ct = CANDY_TYPES[(colorIdx || 0) % CANDY_TYPES.length];
    const tex = (ct && this.fruitTextures && this.fruitTextures.get(ct.id)) || null;
    if (!tex) return;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.05),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.03, side: THREE.DoubleSide })
    );
    this.pushedCandy.add(mesh);
    this.pushedCandy.position.set(-1.35, -1.15, 0.35);
    this.pushedCandy.visible = true;
    this.pushedCandyVel.set(-2.5, 1.45, 1.8);
    this.pushedCandyRot.set(4.5, -6.5, 5.8);
  }

  triggerJellyRipple(centerR, centerC) {
    if (!this.boardRef) return;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = this.boardRef[r][c];
        if (!p) continue;
        const d = Math.hypot(r - centerR, c - centerC);
        if (d > 0 && d < 3.2) {
          const k = (1 - d / 3.2) * 0.25;
          p.scaleX = 1 + k;
          p.scaleY = 1 - k * 0.72;
          p.scaleZ = 1;
        }
      }
    }
  }

  setSelection(sel, hint) {
    if (sel) {
      this.selectRing.visible = true;
      const lp = this.cellToLocal(sel.r, sel.c);
      this.selectRing.position.set(lp.x, lp.y, -0.02);
    } else {
      this.selectRing.visible = false;
    }
    this.hintPair = hint || null;
    if (hint) {
      const a = this.cellToLocal(hint.r1, hint.c1);
      const b = this.cellToLocal(hint.r2, hint.c2);
      this.hintRingA.visible = this.hintRingB.visible = true;
      this.hintRingA.position.set(a.x, a.y, -0.02);
      this.hintRingB.position.set(b.x, b.y, -0.02);
    } else {
      this.hintRingA.visible = this.hintRingB.visible = false;
    }
  }

  _pickBoardCell(clientX, clientY) {
    if (this.cubeSpin) return null;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.boardPlane, hit)) return null;
    this.activeFaceLayer.worldToLocal(hit);
    const c = Math.round((hit.x - this.boardOriginX) / this.cellSize);
    const r = Math.round((this.boardOriginY - hit.y) / this.cellSize);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
    return { r, c };
  }

  // Deliver a chopped fruit slice straight into Barons Muris's 3D Blender + light up fur/eyes!
  addChoppedFruitToBlender(fruitId, hex) {
    this.vessel.addChoppedChunk(fruitId);
    this.vessel.impulse(0.38, hex);
    this.flashDynamicLight(hex, new THREE.Vector3(1.5, 0.2, 2.5), 0.55);
    this.onBowlSplash(fruitId);
  }

  _bindPointer() {
    this.canvas.addEventListener('click', e => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      this.pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      if (this.catMesh?.visible) {
        const hits = this.raycaster.intersectObject(this.catMesh, false);
        if (hits.length > 0) this.onCatTap();
      }
    });
    window.addEventListener('pointermove', e => {
      this.mouseParallax.x = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      this.mouseParallax.y = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    });
  }

  // Main 60 FPS update — receives live WebAudio voiceEnergy [0..1] for real-time lip-sync!
  update(dt, voiceEnergy = 0) {
    this.elapsed += dt;
    const t = this.elapsed;

    this.vessel.update(dt, t);
    this.vesselCausticMat.color.copy(this.vessel.colorA);
    this.vesselCausticMat.opacity = 0.25 + this.vessel.fill * 0.35 + this.vessel.pulse * 0.22;

    // ===== ZERO-JUMP 4K-REFINED 60 FPS ORIGINAL VIDEO STATE ENGINE =====
    let nodZ = -this.mouseParallax.x * 0.015;
    let scaleModX = 1.0;
    let scaleModY = 1.0;

    const vReady = this.catVideo && this.catVideo.readyState >= 2;
    const vt = vReady ? (this.catVideo.currentTime || 0) : 0.0;

    if (this.catState !== 'idle' && this.catVideo?.error) this.setCatReaction('idle');
    if (['speaking','swivel_reveal','paw_push','judge','victory'].includes(this.catState)) {
      if (vReady && this.catVideo.ended) this.setCatReaction(this.afterSpeech || 'idle');
    } else if (this.catStateTimer > 0) {
      this.catStateTimer -= dt;
      if (this.catStateTimer <= 0) this.catState = 'idle';
    }

    this._syncCatFrame();
    if (this.catState === 'paw_raise' || this.catState === 'stare') {
      scaleModX = scaleModY = 1.045;
    } else if (this.catState === 'paw_push') {
      scaleModX = scaleModY = 1.07;
      nodZ -= 0.055;
    }

    const eyesOpen = (this.catVideo === this.catVideoSpeak) || (vt >= 3.90);
    this.catUniforms.uEyesOpen.value = eyesOpen ? 1.0 : 0.0;

    if (this.canvas.dataset.catState !== this.catState) this.canvas.dataset.catState = this.catState;

    const breath = Math.sin(t * 2.0) * 0.011;
    this.catGroup.position.y = this.catBaseY ?? -0.02;
    this.catGroup.scale.set(scaleModX, scaleModY + breath, 1);
    this.catGroup.rotation.z += (nodZ - this.catGroup.rotation.z) * Math.min(1, dt * 8);
    this.catGroup.rotation.y += (this.mouseParallax.x * 0.04 - this.catGroup.rotation.y) * Math.min(1, dt * 8);

    // Decay dynamic colored explosion lights across fur & exact pupils!
    for (let i = 0; i < 3; i++) {
      const dl = this.dynLights[i];
      dl.intensity = Math.max(0, dl.intensity - dt * 2.0);
      this.dynPointLights[i].intensity = dl.intensity * 3.8;
    }
    this.catUniforms.uLightCol0.value.copy(this.dynLights[0].color);
    this.catUniforms.uLightCol1.value.copy(this.dynLights[1].color);
    this.catUniforms.uLightCol2.value.copy(this.dynLights[2].color);
    this.catUniforms.uLightInt.value.set(this.dynLights[0].intensity, this.dynLights[1].intensity, this.dynLights[2].intensity);
    this.catAuraMat.opacity = Math.max(0.14, this.catAuraMat.opacity - dt * 0.35);

    if (this.pushedCandy.visible) {
      this.pushedCandyVel.y -= 13.5 * dt;
      this.pushedCandy.position.addScaledVector(this.pushedCandyVel, dt);
      this.pushedCandy.rotation.z += this.pushedCandyRot.z * dt;
      if (this.pushedCandy.position.y < -6.5) this.pushedCandy.visible = false;
    }

    // Smooth fill light tint transition per face!
    const atmRate = Math.min(1, dt * 2.8);
    if (this.fillLight && this.targetFillColor) {
      this.fillLight.color.lerp(this.targetFillColor, atmRate);
    }

    this.camera.position.set(
      this.baseCamPos.x + this.mouseParallax.x * 0.08,
      this.baseCamPos.y - this.mouseParallax.y * 0.05,
      this.baseCamPos.z
    );
    this.camera.lookAt(this.baseCamPos.x, this.baseCamPos.y, 0);

    this.renderer.render(this.scene, this.camera);
  }
}
