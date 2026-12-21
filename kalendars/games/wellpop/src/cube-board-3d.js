import { INGREDIENTS, MENUS, tileArt } from './flavors.js';
// Orthographic fruit field. All picking and effects share the same grid transform.
import * as THREE from 'three';
import { QuarterTurn } from './turn.js';
import { Soda } from './soda.js';
import { Hero } from './hero.js';
import { COLS, ROWS, CANDY_TYPES, ALL_FRUITS, FRUIT_BY_ID } from './constants.js';

// Rich matte-glossy ceramic cubie colors matched directly to reference!
const CUBIE_HEX = {
  watermelon:  0xf23a56,
  strawberry:  0xdc4c52,
  apple:       0xd84b44,
  blueberry:   0x278be8,
  grapes:      0x9341c3,
  kiwi:        0x47bb50,
  banana:      0xffbb29,
  lemon:       0xdcb63a,
  pineapple:   0xda9b34,
  mango:       0xde7c38,
  carrot:      0xdc6c34,
  dragonfruit: 0xca488a,
};

// Build a TRUE 3D beveled rounded cubie (ExtrudeGeometry with curved bevel edges on all 12 edges & 8 corners!)
function createRoundedCubieGeo(size, radius, segments = 3) {
  const s = size - radius * 2;
  const hs = s * 0.5;
  const r = Math.min(radius * 0.55, hs * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-hs + r, -hs);
  shape.lineTo(hs - r, -hs);
  shape.quadraticCurveTo(hs, -hs, hs, -hs + r);
  shape.lineTo(hs, hs - r);
  shape.quadraticCurveTo(hs, hs, hs - r, hs);
  shape.lineTo(-hs + r, hs);
  shape.quadraticCurveTo(-hs, hs, -hs, hs - r);
  shape.lineTo(-hs, -hs + r);
  shape.quadraticCurveTo(-hs, -hs, -hs + r, -hs);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: s,
    bevelEnabled: true,
    bevelThickness: radius,
    bevelSize: radius,
    bevelOffset: 0,
    bevelSegments: segments,
    curveSegments: segments,
  });
  geo.center();
  const pos = geo.attributes.position;
  const normal = geo.attributes.normal;
  const delta = v => v - THREE.MathUtils.clamp(v, -hs+.016, hs-.016);
  const n = new THREE.Vector3();
  for (let i=0;i<pos.count;i++) {
    n.set(delta(pos.getX(i)),delta(pos.getY(i)),delta(pos.getZ(i))).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  // The bevel normals depend only on position. Share vertices across faces,
  // and keep a second index for the fixed, straight-on orthographic view.
  const ids = new Map(), xyz = [], normals = [], full = [], front = [];
  for (let i=0; i<pos.count; i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
    const key=[x,y,z].join(',');
    if (!ids.has(key)) {
      ids.set(key, ids.size);
      xyz.push(x,y,z);
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    }
    full.push(ids.get(key));
    if (i%3 === 2) {
      const ax=pos.getX(i-2), ay=pos.getY(i-2);
      if ((pos.getX(i-1)-ax)*(y-ay) > (pos.getY(i-1)-ay)*(x-ax)) {
        front.push(full[i-2],full[i-1],full[i]);
      }
    }
  }
  const make = indices => {
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    mesh.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    mesh.setIndex(indices);
    return mesh;
  };
  return [make(full), make(front)];
}

// One transparent, antialiased edge shared by every tap. Keep the fruit clear.
function makeSelectionTex() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 192;
  const g = canvas.getContext('2d');
  const glaze = g.createLinearGradient(0,0,0,192);
  glaze.addColorStop(0, '#fffefa');
  glaze.addColorStop(.58, '#fff3a7');
  glaze.addColorStop(1, '#ffc24d');
  g.beginPath();
  g.roundRect(8,8,176,176,25);
  g.lineWidth = 12;
  g.strokeStyle = '#65296499';
  g.stroke();
  g.lineWidth = 7;
  g.strokeStyle = glaze;
  g.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGlowTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0.0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.32, 'rgba(255,255,255,0.72)');
  rg.addColorStop(0.70, 'rgba(255,255,255,0.14)');
  rg.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A single reusable texture per blast pattern. Leave the fruit silhouette clear.
function makeBurstMaterial(diagonal) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.translate(128,128);
  const gold = g.createLinearGradient(0,-16,0,13);
  gold.addColorStop(0,'#fffef1');
  gold.addColorStop(.38,'#ffec77');
  gold.addColorStop(.46,'#ffc01e');
  gold.addColorStop(1,'#ed7211');
  g.lineJoin = 'round';
  for (let i=0; i<8; i+=diagonal ? 1 : 2) {
    g.save();
    g.rotate(i*Math.PI/4);
    g.translate(0,i%2 ? -133 : -103);
    if (i%2) g.scale(.75,.75);
    g.beginPath();
    g.moveTo(0,-15);
    g.lineTo(22,12);
    g.lineTo(0,6);
    g.lineTo(-22,12);
    g.closePath();
    g.lineWidth = 9;
    g.strokeStyle = '#6e2211aa';
    g.stroke();
    g.lineWidth = 4;
    g.strokeStyle = '#fff6b8';
    g.stroke();
    g.fillStyle = gold;
    g.fill();
    g.restore();
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({map, transparent:true, depthWrite:false, toneMapped:false});
}

function makeStripeTex(axis) {
  // Sleek 2026 luminous directional blast-glow chevrons + soft translucent energy shimmer (NEVER ugly solid white III bars!)
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 128);

  // Soft translucent directional sheen band
  const grd = axis === 'h'
    ? g.createLinearGradient(0, 28, 0, 100)
    : g.createLinearGradient(28, 0, 100, 0);
  grd.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  grd.addColorStop(0.5, 'rgba(255, 245, 210, 0.24)');
  grd.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grd;
  g.fillRect(8, 8, 112, 112);

  // Crisp glowing directional chevrons at the outer edges (keeps the fruit 100% clear in the center!)
  g.strokeStyle = 'rgba(255, 252, 232, 0.92)';
  g.shadowColor = 'rgba(255, 224, 110, 0.95)';
  g.shadowBlur = 10;
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (axis === 'h') {
    g.beginPath(); g.moveTo(28, 48); g.lineTo(14, 64); g.lineTo(28, 80); g.stroke();
    g.beginPath(); g.moveTo(100, 48); g.lineTo(114, 64); g.lineTo(100, 80); g.stroke();
  } else {
    g.beginPath(); g.moveTo(48, 28); g.lineTo(64, 14); g.lineTo(80, 28); g.stroke();
    g.beginPath(); g.moveTo(48, 100); g.lineTo(64, 114); g.lineTo(80, 100); g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeIceOverlayTex(thick = false) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(8, 8, 120, 120);
  grd.addColorStop(0.0, thick ? 'rgba(220,250,255,0.88)' : 'rgba(224,252,255,0.68)');
  grd.addColorStop(0.5, thick ? 'rgba(105,205,255,0.58)' : 'rgba(125,216,255,0.34)');
  grd.addColorStop(1.0, thick ? 'rgba(165,235,255,0.82)' : 'rgba(165,235,255,0.58)');
  g.fillStyle = grd;
  g.beginPath();
  g.roundRect(6, 6, 116, 116, 20);
  g.fill();
  g.lineWidth = thick ? 7 : 5;
  g.strokeStyle = 'rgba(255,255,255,0.92)';
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.82)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(24, 46); g.lineTo(46, 24); g.stroke();
  g.beginPath(); g.moveTo(78, 100); g.lineTo(100, 78); g.stroke();
  if (thick) {
    g.beginPath(); g.moveTo(30, 96); g.lineTo(96, 30); g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCrateStickerTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 128, 128);
  bg.addColorStop(0, '#8c562c');
  bg.addColorStop(1, '#583217');
  g.fillStyle = bg;
  g.beginPath(); g.roundRect(4, 4, 120, 120, 18); g.fill();
  g.strokeStyle = '#d4a359';
  g.lineWidth = 6;
  g.stroke();
  // Diagonal reinforced plank cross
  g.strokeStyle = 'rgba(255, 224, 168, 0.45)';
  g.lineWidth = 10;
  g.beginPath(); g.moveTo(22, 22); g.lineTo(106, 106); g.stroke();
  g.beginPath(); g.moveTo(106, 22); g.lineTo(22, 106); g.stroke();
  g.strokeStyle = '#3b1e0a';
  g.lineWidth = 3;
  g.strokeRect(18, 18, 92, 92);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeDropGarnishTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  const rg = g.createRadialGradient(64, 64, 8, 64, 64, 56);
  rg.addColorStop(0, '#fff9c4');
  rg.addColorStop(0.55, '#facc15');
  rg.addColorStop(1, 'rgba(245, 158, 11, 0)');
  g.fillStyle = rg;
  g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.fill();
  // Golden 5-point cocktail star garnish + down arrow cue
  g.fillStyle = '#fffbeb';
  g.strokeStyle = '#b45309';
  g.lineWidth = 4;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 40 : 18;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    if (i === 0) g.moveTo(64 + Math.cos(a) * r, 60 + Math.sin(a) * r);
    else g.lineTo(64 + Math.cos(a) * r, 60 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeLockChainTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(226, 232, 240, 0.92)';
  g.shadowColor = 'rgba(15, 23, 42, 0.85)';
  g.shadowBlur = 6;
  g.lineWidth = 8;
  g.setLineDash([12, 6]);
  g.beginPath(); g.moveTo(14, 14); g.lineTo(114, 114); g.stroke();
  g.beginPath(); g.moveTo(114, 14); g.lineTo(14, 114); g.stroke();
  g.setLineDash([]);
  // Central brass padlock medallion
  g.fillStyle = '#facc15';
  g.strokeStyle = '#78350f';
  g.lineWidth = 4;
  g.beginPath(); g.roundRect(48, 56, 32, 26, 6); g.fill(); g.stroke();
  g.strokeStyle = '#e2e8f0';
  g.lineWidth = 5;
  g.beginPath(); g.arc(64, 56, 11, Math.PI, 0); g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeSyrupOverlayTex() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0.0, 'rgba(217, 70, 239, 0.62)');
  grd.addColorStop(0.55, 'rgba(168, 85, 247, 0.44)');
  grd.addColorStop(1.0, 'rgba(244, 114, 182, 0.68)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(10, 10);
  g.lineTo(118, 10);
  g.lineTo(118, 88);
  g.quadraticCurveTo(100, 118, 86, 94);
  g.quadraticCurveTo(64, 122, 46, 94);
  g.quadraticCurveTo(26, 118, 10, 88);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(255, 228, 255, 0.78)';
  g.lineWidth = 4;
  g.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class CubeBoard3D {
  constructor(opts = {}) {
    this.viewportEl = document.getElementById('cubeViewport');
    this.canvas = document.getElementById('cubeCanvas');
    this.fxEl = document.getElementById('cubeFxLayer');

    this.onCellPointerDown = opts.onCellPointerDown || (() => {});
    this.onCellDrag = opts.onCellDrag || (() => {});
    this.onCellTap = opts.onCellTap || (() => {});

    this.step = 1.02;
    this.cubieSize = 1.00;
    this.frontZ = 0;
    this.hitPlaneZ = .5;
    this.halfX = (COLS-1)*this.step/2;
    this.halfY = (ROWS-1)*this.step/2;
    this.activeStep = this.step;
    this.cubieBaseScale = 1;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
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

    this.camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,40);
    this.camera.position.z = 12;
    this.camera.updateMatrixWorld();

    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();
    this.hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -this.hitPlaneZ);

    this.elapsed = 0;
    this.shake = 0;
    this.boardRef = null;
    this.selected = null;
    this.hintPair = null;
    this.pieceGroups = new Map();
    this.batches = new Map();
    this.localTransform = new THREE.Matrix4();
    this.spinAnim = null;
    this.isSpinning = false;
    this.lastFacesCfg = null;
    this.lastFaceIdx = 0;

    this._setupStudioEnv();
    this._setupLighting();
    this._buildAssets();
    this._buildField();
    this._buildVfxPool();
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.soda = new Soda(this);
    this.hero = new Hero(this,opts.stage);
    this.turn = new QuarterTurn(this);
    this._bindPointer();
    this._observeSize();
    this.canvas.addEventListener("webglcontextrestored", () => this.invalidate());
  }

  // Procedural 2026 Softbox HDR Studio Environment Map (PMREM) for silky PBR brass, steel & ceramic reflections!
  _setupStudioEnv() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x16192c);

      const addSoftbox = (color, intensity, pos, size) => {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(size[0], size[1]),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
        );
        m.position.set(...pos);
        m.lookAt(0, 0, 0);
        envScene.add(m);
      };
      // Overhead warm-white main studio softbox
      addSoftbox(0xfff5e4, 2.8, [2, 10, 6], [12, 8]);
      // Left cool sky fill softbox
      addSoftbox(0x8ec5ff, 1.9, [-10, 5, 4], [10, 10]);
      // Right warm amber rim strip for brushed-brass highlights
      addSoftbox(0xffc97a, 2.1, [10, 2, 5], [8, 12]);
      // Subtle plum lower bounce
      addSoftbox(0x523678, 1.2, [0, -9, 3], [14, 10]);

      const rt = pmrem.fromScene(envScene, 0.04);
      this.environmentTarget = rt;
      this.scene.environment = rt.texture;
      envScene.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});
      pmrem.dispose();
    } catch {}
  }

  _setupLighting() {
    // Rich 2026 studio 3-point lighting layered over PMREM softbox reflections!
    const hemi = new THREE.HemisphereLight(0xf6f8ff, 0x222038, 0.92);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff7ec, 1.85);
    key.position.set(2.5, 9.5, 8.5);
    this.scene.add(key);

    const rimTop = new THREE.DirectionalLight(0xb8dcff, 0.95);
    rimTop.position.set(-5.5, 6.5, 4.5);
    this.scene.add(rimTop);

  }

  _buildAssets() {
    [this.cubieGeo, this.frontGeo] = createRoundedCubieGeo(this.cubieSize, .079, 3);
    this.stickerGeo = new THREE.PlaneGeometry(.91,.91);
    this.menuGeo = new THREE.PlaneGeometry(.84,.84);
    this.overlayGeo = new THREE.PlaneGeometry(this.cubieSize * 0.92, this.cubieSize * 0.92);

    const tl = new THREE.TextureLoader();
    const loadTex = (url) => {
      const t = tl.load(url, () => this.invalidate());
      t.colorSpace = THREE.SRGBColorSpace;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.magFilter = THREE.LinearFilter;
      t.anisotropy = 4;
      return t;
    };

    this.loadTex = loadTex;
    this.fruitTex = new Map();
    this.stickerMat = new Map();
    this.cubieMat = new Map();

    for (const f of ALL_FRUITS) {
      const tex = loadTex(f.icon);
      this.fruitTex.set(f.id, tex);
      // Lit PBR stickers catch studio light naturally as the 3D cube rotates (ZERO flat retro sticker look!)
      this.stickerMat.set(f.id, new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        alphaTest: 0.04,
        toneMapped: false,
      }));
      this.cubieMat.set(f.id, new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0x22428a).lerp(new THREE.Color(CUBIE_HEX[f.id]),.085),
        roughness: 0.34,
        metalness: 0.04,
        clearcoat: 0.56,
        clearcoatRoughness: 0.32,
        envMapIntensity: 1.15,
      }));
    }

    this.stickerMat.set('nectar',new THREE.MeshBasicMaterial({
      map:loadTex('./assets/nectar.svg'),transparent:true,alphaTest:.02,toneMapped:false
    }));
    this.cubieMat.set('nectar',new THREE.MeshPhysicalMaterial({
      color:0x009d9b,roughness:.26,clearcoat:.6
    }));
    const bombTex = loadTex('./assets/prism.svg');
    this.stickerMat.set('bomb', new THREE.MeshBasicMaterial({map:bombTex, transparent:true, alphaTest:.02, toneMapped:false}));
    this.cubieMat.set('bomb', new THREE.MeshPhysicalMaterial({
      color: 0x138bd7, roughness: .34, metalness: .08, clearcoat: .48, envMapIntensity: 1.3,
    }));

    this.stickerMat.set('crate', new THREE.MeshStandardMaterial({ map: makeCrateStickerTex(), transparent: true, alphaTest: 0.04, roughness: 0.55 }));
    this.cubieMat.set('crate', new THREE.MeshPhysicalMaterial({
      color: 0x6b3f1d, roughness: 0.45, metalness: 0.12, clearcoat: 0.4, envMapIntensity: 0.9,
    }));

    this.stickerMat.set('drop', new THREE.MeshStandardMaterial({ map: makeDropGarnishTex(), transparent: true, alphaTest: 0.04, roughness: 0.2, metalness: 0.2 }));
    this.cubieMat.set('drop', new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b, roughness: 0.18, metalness: 0.52, clearcoat: 0.95, envMapIntensity: 1.4,
    }));

    this.glowTex = makeGlowTex();
    this.stripeHMat = new THREE.MeshBasicMaterial({ map: makeStripeTex('h'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.stripeVMat = new THREE.MeshBasicMaterial({ map: makeStripeTex('v'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.iceMat = new THREE.MeshBasicMaterial({ map: makeIceOverlayTex(false), transparent: true, depthWrite: false });
    this.iceMat2 = new THREE.MeshBasicMaterial({ map: makeIceOverlayTex(true), transparent: true, depthWrite: false });
    this.lockMat = new THREE.MeshBasicMaterial({ map: makeLockChainTex(), transparent: true, depthWrite: false });
    this.syrupMat = new THREE.MeshBasicMaterial({ map: makeSyrupOverlayTex(), transparent: true, depthWrite: false });
    this.specialScale = new THREE.Vector3(.73,.73,1);
    this.crossMat = makeBurstMaterial(false);
    this.burstMat = makeBurstMaterial(true);
  }

  _buildField() {
    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this.frontLayer = new THREE.Group();
    this.rootGroup.add(this.frontLayer);

    this.selectGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeSelectionTex(), transparent: true, depthWrite: false, toneMapped: false,
    }));
    this.selectGlow.renderOrder = 6;
    this.selectGlow.scale.setScalar(this.step);
    this.selectGlow.visible = false;
    this.frontLayer.add(this.selectGlow);
    this.hoveredCell = null;
  }

  _buildVfxPool() {
    this.vfxGroup = new THREE.Group();
    this.frontLayer.add(this.vfxGroup);

    this.flashes = [];
    for (let i = 0; i < 24; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.glowTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      sp.visible = false;
      this.vfxGroup.add(sp);
      this.flashes.push({ sp, life: 0, max: 0.28, maxScale: 2.1 });
    }
    this.flashIdx = 0;

    this.droplets = [];
    const dropGeo = new THREE.SphereGeometry(0.09, 8, 8);
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(dropGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }));
      m.visible = false;
      this.vfxGroup.add(m);
      this.droplets.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, max: 0.45 });
    }
    this.dropIdx = 0;

    this.beams = [];
    const bmGeo = new THREE.BoxGeometry(1, 1, 0.22);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(bmGeo, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      m.visible = false;
      this.vfxGroup.add(m);
      this.beams.push({ mesh: m, life: 0, max: 0.34 });
    }
    this.beamIdx = 0;
  }

  _observeSize() {
    const syncSize = () => {
      if (!this.viewportEl) return;
      const rect = this.viewportEl.getBoundingClientRect();
      const w = Math.max(180, rect.width);
      const h = Math.max(180, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (this.viewW === w && this.viewH === h && this.viewDpr === dpr) return;
      this.viewW = w;
      this.viewH = h;
      this.viewDpr = dpr;
      if (this.renderer.getPixelRatio() !== dpr) this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      this.invalidate();
      const unit = this.step * Math.max((COLS+.18)/w,(ROWS+.18)/h) * .5;
      this.camera.left = -w*unit;
      this.camera.right = w*unit;
      this.camera.top = h*unit;
      this.camera.bottom = -h*unit;
      this.camera.updateProjectionMatrix();
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      this.sizeObserver = new ResizeObserver(syncSize);
      this.sizeObserver.observe(this.viewportEl);
    }
    this.syncSize = syncSize;
    window.addEventListener('resize', syncSize);
    this._syncSize = syncSize;
  }

  resize() {
    if (this._syncSize) this._syncSize();
  }

  setGridShape() {
    this.setSelection(null,null);
    this.hoveredCell = null;
  }

  _cellPos(r, c) {
    return {
      x: -this.halfX + c * this.activeStep,
      y:  this.halfY - r * this.activeStep,
      z:  this.frontZ,
    };
  }

  _pickCell(clientX, clientY) {
    if (this.isSpinning) return null;
    const rect = this.canvas.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.hitPlane, hit)) return null;
    const c = Math.round((hit.x + this.halfX) / this.activeStep);
    const r = Math.round((this.halfY - hit.y) / this.activeStep);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS || !this.boardRef?.[r]?.[c]) return null;
    return { r, c };
  }

  _bindPointer() {
    let drag = null;
    this.canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || drag || this.canInput?.() === false) return;
      this.invalidate();
      const cell = this._pickCell(e.clientX, e.clientY);
      if (!cell) {
        if(this.hero.active && Math.abs(this.pointerNdc.x*this.camera.right)<1 &&
           Math.abs(this.pointerNdc.y*this.camera.top-this.hero.group.position.y-.75)<1) {
          this.hero.stage.onCatTap();
        }
        return;
      }
      e.preventDefault();
      try { this.canvas.setPointerCapture(e.pointerId); } catch {}
      drag = { id:e.pointerId, r: cell.r, c: cell.c, x: e.clientX, y: e.clientY, swapped: false };
      this.onCellPointerDown(cell.r, cell.c);
    });

    this.canvas.addEventListener('pointermove', e => {
      if (!drag) {
        // Pure math raycast hover (0.01ms, ZERO DOM!) for smooth tactile 3D cubie lift
        const hit = this._pickCell(e.clientX, e.clientY);
        if (hit?.r !== this.hoveredCell?.r || hit?.c !== this.hoveredCell?.c) this.invalidate();
        this.hoveredCell = hit;
        return;
      }
      if (e.pointerId !== drag.id || drag.swapped) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) >= 11) {
        const dr = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
        const dc = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
        const r2 = drag.r + dr;
        const c2 = drag.c + dc;
        if (r2 >= 0 && r2 < ROWS && c2 >= 0 && c2 < COLS) {
          drag.swapped = true;
          this.onCellDrag(drag.r, drag.c, r2, c2);
        }
      }
    });
    this.canvas.addEventListener('pointerleave', () => { this.hoveredCell = null; this.invalidate(); });

    const endDrag = e => {
      if (!drag || drag.id !== e.pointerId) return;
      if (!drag.swapped) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 11) {
          this.onCellTap(drag.r, drag.c);
        }
      }
      drag = null;
    };
    this.canvas.addEventListener('pointerup', endDrag);
    const abort = e => { if (drag?.id === e.pointerId) drag = null; };
    this.canvas.addEventListener('pointercancel', abort);
    this.canvas.addEventListener('lostpointercapture', abort);
  }

  prepareMenu(faces) {
    // Reuse the same texture on the live board, the preview and the cat stage.
    const loaded=[];
    for (const fc of faces) {
      if (!fc.menu) continue;
      const ids=[...fc.fruits,fc.prop,fc.dropIcon];
      if(fc.hp===2)ids.push('crack');
      for (const id of ids) {
        if (!INGREDIENTS[id] || this.stickerMat.has(id)) continue;
        const f=INGREDIENTS[id], tex=this.loadTex(f.icon);
        this.fruitTex.set(id,tex);
        this.stickerMat.set(id,new THREE.MeshBasicMaterial({
          map:tex,transparent:true,alphaTest:.03,toneMapped:false
        }));
        this.cubieMat.set(id,new THREE.MeshPhysicalMaterial({
          color:new THREE.Color(MENUS[f.menu][2]).lerp(new THREE.Color(0x444b69),.31),clearcoat:.16,roughness:.56,
          clearcoatRoughness:.35,envMapIntensity:.85
        }));
        loaded.push(f);
      }
    }
    return loaded;
  }

  setCubeFaceAppearance(faces, index) {
    document.body.dataset.face = String(index % faces.length);
  }

  turnSide(level,index,config,carry,commit=null) {
    if (this.isSpinning) return;
    this.isSpinning=true;
    this.setGridShape();
    this.turn.prepare(level,index,config,carry);
    this.spinAnim={t:0,dur:this.reduced.matches ? .12 : commit ? 1.54 : 1.75,commit};
  }

  syncBoard(board) {
    this.invalidate();
    this.boardRef = board;
    this.repack = true;
    const aliveIds = new Set();

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (!p) continue;
        aliveIds.add(p.id);

        const ct = CANDY_TYPES[Math.max(0, p.t) % CANDY_TYPES.length];
        const fruitId = tileArt(p,ct.id);
        const ice = p.ice || 0;
        const locked = !!p.locked;
        const syrup = !!p.syrup;
        const hp = p.hp || 0;
        let entry = this.pieceGroups.get(p.id);

        if (
          !entry || entry.s !== p.s || entry.t !== p.t || entry.fruitId !== fruitId ||
          entry.ice !== ice || entry.locked !== locked || entry.syrup !== syrup || entry.hp !== hp
        ) {
          if (entry) this.frontLayer.remove(entry.group);
          const group = this._makeCubieGroup(p, fruitId);
          const pos = this._cellPos(p.y, p.x);
          group.position.set(pos.x, pos.y, pos.z);
          this.frontLayer.add(group);
          entry = { group, piece: p, s: p.s, t: p.t, fruitId, ice, locked, syrup, hp };
          this.pieceGroups.set(p.id, entry);
        } else {
          entry.piece = p;
        }
      }
    }

    for (const [id, entry] of this.pieceGroups.entries()) {
      if (!aliveIds.has(id)) {
        this.frontLayer.remove(entry.group);
        this.pieceGroups.delete(id);
      }
    }
  }

  _makeCubieGroup(piece, fruitId, batches=this.batches, layer=this.frontLayer) {
    const g = new THREE.Group();
    g.matrixAutoUpdate = layer !== this.frontLayer; // The instance pass below already updates this matrix.
    const bodyMat = this.cubieMat.get(fruitId) || this.cubieMat.get('blueberry');


    const d = this.cubieSize * 0.5 + 0.005;
    const stMat = this.stickerMat.get(fruitId) || this.stickerMat.get('watermelon');
    // Instanced geometry keeps each fruit type down to two draws regardless of board size.
    if (!batches.has(fruitId)) {
      const batch = [new THREE.InstancedMesh(this.cubieGeo,bodyMat,COLS*ROWS),
        new THREE.InstancedMesh(INGREDIENTS[fruitId]?this.menuGeo:this.stickerGeo,stMat,COLS*ROWS)];
      for (const mesh of batch) {
        mesh.frustumCulled = false;
        mesh.count = 0;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        layer.add(mesh);
      }
      batches.set(fruitId,batch);
    }
    if (piece.s === 'h' || piece.s === 'v') {
      const ov = new THREE.Mesh(this.overlayGeo, piece.s === 'h' ? this.stripeHMat : this.stripeVMat);
      ov.position.z = d + 0.006;
      g.add(ov);
    }
    if (piece.s === 'horn' || piece.s === 'w') {
      const arrows = new THREE.Mesh(this.overlayGeo, piece.s === 'horn' ? this.crossMat : this.burstMat);
      arrows.position.z = d + .008;
      g.add(arrows);
    }
    if (piece.ice > 0) {
      const ic = new THREE.Mesh(this.overlayGeo, piece.ice >= 2 ? this.iceMat2 : this.iceMat);
      ic.position.z = d + 0.012;
      g.add(ic);
    }
    if (piece.syrup) {
      const sy = new THREE.Mesh(this.overlayGeo, this.syrupMat);
      sy.position.z = d + 0.015;
      g.add(sy);
    }
    if (piece.locked) {
      const lk = new THREE.Mesh(this.overlayGeo, this.lockMat);
      lk.position.z = d + 0.018;
      g.add(lk);
    }
    return g;
  }

  setSelection(sel, hint) {
    this.invalidate();
    this.selected = sel || null;
    this.hintPair = hint || null;
    if (sel && this.selectGlow) {
      const p = this._cellPos(sel.r, sel.c);
      this.selectGlow.position.set(p.x, p.y, this.frontZ + .78);
      this.selectionStart = this.elapsed;
      this.selectGlow.visible = true;
    } else if (this.selectGlow) {
      this.selectGlow.visible = false;
    }
  }

  triggerJellyRipple(centerR, centerC) {
    this.invalidate();
    if (!this.boardRef) return;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const p = this.boardRef[r][c];
        if (!p) continue;
        const d = Math.hypot(r - centerR, c - centerC);
        if (d > 0 && d < 3.0) {
          const k = (1 - d / 3.0) * 0.18;
          p.scaleX = 1 + k;
          p.scaleY = 1 - k * 0.6;
        }
      }
    }
  }

  cellToScreenNorm(r, c) {
    const p = this._cellPos(r, c);
    const v = new THREE.Vector3(p.x, p.y, this.hitPlaneZ).applyMatrix4(this.frontLayer.matrixWorld).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    const sx = rect.left + (v.x * 0.5 + 0.5) * rect.width;
    const sy = rect.top + (0.5 - v.y * 0.5) * rect.height;
    return { x: sx / Math.max(1, window.innerWidth), y: sy / Math.max(1, window.innerHeight) };
  }

  _cellToFxPx(r, c) {
    const p = this._cellPos(r, c);
    const v = new THREE.Vector3(p.x, p.y, this.hitPlaneZ).applyMatrix4(this.frontLayer.matrixWorld).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * rect.width, y: (0.5 - v.y * 0.5) * rect.height };
  }

  spawnExplosion(r, c, hex) {
    this.invalidate();
    const p = this._cellPos(r, c);
    const col = new THREE.Color(hex || '#ffd84d');

    const fl = this.flashes[this.flashIdx++ % this.flashes.length];
    fl.sp.visible = true;
    fl.sp.position.set(p.x, p.y, this.hitPlaneZ + 0.12);
    fl.sp.material.color.copy(col).lerp(new THREE.Color('#ffffff'), 0.4);
    fl.sp.material.opacity = 0.92;
    fl.sp.scale.setScalar(0.6);
    fl.life = 0;

    for (let i = 0; i < 6; i++) {
      const d = this.droplets[this.dropIdx++ % this.droplets.length];
      d.mesh.visible = true;
      d.mesh.position.set(p.x, p.y, this.hitPlaneZ + 0.08);
      d.mesh.material.color.copy(col);
      d.mesh.material.opacity = 0.95;
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 2.8;
      d.vx = Math.cos(a) * spd;
      d.vy = Math.sin(a) * spd + 1.4;
      d.vz = 1.0 + Math.random() * 1.4;
      d.life = 0;
    }
    this.shake = Math.max(this.shake, 0.08);
  }

  spawnBeam(axis, r, c, hex) {
    this.invalidate();
    const p = this._cellPos(r, c);
    const col = new THREE.Color(hex || '#38bdf8');
    const axes = axis === 'both' ? ['h', 'v'] : [axis];
    for (const ax of axes) {
      const bm = this.beams[this.beamIdx++ % this.beams.length];
      bm.mesh.visible = true;
      bm.mesh.material.color.copy(col);
      bm.mesh.material.opacity = 0.95;
      if (ax === 'h') {
        bm.mesh.position.set(0, p.y, this.hitPlaneZ + 0.14);
        bm.mesh.scale.set(COLS * this.step + 0.4, 0.42, 1);
      } else {
        bm.mesh.position.set(p.x, 0, this.hitPlaneZ + 0.14);
        bm.mesh.scale.set(0.42, ROWS * this.step + 0.4, 1);
      }
      bm.life = 0;
    }
    this.shake = Math.max(this.shake, 0.14);
  }

  spawnScorePopup(r, c, text, hex = '#fde047') {
    if (!this.fxEl) return;
    const pt = this._cellToFxPx(r, c);
    const sp = document.createElement('div');
    sp.className = 'fx-score';
    sp.textContent = text;
    sp.style.left = `${pt.x}px`;
    sp.style.top = `${pt.y}px`;
    sp.style.color = hex;
    this.fxEl.appendChild(sp);
    setTimeout(() => sp.remove(), 750);
  }

  spawnIceShatter(r, c) {
    this.spawnExplosion(r, c, '#7dd3fc');
    this.spawnScorePopup(r, c, '❄️ +150', '#bae6fd');
  }

  spawnColorLinks(originR, originC, targets, hex) {
    if (!this.fxEl || this.reduced.matches || !targets.length) return;
    const origin=this._cellToFxPx(originR,originC);
    const corner=this._cellToFxPx(0,0);
    const step=this._cellToFxPx(1,1);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;overflow:visible';
    let d='';
    const stride=Math.ceil(targets.length/28);
    // Two strokes for the entire burst. Project endpoints from the same camera as input.
    for(let i=0;i<targets.length;i+=stride){
      const {r,c}=targets[i];
      const dx=corner.x+c*(step.x-corner.x)-origin.x;
      const dy=corner.y+r*(step.y-corner.y)-origin.y;
      const bend=(i%2?.13:-.13);
      d+='M'+origin.x+' '+origin.y+'q'+(dx*.5+dy*bend)+' '+(dy*.5-dx*bend)+' '+dx+' '+dy;
    }
    const width=Math.max(2,this.canvas.clientWidth/230);
    for(const [color,w] of [[hex,width*3],['#fff',width]]){
      const line=document.createElementNS(svg.namespaceURI,'path');
      line.setAttribute('d',d);
      line.setAttribute('fill','none');
      line.setAttribute('stroke',color);
      line.setAttribute('stroke-width',w);
      line.setAttribute('stroke-linecap','round');

      svg.appendChild(line);
    }
    this.fxEl.appendChild(svg);
    svg.animate([{opacity:.16},{offset:.3,opacity:1},{offset:.6,opacity:.94},
      {opacity:0}],350).onfinish=()=>svg.remove();
  }

  spawnSwipeSlash() {}

  invalidate() { this.activeTime = 0.86; }

  update(dt) {
    // When the board is settled the browser can composite its last frame.
    if (!this.isSpinning && !(this.hero.active && !this.hero.stage.catVideo.paused) && !this.hintPair && !(this.selected && this.soda.mesh.visible) && this.activeTime <= 0) return;
    this.activeTime -= dt;
    this.elapsed += dt;
    const t = this.elapsed;

    // 1. Interpolate tiles and ease their landing.
    for (const entry of this.pieceGroups.values()) {
      const p = entry.piece;
      const g = entry.group;
      const dx = p.c - p.x;
      const dy = p.r - p.y;

      if (Math.abs(dx) > 0.003) p.x += dx * Math.min(1, dt * 26.0);
      else p.x = p.c;

      if (Math.abs(dy) > 0.003) {
        const prevY = p.y;
        p.y += dy * Math.min(1, dt * 20.0);
        if (Math.abs(p.r - p.y) <= 0.05 && Math.abs(p.r - prevY) > 0.05) {
          p.scaleX = 1.14;
          p.scaleY = 0.86;
        }
      } else {
        p.y = p.r;
      }

      p.scaleX += (1.0 - p.scaleX) * Math.min(1, dt * 15.0);
      p.scaleY += (1.0 - p.scaleY) * Math.min(1, dt * 15.0);
      if (Math.abs(p.scaleX - 1) < 1e-5) p.scaleX = 1;
      if (Math.abs(p.scaleY - 1) < 1e-5) p.scaleY = 1;

      const pos = this._cellPos(p.y, p.x);
      // Subtle 3D Z pop while sliding + tactile 3D lift on hover/select + gentle hint nudge toward partner!
      const moveLift = Math.min(0.24, Math.hypot(dx, dy) * 0.22);
      const isSel = !!(this.selected && this.selected.r === p.r && this.selected.c === p.c);
      const isHover = !this.isSpinning && !!(this.hoveredCell && this.hoveredCell.r === p.r && this.hoveredCell.c === p.c);

      let hintNudgeX = 0, hintNudgeY = 0, hintLift = 0;
      if (this.hintPair && !this.isSpinning) {
        const hp = this.hintPair;
        const pulse = Math.max(0, Math.sin(t * 4.8));
        if (hp.r1 === p.r && hp.c1 === p.c) {
          hintNudgeX = (hp.c2 - hp.c1) * 0.11 * pulse;
          hintNudgeY = (hp.r1 - hp.r2) * 0.11 * pulse;
          hintLift = 0.08 * pulse;
        } else if (hp.r2 === p.r && hp.c2 === p.c) {
          hintNudgeX = (hp.c1 - hp.c2) * 0.11 * pulse;
          hintNudgeY = (hp.r2 - hp.r1) * 0.11 * pulse;
          hintLift = 0.08 * pulse;
        }
      }

      const targetZ = pos.z + moveLift + (isSel ? 0.16 : isHover ? 0.09 : 0) + hintLift;
      const oldX = g.position.x, oldY = g.position.y, oldZ = g.position.z;
      const oldSX = g.scale.x, oldSY = g.scale.y;
      g.position.x = pos.x + hintNudgeX;
      g.position.y = pos.y + hintNudgeY;
      g.position.z += (targetZ - g.position.z) * Math.min(1, dt * 18.0);
      const popScale = (isSel ? 1.055 : isHover ? 1.03 : 1.0) * this.cubieBaseScale;
      g.scale.set(p.scaleX * popScale, p.scaleY * popScale, 1.0);
      if (Math.abs(targetZ - g.position.z) < 1e-5) g.position.z = targetZ;
      entry.moved = oldX !== g.position.x || oldY !== g.position.y || oldZ !== g.position.z ||
        oldSX !== g.scale.x || oldSY !== g.scale.y;

    }

    if (this.selectGlow && this.selectGlow.visible) {
      const settle = this.reduced.matches ? 1 : Math.min(1, (t-this.selectionStart)/.22);
      this.selectGlow.scale.setScalar(this.step * (1 - .09 * (1-settle)**3));
    }

    // 2. Update 3D VFX (flashes, juice droplets, laser beams)
    for (const fl of this.flashes) {
      if (!fl.sp.visible) continue;
      fl.life += dt;
      const u = fl.life / fl.max;
      if (u >= 1) { fl.sp.visible = false; continue; }
      fl.sp.scale.setScalar(0.5 + fl.maxScale * (1 - Math.pow(1 - u, 3)));
      fl.sp.material.opacity = (1 - u) * 0.9;
    }
    for (const d of this.droplets) {
      if (!d.mesh.visible) continue;
      d.life += dt;
      const u = d.life / d.max;
      if (u >= 1) { d.mesh.visible = false; continue; }
      d.vy -= 12.0 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.material.opacity = 1 - u;
      d.mesh.scale.setScalar(1 - u * 0.55);
    }
    for (const bm of this.beams) {
      if (!bm.mesh.visible) continue;
      bm.life += dt;
      const u = bm.life / bm.max;
      if (u >= 1) { bm.mesh.visible = false; continue; }
      bm.mesh.material.opacity = (1 - u) * 0.92;
    }

    if (this.spinAnim) {
      const sp=this.spinAnim;
      const u=Math.min(1,(sp.t+=dt)/sp.dur);
      const f=sp.commit ? u : Math.sin(Math.PI*u)*.73;
      const progress=f*f*(3-2*f);
      this.turn.pose(progress);
      if(u>=1){
        this.turn.finish();
        this.isSpinning=false;
        this.spinAnim=null;
        sp.commit?.();
        this.invalidate();
      }
    }
    this.soda.update(dt);
    this.hero.update(dt);

    // Subtle micro-shake on big combos
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const sx = Math.sin(t * 50) * this.shake * 0.12;
    const sy = Math.cos(t * 56) * this.shake * 0.10;
    this.rootGroup.position.set(sx, sy, 0);

    // Stable slots until a deal, clear or refill changes membership. A pulsing
    // selection and a rotating parent do not change the tiles' local matrices.
    for (const [body,fruit] of this.batches.values()) {
      body.geometry = this.isSpinning ? this.cubieGeo : this.frontGeo;
      if (this.repack) body.count = fruit.count = 0;
    }
    for (const entry of this.pieceGroups.values()) {
      if (!this.repack && !entry.moved) continue;
      const {group,fruitId,s} = entry;
      const batch = this.batches.get(fruitId);
      const [body,fruit] = batch;
      if (this.repack) {
        entry.slot = body.count++;
        fruit.count = body.count;
      }
      group.updateMatrix();
      body.setMatrixAt(entry.slot, group.matrix);
      this.localTransform.makeTranslation(0,0,this.cubieSize*.5+.005).premultiply(group.matrix);
      if (s === 'horn' || s === 'w') this.localTransform.scale(this.specialScale);
      fruit.setMatrixAt(entry.slot, this.localTransform);
      batch.dirty = true;
    }
    for (const batch of this.batches.values()) {
      if (!this.repack && !batch.dirty) continue;
      for (const mesh of batch) {
        mesh.visible = mesh.count > 0;
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
      }
      batch.dirty = false;
    }
    this.repack = false;
    this.renderer.render(this.scene, this.camera);
  }
}
