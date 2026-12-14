import {fitSmile} from './mascot.js';
import {fishingCat} from './fishing-cat.js';
// Single-View Clickable 3D Candy Club Diorama Engine — Scene 1 Craft Edition (Three.js Lite WebGL2).
// - Balanced directional skylight, dark walnut wood, matte brushed brass, curved aquarium glass & deep water,
//   grounded contact shadows, and local aqua/violet/amber bounce reflections (ZERO orange overload!).
// - Three distinct, breathing Back-Wall Hero Silhouettes:
//     1. Curved-Glass Living Aquarium on Ornate Walnut Cabinet ("ZIVJU BAROŠANA") + Falling Food Pellets + Autonomous Fish
//     2. Sculpted Stone & Peppermint Portal Arch ("PORTĀLS") + Symmetrical Hanging Brass Lanterns + Galaxy Vortex
//     3. Riveted Matte-Brass Coffee Boss Pressure Boiler + Live Analog Pressure Gauges + Interactive Brass Valve + 3D Coffee Boss
// - Real 3D Volumetric Glossy Emerald Jelly Pufs + 3D Red Devil (fitted Crown) + 3D Orange Cat + Wizard Cat + Hamster Barista
//   with independent, look-before-move articulated motion & targeted per-actor reactions (NO collective swaying!).
// - Authoritative Mission state is 100% decoupled from conveyor visuals (instant < 150ms feedback, missionToken isolation).

import { getCandySpriteCanvas, loadKonfektesSprites } from '../features/konfektes-board.js?v=20261214e2';
import {
  buildBalancedStudioEnv, createCraftTextures, buildClubArchitecture,
  buildAquariumHero, buildPortalArchHero, buildBossBoilerHero, buildPufs3D
} from './scene-craft.js?v=20261214e2';

let threeModsPromise = null;

async function loadThreeModules() {
  if (!threeModsPromise) {
    const base = new URL('../../vendor/three/', import.meta.url).href;
    threeModsPromise = Promise.all([
      import(`${base}three.module.min.js`),
      import(`${base}GLTFLoader.js`)
    ]).then(([THREE, gltfMod]) => ({ THREE, GLTFLoader: gltfMod.GLTFLoader }));
  }
  return threeModsPromise;
}

function makeConveyorMaterial(THREE) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float v = vUv.y - uTime * 0.165;
        float slat = fract(v * 52.0);
        float ridge = smoothstep(0.0, 0.14, slat) * smoothstep(0.36, 0.18, slat);
        float groove = smoothstep(0.84, 0.96, slat);
        float cx = abs(vUv.x - 0.5) * 2.0;
        float chevPhase = fract((v - cx * 0.018) * 13.0);
        float chevron = smoothstep(0.04, 0.12, chevPhase) * smoothstep(0.24, 0.15, chevPhase) * smoothstep(0.68, 0.35, cx);
        float edgeShade = mix(0.62, 1.0, smoothstep(0.98, 0.72, cx));
        vec3 base = vec3(0.11, 0.12, 0.16);
        vec3 hi   = vec3(0.24, 0.25, 0.31);
        vec3 chev = vec3(0.45, 0.43, 0.54);
        vec3 col = (mix(base, hi, ridge) * (1.0 - groove * 0.38) + chev * chevron * 0.42) * edgeShade;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

function makeGlowSpriteTex(THREE, innerHex, outerRgba, symbol = '') {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 3, 32, 32, 30);
  gr.addColorStop(0, innerHex);
  gr.addColorStop(0.55, outerRgba);
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  if (symbol) {
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(symbol, 32, 34);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function percentile(arr, p) {
  if (!arr.length) return 0;
  const s = arr.slice().sort((a, b) => a - b);
  return +s[Math.min(s.length - 1, Math.max(0, Math.floor((p / 100) * s.length)))].toFixed(2);
}

const HIT_LABELS = {
  wizard_cat:   { icon: '🎨', title: 'Māksliniece Kaķe',  sub: 'Klikšķini, lai zīmētu' },
  paintings:    { icon: '🖼️', title: 'Galerijas Darbi',   sub: 'Apskatīt kolēģu zīmējumus' },
  aquarium:     { icon: '🐟', title: 'Dzīvs Akvārijs',    sub: 'Iemest barību zivīm' },
  portal:       { icon: '🌀', title: 'Portāla Arka',      sub: 'Savieno konveijeru ar katlu' },
  boss_chamber: { icon: '🍫', title: 'Katla sargs', sub: 'Piepildi katlu ar konfektēm!' },
  boss_valve:   { icon: '⚙️', title: 'Misiņa Vārsts',     sub: 'Griez pie ≥40% spiediena!' },
  cafe:         { icon: '🍓', title: 'Kāmis Pipars', sub: 'Zemeņu ievārījums' },
  red_devil:    { icon: '😈', title: 'Sarkanais Velniņš', sub: 'Padoms un sveiciens' },
  orange_cat:   { icon: '🐱', title: 'Oranžais Kaķis',    sub: 'Pabarot ar Želejas Zivtiņu' },
  green_jelly:  { icon: '🟢', title: 'Pufs',              sub: 'Pasveicināt želeju' },
  arcade:       { icon: '🕹️', title: 'Konfekšu Automāts', sub: 'Atvērt / paslēpt pulti' },
  belt_candy:   { icon: '🍬', title: 'Svaiga Konfekte',   sub: 'Noķer gardumu no lentes (+6)' }
};

export async function createCandyDioramaRuntime(viewportEl, initW, initH, quality, callbacks = {}) {
  const tBoot0 = performance.now();
  const { THREE, GLTFLoader } = await loadThreeModules();

  const canvas = document.createElement('canvas');
  canvas.className = 'mx-three-lite-canvas';
  Object.assign(canvas.style, {
    position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block', zIndex: '1'
  });
  viewportEl.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    stencil: false,
    powerPreference: 'default'
  });
  renderer.setPixelRatio(1);
  renderer.info.autoReset = false;
  renderer.setSize(initW || 960, initH || 540, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = false;

  const gl = renderer.getContext();
  const gpuTimerExt = gl ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : null;
  const pendingQueries = [];
  const gpuSamples = [];
  const cpuSamples = [];
  const intervalSamples = [];

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x2d2018);

  // Camera framing presets ensuring ALL 3 Heroes + Brass Valve + Pufs + Devil stay 100% INSIDE frame at 960x500, 1280x720 & 430x840!
  const OPEN_CAM_POS   = new THREE.Vector3(5.34, 1.44, 7.22);
  const OPEN_CAM_LOOK  = new THREE.Vector3(5.32, 0.92, 1.68);
  const FULL_CAM_POS   = new THREE.Vector3(5.65, 1.44, 7.28);
  const FULL_CAM_LOOK  = new THREE.Vector3(5.65, 0.94, 1.72);
  const NARROW_OPEN_POS  = new THREE.Vector3(6.14, 1.40, 10.75);
  const NARROW_OPEN_LOOK = new THREE.Vector3(6.14, 0.48, 1.68);
  const NARROW_FULL_POS  = new THREE.Vector3(6.14, 1.48, 9.85);
  const NARROW_FULL_LOOK = new THREE.Vector3(6.14, 0.92, 1.68);

  const curCamPos = OPEN_CAM_POS.clone();
  const curCamLook = OPEN_CAM_LOOK.clone();
  let curCssW = initW || 960, curCssH = initH || 540;
  const camera = new THREE.PerspectiveCamera(52, curCssW / Math.max(1, curCssH), 0.1, 48);
  camera.position.copy(curCamPos);
  camera.lookAt(curCamLook);
  scene.add(camera);

  const studioEnvRT = buildBalancedStudioEnv(THREE, renderer);
  const studioEnv = studioEnvRT.texture;
  const tex = createCraftTextures(THREE);

  // Balanced Directional Skylight + Soft Hemisphere + Local Color Bounce Point Lights (ZERO orange overload!)
  const hemiLight = new THREE.HemisphereLight(0xfff4e3, 0x885344, .89);
  const sunLight = new THREE.DirectionalLight(0xfff5e2, 1.42);
  sunLight.position.set(-3.4, 7.2, 4.4);
  const aqLight = new THREE.PointLight(0x42e0f5, 0.95, 4.4, 1.8);
  aqLight.position.set(4.35, 1.15, 2.38);
  const portalLight = new THREE.PointLight(0x8e64ff, 1.25, 4.6, 1.8);
  portalLight.position.set(6.18, 1.05, 2.28);
  const boilerLight = new THREE.PointLight(0xffb45c, 0.85, 4.2, 1.8);
  boilerLight.position.set(7.88, 1.48, 2.55);
  scene.add(hemiLight, sunLight, aqLight, portalLight, boilerLight);

  const loader = new GLTFLoader();
  const CLUB_BASE = new URL('../../../assets/club/', import.meta.url).href;
  const MBASE = `${CLUB_BASE}models/`;
  const loadGlb = (url) => new Promise((resolve) => {
    loader.load(url, (gltf) => resolve(gltf.scene), undefined, () => resolve(null));
  });

  const pbrMats = [];
  const archMats = [];
  function applySelectivePBR(root, envIntensity = 0.95) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (!m) return;
      if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
      if (m.isMeshStandardMaterial) {
        m.envMap = studioEnv;
        m.envMapIntensity = envIntensity;
        m.__dayEnvIntensity = envIntensity;
        m.roughness = Math.max(0.16, Math.min(0.80, m.roughness ?? 0.42));
        m.metalness = Math.min(0.32, m.metalness ?? 0.05);
        m.needsUpdate = true;
        pbrMats.push(m);
      }
    });
  }

  // Grounded Soft Contact Shadows
  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ map: tex.contactShadow, transparent: true, depthWrite: false });
  const emeraldShadowMat = new THREE.MeshBasicMaterial({ map: tex.emeraldShadow, transparent: true, depthWrite: false });
  const addShadow = (x, z, r, emerald = false) => {
    const m = new THREE.Mesh(shadowGeo, emerald ? emeraldShadowMat : shadowMat);
    m.position.set(x, 0.018, z);
    m.scale.set(r * 2, 1, r * 1.85);
    scene.add(m);
    return m;
  };

  const state = {
    loaded: false,
    disposed: false,
    contextLost: false,
    nightMode: false,
    loadMs: 0,
    portalPulse: 0,
    hoveredKind: null,
    hoveredCandy: null,
    boardOpen: true,
    activeMissionToken: 1
  };

  // The workshop extends behind the entire tray. DOM controls handle
  // their own input and the belt is continuous through both halves.
  const pickTargets=[];
  const registerClickable = (obj, kind, extra = null) => {
    obj.traverse((ch) => {
      if (ch.isMesh) {
        ch.userData.rgKind = kind;
        ch.userData.rgExtra = extra;
        pickTargets.push(ch);
      }
    });
  };
  const addInvisibleHitBox = (kind, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(x, y, z);
    m.userData.rgKind = kind;
    scene.add(m);
    pickTargets.push(m);
    return m;
  };

  // 1. Build Balanced Architectural Room Shell (honey-oak parquet, sandstone masonry, dark walnut beams & skylight)
  const arch = buildClubArchitecture(THREE, scene, tex, studioEnv, pbrMats, archMats);
  registerClickable(arch.cafeGroup, 'cafe');

  // The dawn circuit is strung between the rafters. Its lights remember
  // completed missions without allocating an extra PointLight per bulb.
  const garland = new THREE.Group();
  scene.add(garland);
  const atWire = i => new THREE.Vector3(3.54+i*.32, 2.62-.28*Math.abs(Math.sin(i*Math.PI/8)),1.54);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length:17},(_,i)=>atWire(i))),36,.009,5),
    new THREE.MeshBasicMaterial({color:0x5d321f}));
  garland.add(cable);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(.044,10,7),new THREE.MeshBasicMaterial({toneMapped:false}),16);
  const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(.35,.34),new THREE.MeshBasicMaterial({map:tex.sunPool,transparent:true,opacity:.94,depthWrite:false,blending:THREE.AdditiveBlending}),16);
  garland.add(lamps,halos);
  const wireMatrix = new THREE.Matrix4();
  const lampOrder = [8,7,9,6,10,5,11,4,12,3,13,2,14,1,15,0];
  const ornament = new THREE.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5, r=i%2?.054:.112;
    ornament[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r);
  }
  ornament.closePath();
  const prize = new THREE.Mesh(new THREE.ExtrudeGeometry(ornament,{depth:.025,bevelSegments:2,bevelSize:.009,bevelThickness:.008}),
    new THREE.MeshStandardMaterial({metalness:.6, roughness:.25,envMap:studioEnv,emissive:0x805410}));
  const centre=atWire(8);
  prize.position.set(centre.x,centre.y-.295,centre.z+.06);
  garland.add(prize);
  // Rebuild the clock above the portal. The visible gems are instanced
  // so revealing the twelfth hour costs the same as revealing the first.
  const clock=new THREE.Group();
  clock.position.copy(prize.position);
  clock.position.z-=.036;
  const brass=prize.material.clone();
  brass.color.setHex(0xffbf4b);
  brass.emissive.setHex(0x743300);
  const bezel=new THREE.Mesh(new THREE.TorusGeometry(.205,.022,10,48),brass);
  const dial=new THREE.Mesh(new THREE.CircleGeometry(.20,48),new THREE.MeshBasicMaterial({color:0x06426a}));
  const jewels=new THREE.InstancedMesh(new THREE.SphereGeometry(.019,12,8),new THREE.MeshBasicMaterial({toneMapped:false}),12);
  for(let i=0;i<12;i++){
    const a=2*Math.PI*i/12;
    jewels.setMatrixAt(i,wireMatrix.makeTranslation(.164*Math.sin(a),.164*Math.cos(a),.012));
  }
  clock.add(bezel,dial,jewels);
  garland.add(clock);
  const setDawn = (won, palette = 0) => {
    clock.visible=won>=1;
    dial.visible=won>=2;
    jewels.visible=won>=3;
    prize.visible=won>=5;
    prize.material.color.setHex(won>=12 ? 0xffc143 : 0xdce9fa);
    prize.material.emissive.setHex(won>=12 ? 0x915106 : 0x344961);
    prize.scale.setScalar(won>=16 ? 1.16 : 1);
    const colours = [[0xffcb58,0xff796d,0xfff1bc],[0x61e5ff,0xa993ff,0xffd8fa]][palette];
    const hour=Math.min(12,Math.floor(won/100));
    const accent=[0,0x68f9ff,0xffad39,0xa7ffc0,0xc0eaff,0xff7299,0x27e4ef,
      0xff8152,0xffff80,0xff99db,0xffcc22,0x75eeff,0xfff4bc][hour];
    if(hour)prize.material.color.setHex(accent);
    for(let i=0;i<12;i++){
      const colour=i<hour?0xffdc44:i===hour?0xffffff:0x3692ba;
      jewels.setColorAt(i,new THREE.Color(colour));
    }
    jewels.instanceColor.needsUpdate=true;
    for(let i=0;i<16;i++){
      const p=atWire(lampOrder[i]+.5);
      wireMatrix.makeScale(1,1.32,1).setPosition(p.x,p.y-.042,p.z);
      lamps.setMatrixAt(i,wireMatrix);
      lamps.setColorAt(i,new THREE.Color(i<won ? (i<hour ? accent : won>=16 && i%4===0 ? 0xffffff : colours[i%3]) : 0xffedb5));
      wireMatrix.makeTranslation(p.x,p.y-.042,p.z+.05);
      halos.setMatrixAt(i,wireMatrix);
      halos.setColorAt(i,new THREE.Color(colours[i%3]));
    }
    halos.count = Math.min(16,won);
    lamps.instanceMatrix.needsUpdate=halos.instanceMatrix.needsUpdate=true;
    lamps.instanceColor.needsUpdate=halos.instanceColor.needsUpdate=true;
    halos.frustumCulled=false;
  };
  setDawn(0);

  // 2. Framed Colleague Artworks on Left Gallery Wall (x = 1.65 .. 2.95, completely clear of Aquarium!)
  {
    const texLoader = new THREE.TextureLoader();
    const artSpecs = [
      { img: 'art/art_0.png', pos: [1.82, 1.56, 1.29], sz: [0.56, 0.44] },
      { img: 'art/art_1.png', pos: [2.52, 1.62, 1.29], sz: [0.52, 0.40] },
      { img: 'art/art_2.png', pos: [1.84, 1.02, 1.29], sz: [0.46, 0.42] },
      { img: 'art/art_3.png', pos: [2.54, 1.08, 1.29], sz: [0.44, 0.36] }
    ];
    for (const a of artSpecs) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(a.sz[0] + 0.08, a.sz[1] + 0.08, 0.04), arch.walnutMat);
      frame.position.set(a.pos[0], a.pos[1], a.pos[2]);
      const imgTex = texLoader.load(`${CLUB_BASE}${a.img}?v=2`);
      imgTex.colorSpace = THREE.SRGBColorSpace;
      const artMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(a.sz[0], a.sz[1]),
        new THREE.MeshBasicMaterial({ map: imgTex, toneMapped: false })
      );
      artMesh.position.set(a.pos[0], a.pos[1], a.pos[2] + 0.025);
      frame.userData.rgKind = 'paintings';
      artMesh.userData.rgKind = 'paintings';
      scene.add(frame, artMesh);
      pickTargets.push(frame, artMesh);
    }
  }

  // 3. Build the THREE Distinct, Breathing Back-Wall Hero Silhouettes!
  const aquariumHero = buildAquariumHero(THREE, scene, tex, studioEnv, CLUB_BASE, pbrMats, registerClickable);
  const portalHero   = buildPortalArchHero(THREE, scene, tex, studioEnv, pbrMats, makeGlowSpriteTex, registerClickable);
  const boilerHero   = buildBossBoilerHero(THREE, scene, tex, studioEnv, pbrMats, registerClickable, addInvisibleHitBox);

  // Subtle ambient contact shadows grounding the 3 back-wall heroes
  addShadow(4.52, 1.92, 0.96);
  addShadow(7.68, 1.98, 0.80);

  // 4. Load Real 3D Hero Character & Prop GLBs (Devil, Orange Cat, Wizard Cat, Hamster Barista, Arcade Cabinet)
  const GLB_FILES = ['char_red_devil.glb', 'witch_cat_art.glb', 'hamster_barista.glb', 'arcade_candy.glb'];
  const glbCache = new Map();
  await Promise.all(GLB_FILES.map(async (f) => {
    const s = await loadGlb(`${MBASE}${f}?v=3`);
    if (s) { applySelectivePBR(s, f.startsWith('char_') ? 1.05 : 0.88); glbCache.set(f, s); }
  }));
  if (state.disposed) return null;

  function instantiateNormalized(src, targetH, pos, rotY = 0, mirrorX = false) {
    const obj = src.clone(true);
    const box = new THREE.Box3().setFromObject(obj);
    const sz = new THREE.Vector3(), ctr = new THREE.Vector3();
    box.getSize(sz); box.getCenter(ctr);
    const k = sz.y > 0.001 ? targetH / sz.y : 1;
    obj.position.set(-ctr.x * k, -box.min.y * k, -ctr.z * k);
    obj.scale.setScalar(k);
    const wrap = new THREE.Group();
    wrap.add(obj);
    wrap.position.set(pos[0], pos[1], pos[2]);
    wrap.rotation.y = rotY;
    if (mirrorX) wrap.scale.set(-1, 1, 1);
    scene.add(wrap);
    return wrap;
  }

  // Independent, non-synchronized actor registry with look-before-move gaze anticipation!
  const actors = {};
  const registerActor = (key, wrap, basePos, baseRotY, shadowRadius = 0.30, labelHeight = 0.86, emeraldSh = false) => {
    const sh = basePos[1] < 0.08 ? addShadow(basePos[0], basePos[2], shadowRadius, emeraldSh) : null;
    actors[key] = {
      wrap,
      baseX: basePos[0], baseY: basePos[1], baseZ: basePos[2],
      x: basePos[0], z: basePos[2],
      baseRotY, yaw: baseRotY,
      lookYaw: 0, targetLookYaw: 0,
      weightShift: 0,
      sh, labelHeight,
      reactTimer: 0, reactKind: 'idle', reactPower: 0, hoverScale: 1,
      phase: (Object.keys(actors).length + 1) * 1.93, // Distinct non-synchronized phases!
      actionClock: 0,
      rig: null
    };
  };

  // Far-left Gingerbread Arcade Cabinet (visible when console minimized — clicks open console!)
  if (glbCache.has('arcade_candy.glb')) {
    const arc = instantiateNormalized(glbCache.get('arcade_candy.glb'), 1.24, [1.55, 0, 3.05], 0.88, true);
    addShadow(1.55, 3.05, 0.56);
    registerClickable(arc, 'arcade');
  }

  // Far-left Wizard Cat Artist on cream rug (completely clear of Aquarium!)
  if (glbCache.has('witch_cat_art.glb')) {
    const wc = instantiateNormalized(glbCache.get('witch_cat_art.glb'), 0.86, [2.74, 0, 2.28], 0.28, false);
    registerClickable(wc, 'wizard_cat');
    registerActor('wizard_cat', wc, [2.74, 0, 2.28], 0.28, 0.34, 0.96);
  }

  // Far-right Hamster Barista behind Walnut Löfbergs Counter
  if (glbCache.has('hamster_barista.glb')) {
    const hb = instantiateNormalized(glbCache.get('hamster_barista.glb'), 0.50, [9.25, 0.82, 3.22], -0.62, false);
    registerClickable(hb, 'cafe');
    registerActor('hamster', hb, [9.25, 0.82, 3.22], -0.62, 0, 0.65);
  }

  const kitten=fishingCat(THREE,scene,studioEnv);
  registerActor('orange_cat',kitten.root,[4.64,1.592,1.91],0,.28,.33);
  registerClickable(kitten.root,'orange_cat');

  // Foreground Center-Right: 3D Red Devil with fitted Royal Golden Crown & Mug
  let kingCrown = null, smile;
  if (glbCache.has('char_red_devil.glb')) {
    const rd = instantiateNormalized(glbCache.get('char_red_devil.glb'), 0.82, [6.58, 0, 3.04], -0.22, false);
    smile=fitSmile(THREE,rd,studioEnv);
    registerClickable(rd, 'red_devil');
    registerActor('red_devil', rd, [6.58, 0, 3.04], -0.22, 0.35, 0.92);

    kingCrown = new THREE.Group();
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf4c442, roughness: 0.22, metalness: 0.74, envMap: studioEnv, envMapIntensity: 1.45 });
    const velvetMat = new THREE.MeshStandardMaterial({ color: 0xa2122a, roughness: 0.62, metalness: 0.05, envMap: studioEnv, envMapIntensity: 0.6 });
    const gemMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.15, emissive: 0x300816, envMap: studioEnv });
    pbrMats.push(goldMat, velvetMat, gemMat);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.086, 0.072, 16), goldMat);
    const cushion = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), velvetMat);
    cushion.scale.set(1, 0.72, 1); cushion.position.y = 0.010;
    const tipInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.032, 0.088, 6), goldMat, 5);
    const pearlInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.017, 8, 6), goldMat, 5);
    const gemInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 8, 6), gemMat, 5);
    const dum = new THREE.Object3D();
    const colRuby = new THREE.Color(0xff2248), colBlue = new THREE.Color(0x2ec8ff);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.PI * 0.1;
      dum.position.set(Math.cos(a) * 0.094, 0.064, Math.sin(a) * 0.094);
      dum.rotation.set(Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16);
      dum.scale.setScalar(1); dum.updateMatrix();
      tipInst.setMatrixAt(i, dum.matrix);
      dum.position.set(Math.cos(a) * 0.102, 0.108, Math.sin(a) * 0.102);
      dum.rotation.set(0, 0, 0); dum.updateMatrix();
      pearlInst.setMatrixAt(i, dum.matrix);
      dum.position.set(Math.cos(a) * 0.098, -0.002, Math.sin(a) * 0.098);
      dum.scale.set(1, 1.15, 0.75); dum.updateMatrix();
      gemInst.setMatrixAt(i, dum.matrix);
      gemInst.setColorAt(i, i % 2 === 0 ? colRuby : colBlue);
    }
    tipInst.instanceMatrix.needsUpdate = true;
    pearlInst.instanceMatrix.needsUpdate = true;
    gemInst.instanceMatrix.needsUpdate = true;
    if (gemInst.instanceColor) gemInst.instanceColor.needsUpdate = true;
    kingCrown.add(band, cushion, tipInst, pearlInst, gemInst);
    kingCrown.position.set(0.012, 0.764, 0.162);
    kingCrown.rotation.set(0.08, 0.0, -0.03);
    rd.add(kingCrown);
  }

  // Foreground Left-of-Center: REAL 3D VOLUMETRIC TRANSLUCENT EMERALD JELLY PUFS (positioned cleanly ABOVE bottom status bar!)
  {
    const pufs = buildPufs3D(THREE);
    pufs.wrap.position.set(5.05, 0, 3.82);
    pufs.wrap.rotation.y = 0.14;
    pufs.bodyRig.scale.setScalar(1.07);
    scene.add(pufs.wrap);
    registerClickable(pufs.wrap, 'green_jelly');
    registerActor('green_jelly', pufs.wrap, [5.05, 0, 3.82], 0.14, 0.30, 0.68, true);
    actors.green_jelly.rig = pufs;
  }

  // Generous invisible hit boxes for effortless desktop & touch clicking
  addInvisibleHitBox('aquarium',  4.52, 0.96, 1.78, 1.72, 1.18, 0.65);
  addInvisibleHitBox('portal',    6.18, 0.92, 1.62, 1.24, 1.55, 0.45);
  addInvisibleHitBox('paintings', 2.18, 1.35, 1.32, 1.35, 1.05, 0.32);
  if (!actors.wizard_cat) addInvisibleHitBox('wizard_cat',2.74, 0.56, 2.28, 0.85, 1.05, 0.85);
  addInvisibleHitBox('cafe',      9.35, 0.85, 3.30, 1.50, 1.35, 1.50);

  // 5. ONE Single Sculpted S-Curve Conveyor Belt starting DIRECTLY beneath the Console Chute Spout -> curving straight into Portal Arch!
  const beltPts = [
    new THREE.Vector3(1.55, 0.045, 5.75),
    new THREE.Vector3(2.85, 0.045, 5.38),
    new THREE.Vector3(3.98, 0.045, 4.88),
    new THREE.Vector3(4.36, 0.045, 4.10),
    new THREE.Vector3(4.92, 0.045, 3.36),
    new THREE.Vector3(5.68, 0.045, 2.66),
    new THREE.Vector3(6.14, 0.045, 2.08),
    new THREE.Vector3(6.18, 0.045, 1.60)
  ];
  const beltCurve = new THREE.CatmullRomCurve3(beltPts);
  const beltTopY = 0.052;
  const beltHalfW = 0.21;
  const sampleBelt = (u) => {
    const cu = Math.max(0, Math.min(1, u));
    const pos = beltCurve.getPoint(cu);
    const dir = beltCurve.getTangent(cu).normalize();
    return { pos, dir };
  };
  const beltMat = makeConveyorMaterial(THREE);
  {
    const segs = 90;
    const posArr = new Float32Array((segs + 1) * 2 * 3);
    const uvArr = new Float32Array((segs + 1) * 2 * 2);
    const idxArr = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const { pos, dir } = sampleBelt(t);
      const rx = -dir.z, rz = dir.x;
      const o = i * 6;
      posArr[o]     = pos.x - rx * beltHalfW; posArr[o + 1] = beltTopY; posArr[o + 2] = pos.z - rz * beltHalfW;
      posArr[o + 3] = pos.x + rx * beltHalfW; posArr[o + 4] = beltTopY; posArr[o + 5] = pos.z + rz * beltHalfW;
      const uo = i * 4;
      uvArr[uo] = 0; uvArr[uo + 1] = t; uvArr[uo + 2] = 1; uvArr[uo + 3] = t;
      if (i < segs) { const q = i * 2; idxArr.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    const beltGeo = new THREE.BufferGeometry();
    beltGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    beltGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    beltGeo.setIndex(idxArr);
    scene.add(new THREE.Mesh(beltGeo, beltMat));

    // Matte-brass / walnut edge rails + glossy instanced rainbow jelly bean bumpers lining BOTH sides!
    for (const s of [-1, 1]) {
      const railPts = [];
      for (let i = 0; i <= 36; i++) {
        const { pos, dir } = sampleBelt(i / 36);
        const rx = -dir.z, rz = dir.x;
        railPts.push(new THREE.Vector3(pos.x + rx * s * (beltHalfW + 0.024), beltTopY - 0.004, pos.z + rz * s * (beltHalfW + 0.024)));
      }
      const rCurve = new THREE.CatmullRomCurve3(railPts);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 44, 0.024, 6, false), arch.walnutMat));
    }

    const bumpCount = 44;
    const bumpMat = new THREE.MeshStandardMaterial({ roughness: 0.16, metalness: 0.05, envMap: studioEnv, envMapIntensity: 1.25 });
    pbrMats.push(bumpMat);
    const bumpInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.052, 10, 8), bumpMat, bumpCount * 2);
    const pal = [0xe83b50, 0xf2a629, 0x3ec868, 0x3ca4f2, 0x9b5be8, 0xf25ca0];
    const d = new THREE.Object3D();
    let bi = 0;
    for (let i = 0; i < bumpCount; i++) {
      const u = (i + 0.5) / bumpCount;
      const { pos, dir } = sampleBelt(u);
      const rx = -dir.z, rz = dir.x;
      const ang = Math.atan2(dir.x, dir.z);
      for (const s of [-1, 1]) {
        d.position.set(pos.x + rx * s * (beltHalfW + 0.068), 0.044, pos.z + rz * s * (beltHalfW + 0.068));
        d.rotation.set(0, ang, 0);
        d.scale.set(0.95, 0.72, 1.38);
        d.updateMatrix();
        bumpInst.setMatrixAt(bi, d.matrix);
        bumpInst.setColorAt(bi, new THREE.Color(pal[(i + (s > 0 ? 2 : 0)) % pal.length]));
        bi++;
      }
    }
    bumpInst.instanceMatrix.needsUpdate = true;
    if (bumpInst.instanceColor) bumpInst.instanceColor.needsUpdate = true;
    scene.add(bumpInst);
  }
  let FUNNEL_BELT_U = 0.12;
  const beltEndPos = sampleBelt(0.99).pos;

  // 6. Live Teleport Energy Arcs (Portal -> Boss Boiler & Portal -> Big Aquarium)
  const makeEnergyArc = (p0, pCtrl, p1, hex) => {
    const curve = new THREE.QuadraticBezierCurve3(p0, pCtrl, p1);
    const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.032, 6, false), mat);
    scene.add(mesh);
    return { mesh, mat, flash: 0 };
  };
  const bossBeam = makeEnergyArc(
    portalHero.eyeWorld.clone(),
    new THREE.Vector3(7.02, 1.98, 2.04),
    boilerHero.ventWorld.clone(),
    0x68f0ff
  );
  const fishBeam = makeEnergyArc(
    portalHero.eyeWorld.clone(),
    new THREE.Vector3(5.26, 1.82, 2.02),
    aquariumHero.topPos.clone(),
    0x5cffb8
  );

  // 7. Zero-Allocation Fixed Pool of 36 VFX Sprites (including pressurized white steam puffs for the Brass Valve!)
  const fxTextures = {
    spark: makeGlowSpriteTex(THREE, '#ffffff', 'rgba(110, 230, 255, 0.85)', '✦'),
    star:  makeGlowSpriteTex(THREE, '#fff8c8', 'rgba(255, 210, 60, 0.90)', '★'),
    heart: makeGlowSpriteTex(THREE, '#ffd8ec', 'rgba(255, 80, 150, 0.90)', '♥'),
    cyan:  makeGlowSpriteTex(THREE, '#e8ffff', 'rgba(56, 210, 255, 0.92)'),
    steam: makeGlowSpriteTex(THREE, '#ffffff', 'rgba(232, 240, 248, 0.72)')
  };
  const fxSharedMats = {
    spark: new THREE.SpriteMaterial({ map: fxTextures.spark, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    star:  new THREE.SpriteMaterial({ map: fxTextures.star,  transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false }),
    heart: new THREE.SpriteMaterial({ map: fxTextures.heart, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false }),
    cyan:  new THREE.SpriteMaterial({ map: fxTextures.cyan,  transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    steam: new THREE.SpriteMaterial({ map: fxTextures.steam, transparent: true, opacity: 0.72, blending: THREE.NormalBlending, depthWrite: false })
  };
  const FX_POOL_MAX = 36;
  const fxPool = Array.from({ length: FX_POOL_MAX }, () => {
    const sp = new THREE.Sprite(fxSharedMats.star);
    sp.visible = false;
    sp.renderOrder = 8;
    scene.add(sp);
    return { sp, active: false, vx: 0, vy: 0, vz: 0, life: 0, max: 0.5, baseSz: 0.14, isSteam: false };
  });
  let fxCursor = 0;
  function spawnFxBurst(x, y, z, kind = 'spark', count = 4, spread = 0.40) {
    const mat = fxSharedMats[kind] || fxSharedMats.spark;
    const isSteam = kind === 'steam';
    for (let i = 0; i < count; i++) {
      const slot = fxPool[fxCursor];
      fxCursor = (fxCursor + 1) % FX_POOL_MAX;
      slot.sp.material = mat;
      slot.sp.visible = true;
      slot.sp.position.set(x + (Math.random() - 0.5) * 0.14, y + (Math.random() - 0.5) * 0.10, z + (Math.random() - 0.5) * 0.12);
      slot.baseSz = isSteam ? (0.20 + Math.random() * 0.12) : (kind === 'cyan' ? 0.11 + Math.random() * 0.06 : 0.13 + Math.random() * 0.07);
      slot.sp.scale.set(slot.baseSz, slot.baseSz, 1);
      const a = Math.random() * Math.PI * 2;
      slot.vx = Math.cos(a) * spread * (0.4 + Math.random() * 0.7);
      slot.vy = isSteam ? (0.75 + Math.random() * 0.55) : (0.38 + Math.random() * 0.60);
      slot.vz = Math.sin(a) * spread * (0.4 + Math.random() * 0.7);
      slot.life = 0;
      slot.max = isSteam ? (0.65 + Math.random() * 0.35) : (0.44 + Math.random() * 0.24);
      slot.isSteam = isSteam;
      slot.active = true;
    }
  }

  // 8. SINGLE 3x2 Candy Sprite Atlas + InstancedMesh Batching (belt candies + boiler candy pile + shadows = 3 Draw Calls!)
  const candyAtlasCv = document.createElement('canvas'); candyAtlasCv.width = 384; candyAtlasCv.height = 256;
  const candyAtlasCtx = candyAtlasCv.getContext('2d');
  const candyAtlasTex = new THREE.CanvasTexture(candyAtlasCv);
  candyAtlasTex.colorSpace = THREE.SRGBColorSpace;
  function paintCandyAtlas(list) {
    candyAtlasCtx.clearRect(0, 0, 384, 256);
    for (let i = 0; i < 6; i++) {
      const cv = list[i];
      if (!cv) continue;
      candyAtlasCtx.drawImage(cv, (i % 3) * 128, Math.floor(i / 3) * 128, 128, 128);
    }
    candyAtlasTex.needsUpdate = true;
  }
  paintCandyAtlas(Array.from({ length: 6 }, (_, i) => getCandySpriteCanvas(i)));
  loadKonfektesSprites().then((sp) => {
    if (!state.disposed && sp?.base) paintCandyAtlas(sp.base);
  });

  function makeInstancedCandyMesh(maxCount, planeSz, renderOrd = 4) {
    const geo = new THREE.PlaneGeometry(planeSz, planeSz);
    const typesArr = new Float32Array(maxCount);
    const typeAttr = new THREE.InstancedBufferAttribute(typesArr, 1);
    geo.setAttribute('aType', typeAttr);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true, side: THREE.DoubleSide,
      uniforms: { uAtlas: { value: candyAtlasTex } },
      vertexShader: `
        attribute float aType;
        varying vec2 vUv;
        void main() {
          float col = mod(aType, 3.0);
          float row = floor(aType / 3.0);
          vUv = vec2((col + uv.x) / 3.0, 1.0 - (row + 1.0 - uv.y) * 0.5);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(uAtlas, vUv);
          if (c.a < 0.10) discard;
          gl_FragColor = c;
          #include <colorspace_fragment>
        }
      `
    });
    const inst = new THREE.InstancedMesh(geo, mat, maxCount);
    inst.count = 0;
    inst.renderOrder = renderOrd;
    inst.frustumCulled = false;
    return { inst, typesArr, typeAttr };
  }

  const MAX_BELT_CANDIES = 20;
  const MAX_CHAMBER_CANDIES = 32;
  const beltBatch = makeInstancedCandyMesh(MAX_BELT_CANDIES, 0.21, 4);
  scene.add(beltBatch.inst);
  const beltShadowInst = new THREE.InstancedMesh(shadowGeo, shadowMat, MAX_BELT_CANDIES);
  beltShadowInst.count = 0;
  beltShadowInst.frustumCulled = false;
  scene.add(beltShadowInst);

  const chamberBatch = makeInstancedCandyMesh(MAX_CHAMBER_CANDIES, 0.23, 5);
  boilerHero.group.add(chamberBatch.inst);

  const _tmpObj = new THREE.Object3D();
  const activeBeltCandies = [];
  const chamberCandies = [];
  const dropQueue = [];
  let candySeq = 0;

  function createCandyObj(candyType = 0, startU = FUNNEL_BELT_U * 0.78, token = state.activeMissionToken) {
    const ti = ((candyType | 0) % 6 + 6) % 6;
    const lp = sampleBelt(startU / 0.78).pos;
    return { u: startU, speed: 0.275, dropT: 0, candyType: ti, idx: ++candySeq, token, pos: lp.clone() };
  }

  // Visual candy spawn inside Coffee Boss Boiler (purely visual — authoritative counters live in MissionTracker!)
  function spawnChamberCandyVisual(candyType = 0, settledImmediate = false) {
    const ti = ((candyType | 0) % 6 + 6) % 6;
    if (chamberCandies.length >= MAX_CHAMBER_CANDIES) chamberCandies.shift();
    const idx = chamberCandies.length;
    const row = Math.floor(idx / 5);
    const slot = idx % 5;
    const spreadX = -0.44 + (slot / 4) * 0.88 + (Math.random() - 0.5) * 0.08;
    const targetY = 0.24 + row * 0.15 + (Math.random() - 0.5) * 0.025;
    const zLayer = 0.13 + (idx % 3) * 0.02;
    chamberCandies.push({
      x: settledImmediate ? spreadX : spreadX * 0.35,
      targetX: spreadX,
      y: settledImmediate ? targetY : (boilerHero.H - 0.08),
      targetY,
      z: zLayer,
      vy: settledImmediate ? 0 : -1.2,
      rot: (Math.random() - 0.5) * 1.3,
      vrot: (Math.random() - 0.5) * 4.8,
      settled: settledImmediate,
      bonked: settledImmediate,
      candyType: ti
    });
  }

  // Immediate (< 150ms) authoritative visual sync from MissionTracker!
  function syncMissionVisuals(snap = {}) {
    if (typeof snap.missionToken === 'number' && snap.missionToken !== state.activeMissionToken) return;
    const bs = boilerHero.state;
    const as = aquariumHero.state;
    bs.wave = snap.level ?? bs.wave;
    bs.goal = snap.bossGoal ?? bs.goal;
    bs.hits = snap.bossHits ?? bs.hits;
    bs.pressure = snap.valvePressure ?? bs.pressure;
    bs.completed = !!snap.completed;
    as.goal = snap.fishGoal ?? as.goal;
    as.fed = snap.fishFed ?? as.fed;

    if ((snap.bossDelta || 0) > 0) {
      if(bs.hits>=bs.goal)nudgeValve(true);
      bossBeam.flash = 1.0;
      bs.flinch = 1.0;
      const toSpawn = Math.min(4, snap.bossDelta);
      for (let i = 0; i < toSpawn; i++) spawnChamberCandyVisual((bs.hits + i) % 6, false);
      spawnFxBurst(boilerHero.BASE_POS.x, boilerHero.BASE_POS.y + 0.96, boilerHero.BASE_POS.z + 0.63, 'star', 10, 1.04);
    }
    if ((snap.fishDelta || 0) > 0) {
      fishBeam.flash = 1.0;
      as.excite = 2.2;
      spawnFxBurst(aquariumHero.topPos.x, aquariumHero.topPos.y, aquariumHero.topPos.z + 0.26, 'cyan', 9, .88);
    }
    if (snap.completed) {
      spawnFxBurst(boilerHero.BASE_POS.x, boilerHero.BASE_POS.y + 1.05, boilerHero.BASE_POS.z + 0.24, 'star', 10, 0.65);
      spawnFxBurst(aquariumHero.topPos.x, aquariumHero.topPos.y, aquariumHero.topPos.z + 0.08, 'cyan', 8, 0.55);
    }
    boilerHero.repaintHeader(true);
    aquariumHero.repaintHeader();
  }

  function setLevelMission(wave = 1, bossGoal = 10, fishGoal = 5, bossHits = 0, fishFed = 0, missionToken = state.activeMissionToken, pressure = 0) {
    state.activeMissionToken = missionToken;
    clearPendingDrops();
    const bs = boilerHero.state;
    const as = aquariumHero.state;
    bs.wave = Math.max(1, wave | 0);
    bs.goal = Math.max(4, bossGoal | 0);
    bs.hits = Math.max(0, Math.min(bs.goal, bossHits | 0));
    bs.pressure = Math.max(0, Math.min(100, pressure | 0));
    bs.displayPressure = bs.pressure;
    bs.completed = false;
    bs.slamFlash=bs.flinch=0;
    bs.slamTimer=2.8;
    as.goal = Math.max(3, fishGoal | 0);
    as.fed = Math.max(0, Math.min(as.goal, fishFed | 0));
    chamberCandies.length = 0;
    const seed = Math.min(18, bs.hits);
    for (let i = 0; i < seed; i++) spawnChamberCandyVisual(i % 6, true);
    boilerHero.repaintHeader(true);
    aquariumHero.repaintHeader();
  }

  function setOrder(order,charge) {
    aquariumHero.sign.visible=!order || order==='fish';
    boilerHero.sign.visible=!order || order==='king';
    boilerHero.state.duel=order==='king';
    portalHero.setCharge(charge);
  }

  function dropAquariumFood(count = 2) {
    aquariumHero.dropFood(count);
    fishBeam.flash = Math.max(fishBeam.flash, 0.75);
  }

  let turning=0;
  function nudgeValve(turned, res) {
    boilerHero.nudgeValve(turned, res);
    const wp = new THREE.Vector3();
    boilerHero.valvePivot.getWorldPosition(wp);
    if (turned) {
      turning=.72;
      spawnFxBurst(wp.x, wp.y + 0.22, wp.z + 0.08, 'steam', 10, 0.45);
      spawnFxBurst(boilerHero.BASE_POS.x + 0.46, boilerHero.H + 0.32, boilerHero.BASE_POS.z + 0.08, 'steam', 8, 0.36);
      if (actors.red_devil) {
        actors.red_devil.targetLookYaw = 0.62;
        actors.red_devil.reactTimer = 1.1;
        actors.red_devil.reactKind = 'cheer';
      }
    } else {
      spawnFxBurst(wp.x, wp.y + 0.05, wp.z + 0.06, 'spark', 3, 0.22);
    }
    boilerHero.repaintHeader(true);
  }

  function setGoldenKoiUnlocked(unlocked) {
    aquariumHero.state.goldenKoiUnlocked = !!unlocked;
  }

  function removeCandy(idx) {
    if (idx >= 0 && idx < activeBeltCandies.length) activeBeltCandies.splice(idx, 1);
  }

  function clearPendingDrops(){
    for(const item of dropQueue)item.sprite?.remove();
    dropQueue.length=0;
  }

  // Reserve the same delivery slots for the chute and conveyor. Cluster large
  // cascades visually without affecting actual mission credit.
  function dropMatchedCandies(candies, duration, token) {
    const now = performance.now();
    const last = dropQueue[dropQueue.length-1];
    let at = Math.max(now+duration, (last?.atMs || 0)+152);
    const slots = [];
    for (const candy of candies.slice(0,6)) {
      if (at-now-duration>850) break;
      const item={candyType:candy.type,startU:FUNNEL_BELT_U*.78,token,atMs:at,delay:at-now-duration};
      slots.push(item);
      dropQueue.push(item);
      at+=152;
    }
    return slots;
  }

  // Targeted Character Reactions (NO collective swaying of everyone on every match!)
  function triggerReaction(kind = 'match', combo = 1) {
    if (kind === 'feed_cat') {
      if (actors.orange_cat) { actors.orange_cat.reactTimer = 1.35; actors.orange_cat.reactKind = 'happy'; }
      spawnFxBurst(4.64, 1.93, 2.12, 'heart', 7, 0.42);
      return;
    }
    if (kind === 'aquarium_splash') {
      aquariumHero.state.excite = 1.8;
      spawnFxBurst(4.52, 1.08, 1.98, 'cyan', 8, 0.52);
      if (actors.orange_cat) { actors.orange_cat.targetLookYaw = -0.88; }
      return;
    }
    if (kind === 'portal_click') {
      state.portalPulse = 1.35;
      spawnFxBurst(portalHero.eyeWorld.x, portalHero.eyeWorld.y, portalHero.eyeWorld.z + 0.06, 'cyan', 12, 0.72);
      return;
    }
    if (kind === 'boss_tap') {
      boilerHero.state.flinch = 0.75;
      boilerHero.state.slamFlash = 0.85;
      spawnFxBurst(boilerHero.BASE_POS.x, boilerHero.BASE_POS.y + 0.86, boilerHero.BASE_POS.z + 0.25, 'spark', 5, 0.35);
      return;
    }
    if (kind === 'pet_devil') {
      if (actors.red_devil) { actors.red_devil.reactTimer = 1.15; actors.red_devil.reactKind = 'cheer'; }
      spawnFxBurst(actors.red_devil?.x??6.58, 0.88, actors.red_devil?.z??3.04, 'star', 6, 0.42);
      return;
    }
    if (kind === 'pet_pufs') {
      if (actors.green_jelly) { actors.green_jelly.reactTimer = 1.25; actors.green_jelly.reactKind = 'wave'; }
      spawnFxBurst(4.96, 0.68, 4.38, 'spark', 6, 0.40);
      return;
    }
    if (kind === 'wizard_click') {
      if (actors.wizard_cat) { actors.wizard_cat.reactTimer = 1.1; actors.wizard_cat.reactKind = 'paint'; }
      spawnFxBurst(2.74, 0.85, 2.28, 'spark', 6, 0.42);
      return;
    }
    if (kind === 'hamster_click') {
      if (actors.hamster) { actors.hamster.reactTimer = 1.1; actors.hamster.reactKind = 'serve'; }
      spawnFxBurst(9.25, 1.25, 3.22, 'spark', 5, 0.36);
      return;
    }
    if (kind === 'overtake' || combo >= 3) {
      // Big milestone / rank overtake: Devil & Pufs celebrate, portal pulses!
      state.portalPulse = Math.max(state.portalPulse, 0.95);
      if (actors.red_devil) { actors.red_devil.reactTimer = 1.45; actors.red_devil.reactKind = 'cheer'; }
      if (actors.green_jelly) { actors.green_jelly.reactTimer = 1.35; actors.green_jelly.reactKind = 'wave'; }
      spawnFxBurst(actors.red_devil?.x??6.58, 0.92, actors.red_devil?.z??3.04, 'star', 7, 0.52);
    }
  }

  // Targeted Event Bridge: ONLY the relevant actor responds to each match type!
  const onCandyMatchEvent = (ev) => {
    if (state.disposed) return;
    const d = ev?.detail || {};
    if (d.fishCount > 0 || d.fishDelta > 0) {
      if (actors.orange_cat) {
        actors.orange_cat.targetLookYaw = -0.82; // Look toward aquarium BEFORE happy perk!
        actors.orange_cat.reactTimer = 1.25;
        actors.orange_cat.reactKind = 'happy';
      }
      spawnFxBurst(4.64, 1.93, 2.12, 'heart', 4, 0.35);
    }
    if (d.strawberries > 0) {
      if (actors.hamster) {
        actors.hamster.reactTimer = 1.15;
        actors.hamster.reactKind = 'serve';
      }
    }
    if ((d.combo || 1) >= 2) {
      if (actors.red_devil) {
        actors.red_devil.targetLookYaw = 0.52; // Glances at Coffee Boss Boiler then cheers!
        actors.red_devil.reactTimer = 1.25;
        actors.red_devil.reactKind = 'cheer';
      }
      state.portalPulse = Math.max(state.portalPulse, 0.75);
    } else if (d.bossDelta > 0 && actors.green_jelly) {
      actors.green_jelly.reactTimer = 0.85;
      actors.green_jelly.reactKind = 'wave';
    }
  };
  window.addEventListener('candyMatch', onCandyMatchEvent);

  // 9. Mouse Parallax + Raycast Hover & Click on the 3D Living Diorama
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  let targetMouseX = 0, targetMouseY = 0;
  let curMouseX = 0, curMouseY = 0;

  function hitTest(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    if (!hits.length) return null;
    // Prioritize small interactive valve over the larger boiler glass behind it!
    const valveHit = hits.find((h) => h.object.userData.rgKind === 'boss_valve');
    const chosen = valveHit || hits[0];
    return { kind: chosen.object.userData.rgKind, extra: chosen.object.userData.rgExtra, point: chosen.point };
  }

  const onPointerMove = (e) => {
    if (state.disposed) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    targetMouseX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    targetMouseY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    const hit = hitTest(e.clientX, e.clientY);
    const kind = hit?.kind || null;
    state.hoveredKind = kind;
    state.hoveredCandy = kind === 'belt_candy' ? hit.extra : null;
    canvas.style.cursor = kind ? 'pointer' : 'default';
    callbacks.onHover?.(kind ? { kind, info: HIT_LABELS[kind] || null, clientX: e.clientX, clientY: e.clientY } : null);
  };

  const onPointerDown = (e) => {
    if (state.disposed || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const hit = hitTest(e.clientX, e.clientY);
    if (!hit || !hit.kind) return;
    if (hit.kind === 'belt_candy' && hit.extra) {
      const idx = activeBeltCandies.indexOf(hit.extra);
      if (idx >= 0) {
        const p = hit.extra.pos;
        spawnFxBurst(p.x, p.y + 0.08, p.z, 'star', 7, 0.45);
        removeCandy(idx);
      }
    }
    callbacks.onClick?.(hit.kind, hit.extra);
  };

  const onPointerLeave = () => {
    targetMouseX = 0; targetMouseY = 0;
    state.hoveredKind = null;
    canvas.style.cursor = 'default';
    callbacks.onHover?.(null);
  };

  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerleave', onPointerLeave);

  try {
    if (typeof renderer.compileAsync === 'function') await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
  } catch {}
  if (state.disposed) return null;

  const onCtxLost = (e) => { e.preventDefault(); state.contextLost = true; };
  const onCtxRestored = () => { state.contextLost = false; try { renderer.compile(scene, camera); } catch {} };
  canvas.addEventListener('webglcontextlost', onCtxLost, false);
  canvas.addEventListener('webglcontextrestored', onCtxRestored, false);

  state.loaded = true;
  state.loadMs = +(performance.now() - tBoot0).toFixed(1);

  let narrowLayout=curCssW<680;
  function resize(cssW,cssH,narrow=cssW<680) {
    narrowLayout=narrow;
    if (state.disposed) return;
    curCssW = cssW || 960;
    curCssH = cssH || 540;
    const sz = quality.computeSize(curCssW, curCssH);
    renderer.setSize(sz.w, sz.h, false);
    const aspect = sz.w / Math.max(1, sz.h);
    camera.fov = aspect < 0.95 ? 54 : 52;
    // Keep projection tied to CSS even when the low tier rounds backing store dimensions.
    camera.aspect = curCssW / Math.max(1, curCssH);
    const tall = curCssH / curCssW;
    NARROW_OPEN_LOOK.y = tall > 1.4 ? -2.05 : -1.52;
    NARROW_OPEN_POS.z = tall > 1.4 ? 12.35 : 10.1;
    NARROW_FULL_POS.z = tall > 1.4 ? 11.85 : 8.7;
    frameRoom();
  }
  function frameRoom() {
    // Offset the optical axis so the puzzle and the workshop share the screen.
    const split=state.boardOpen && !narrowLayout;

    camera.clearViewOffset();
    camera.fov=split ? Math.max(54,2*Math.atan(.948/camera.aspect)*180/Math.PI) : camera.aspect<.95?54:52;
    if(split)camera.setViewOffset(curCssW,curCssH,-curCssW*.132,0,curCssW,curCssH);
    camera.updateProjectionMatrix();
  }

  function setNightMode(on) {
    state.nightMode = !!on;
    renderer.toneMappingExposure = on ? 0.86 : 1.06;
    hemiLight.color.setHex(on ? 0x2a3e78 : 0xfff4e3);
    hemiLight.groundColor.setHex(on ? 0x16142a : 0x885344);
    hemiLight.intensity = on ? 0.77 : .89;
    sunLight.color.setHex(on ? 0xbeb9ff : 0xfff5e2);
    sunLight.intensity = on ? 0.60 : 1.42;
    aqLight.intensity = on ? 2.6 : 0.95;
    portalLight.intensity = on ? 3.2 : 1.25;
    boilerLight.intensity = on ? 2.4 : 0.85;
    arch.skyPaneMat.color.setHex(on ? 0x4863a2 : 0xffffff);
    if (arch.ceilingPlankMat) arch.ceilingPlankMat.color.setHex(on ? 0x262c44 : 0xffe8cf);
    arch.sunBeamMat.opacity = on ? 0.06 : 0.72;
    arch.sunPoolDecal.material.opacity = on ? 0.06 : 0.72;
    scene.background.setHex(on ? 0x090e22 : 0x2d2018);
    for (const m of pbrMats) {
      m.envMapIntensity = on ? 0.34 : (m.__dayEnvIntensity ?? 0.90);
    }
  }

  function pollGpuQueries() {
    if (!gpuTimerExt || !pendingQueries.length) return;
    while (pendingQueries.length) {
      const q = pendingQueries[0];
      const avail = gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);
      const disjoint = gl.getParameter(gpuTimerExt.GPU_DISJOINT_EXT);
      if (!avail) break;
      pendingQueries.shift();
      if (!disjoint) {
        gpuSamples.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
        if (gpuSamples.length > 120) gpuSamples.shift();
      }
      gl.deleteQuery(q);
    }
  }

  let lastFrameAt = 0;

  function renderFrame(nowMs, dt, fromRaf = false) {
    if (state.disposed || state.contextLost) return 0;
    const nowS = nowMs * 0.001;
    if (fromRaf) {
      if (lastFrameAt) {
        intervalSamples.push(nowMs - lastFrameAt);
        if (intervalSamples.length > 120) intervalSamples.shift();
      }
      lastFrameAt = nowMs;
    }
    const t0 = performance.now();

    // Responsive camera framing + gentle mouse parallax
    curMouseX += (targetMouseX - curMouseX) * Math.min(1, dt * 5.2);
    curMouseY += (targetMouseY - curMouseY) * Math.min(1, dt * 5.2);
    const isNarrow=narrowLayout;
    const tgtPos = isNarrow
      ? (state.boardOpen ? NARROW_OPEN_POS : NARROW_FULL_POS)
      : (state.boardOpen ? OPEN_CAM_POS : FULL_CAM_POS);
    const tgtLook = isNarrow
      ? (state.boardOpen ? NARROW_OPEN_LOOK : NARROW_FULL_LOOK)
      : (state.boardOpen ? OPEN_CAM_LOOK : FULL_CAM_LOOK);
    curCamPos.lerp(tgtPos, Math.min(1, dt * 5.2));
    curCamLook.lerp(tgtLook, Math.min(1, dt * 5.2));
    // Keep the conveyor registered to the fixed glass outlet while playing.
    if(state.boardOpen){
      camera.position.copy(tgtPos);
      camera.lookAt(tgtLook);
      camera.updateMatrixWorld();
    }else{
      camera.position.set(curCamPos.x+curMouseX*.13,curCamPos.y-curMouseY*.06,curCamPos.z);
      camera.lookAt(curCamLook.x+curMouseX*.04,curCamLook.y-curMouseY*.03,curCamLook.z);
    }

    // Update Portal Arch Vortex + Gently Swaying Flanking Lanterns
    state.portalPulse = Math.max(0, state.portalPulse - dt * 1.9);
    portalHero.portalMat.uniforms.uTime.value = nowS;
    portalHero.portalMat.uniforms.uPulse.value = state.portalPulse;
    portalHero.portalFlashRing.visible = state.portalPulse > 0.02;
    if (state.portalPulse > 0.02) {
      const p = state.portalPulse;
      portalHero.ringMat.opacity = Math.min(0.85, p * 0.88);
      const sc = 1.0 + (1.4 - Math.min(1.4, p)) * 1.2;
      portalHero.portalFlashRing.scale.set(sc * 0.85, sc * 1.15, 1);
    } else {
      portalHero.ringMat.opacity = 0;
    }
    portalHero.lanterns[0].rotation.z = Math.sin(nowS * 1.15) * 0.035;
    portalHero.lanterns[1].rotation.z = Math.sin(nowS * 1.15 + 1.4) * 0.035;
    beltMat.uniforms.uTime.value = nowS;

    // Drain matched conveyor drops cleanly
    while (dropQueue.length && nowMs >= dropQueue[0].atMs) {
      const item = dropQueue.shift();
      item.sprite?.remove();
      if (item.token !== state.activeMissionToken) continue;
      if (activeBeltCandies.length < MAX_BELT_CANDIES) {
        const entry = createCandyObj(item.candyType, item.startU ?? (FUNNEL_BELT_U * 0.78), item.token);
        activeBeltCandies.push(entry);
        callbacks.onLand?.();
        spawnFxBurst(entry.pos.x, beltTopY + 0.14, entry.pos.z, 'star', 3, 0.20);
      }
    }

    // Update INSTANCED Conveyor Candies -> swoop smoothly into the Portal Arch vortex!
    const rideY = beltTopY + 0.115;
    let bCnt = 0, shCnt = 0;
    const pEye = portalHero.eyeWorld;
    for (let i = activeBeltCandies.length - 1; i >= 0; i--) {
      const c = activeBeltCandies[i];
      let px, py, pz, rotZ = 0, sx = 1, sy = 1, showSh = true;
      if (c.dropT < 1) {
        const landed=c.dropT===0;
        c.dropT = Math.min(1, c.dropT + dt * 5.2);
        if (!landed) c.u += c.speed * dt;
        const { pos } = sampleBelt(c.u / 0.78);
        const fallH = Math.pow(1 - c.dropT, 2) * 0.035 + Math.sin(c.dropT * Math.PI) * 0.048;
        const sq = Math.sin(c.dropT * Math.PI * 2) * 0.14 * (1 - c.dropT);
        px = pos.x; py = landed ? beltTopY+.15 : rideY + fallH; pz = pos.z;
        rotZ = Math.sin(c.dropT*Math.PI)*.17; sx = 1 + sq; sy = 1 - sq;
      } else {
        c.u += c.speed * dt;
        if (c.u <= 0.78) {
          const { pos } = sampleBelt(c.u / 0.78);
          px = pos.x; py = rideY + Math.sin(nowS * 4 + c.idx) * 0.008; pz = pos.z;
          rotZ = Math.sin(nowS * 2.2 + c.idx) * 0.09;
        } else if (c.u < 1.0) {
          const p = (c.u - 0.78) / 0.22;
          const e = p * p * (3 - 2 * p);
          const arcLift = Math.sin(p * Math.PI) * 0.38;
          px = beltEndPos.x + (pEye.x - beltEndPos.x) * e;
          py = rideY + (pEye.y - rideY) * e + arcLift;
          pz = beltEndPos.z + (pEye.z - beltEndPos.z) * e;
          rotZ = p * 5.2;
          const shrink = p > 0.68 ? Math.max(0.01, 1 - Math.pow((p - 0.68) / 0.32, 2)) : 1.0;
          sx = sy = shrink; showSh = false;
        } else {
          // Visual absorption burst at Portal Arch (authoritative mission progress already updated in MissionTracker!)
          state.portalPulse = Math.min(1.4, state.portalPulse + 0.55);
          spawnFxBurst(pEye.x, pEye.y, pEye.z + 0.05, 'cyan', 4, 0.38);
          if (c.token === state.activeMissionToken) callbacks.onPortalAbsorb?.(c.candyType);
          removeCandy(i);
          continue;
        }
      }
      c.pos.set(px, py, pz);
      if (bCnt < MAX_BELT_CANDIES) {
        _tmpObj.position.set(px, py, pz);
        _tmpObj.lookAt(camera.position);
        _tmpObj.rotateZ(rotZ);
        _tmpObj.scale.set(sx, sy, 1);
        _tmpObj.updateMatrix();
        beltBatch.inst.setMatrixAt(bCnt, _tmpObj.matrix);
        beltBatch.typesArr[bCnt] = c.candyType;
        bCnt++;
      }
      if (showSh && shCnt < MAX_BELT_CANDIES) {
        _tmpObj.position.set(px, beltTopY + 0.012, pz);
        _tmpObj.rotation.set(0, 0, 0);
        _tmpObj.scale.set(0.19, 1, 0.19);
        _tmpObj.updateMatrix();
        beltShadowInst.setMatrixAt(shCnt, _tmpObj.matrix);
        shCnt++;
      }
    }
    beltBatch.inst.count = bCnt;
    beltBatch.inst.instanceMatrix.needsUpdate = true;
    beltBatch.typeAttr.needsUpdate = true;
    beltShadowInst.count = shCnt;
    beltShadowInst.instanceMatrix.needsUpdate = true;

    // Update Teleport Energy Arcs
    for (const bm of [bossBeam, fishBeam]) {
      bm.flash = Math.max(0, bm.flash - dt * 3.0);
      bm.mat.opacity = bm.flash * 0.85;
      bm.mesh.visible = bm.flash > 0.02;
    }

    // Update Hero 1 (Aquarium caustics + falling food pellets + autonomous fish steering!)
    aquariumHero.update(nowS, dt, spawnFxBurst);

    // Update Hero 3 (Boss Boiler analog gauge + spinning valve + articulated 3D Coffee Boss + stacked candies!)
    boilerHero.update(nowS, dt, spawnFxBurst);
    let chCnt = 0;
    for (const cc of chamberCandies) {
      if (!cc.settled) {
        cc.vy -= 5.2 * dt;
        cc.y += cc.vy * dt;
        cc.x += (cc.targetX - cc.x) * Math.min(1, dt * 4.5);
        cc.rot += cc.vrot * dt;
        if (!cc.bonked && cc.y < 0.88 && Math.abs(cc.x) < 0.34) {
          cc.bonked = true;
          boilerHero.state.flinch = Math.max(boilerHero.state.flinch, 0.85);
          cc.vy = Math.max(cc.vy, 0.38);
          cc.vrot *= -1.1;
        }
        if (cc.y <= cc.targetY) {
          cc.y = cc.targetY;
          if (Math.abs(cc.vy) > 0.65) { cc.vy = -cc.vy * 0.30; cc.vrot *= 0.45; }
          else { cc.vy = 0; cc.settled = true; }
        }
      }
      if (chCnt < MAX_CHAMBER_CANDIES) {
        _tmpObj.position.set(cc.x, cc.y, cc.z);
        _tmpObj.rotation.set(0, 0, cc.rot);
        _tmpObj.scale.setScalar(1.0);
        _tmpObj.updateMatrix();
        chamberBatch.inst.setMatrixAt(chCnt, _tmpObj.matrix);
        chamberBatch.typesArr[chCnt] = cc.candyType;
        chCnt++;
      }
    }
    chamberBatch.inst.count = chCnt;
    chamberBatch.inst.instanceMatrix.needsUpdate = true;
    chamberBatch.typeAttr.needsUpdate = true;

    // Independent, Look-Before-Move Articulated Cast Animation (ZERO collective synchronized swaying!)
    const kindToActor = { red_devil: 'red_devil', orange_cat: 'orange_cat', green_jelly: 'green_jelly', wizard_cat: 'wizard_cat', cafe: 'hamster' };
    const mini = isNarrow && state.boardOpen && curCssH < 1.4 * curCssW;
    const hoveredActor = kindToActor[state.hoveredKind] || null;
    const nearestCandy = (ax, az, maxD = 2.6) => {
      let best = null, bestD = maxD;
      for (const c of activeBeltCandies) {
        const dist = Math.hypot(c.pos.x - ax, c.pos.z - az);
        if (dist < bestD) { bestD = dist; best = c.pos; }
      }
      return best;
    };

    for (const [key, a] of Object.entries(actors)) {
      const isHov = hoveredActor === key;
      a.hoverScale += ((isHov ? 1.05 : 1.0) - a.hoverScale) * Math.min(1, dt * 10);
      a.actionClock += dt;
      if(key==='orange_cat'){
        a.wrap.position.set(a.baseX,a.baseY,a.baseZ);
        a.reactTimer=Math.max(0,a.reactTimer-dt);
        kitten.update(nowS,aquariumHero.chase,Math.min(1,a.reactTimer));
        continue;
      }

      // Subtle individual breathing (distinct cadence per character, zero synchronized group sway!)
      let breath = Math.sin(nowS * (1.55 + (a.phase % 0.7)) + a.phase) * 0.014;
      let leanX = 0, tiltZ = 0, wantYaw = a.baseRotY, shiftX = 0;

      if (key === 'green_jelly' && a.rig) {
        // Real 3D Pufs: Look-Before-Move! Eyes/Face glance toward passing candy FIRST, then body shifts & arm waves!
        const nc = nearestCandy(a.baseX, a.baseZ, 2.2);
        const wantFaceYaw = nc ? Math.max(-.19,Math.min(.19,(nc.x-a.baseX)*.20)) : Math.sin(nowS * 0.65) * 0.14;
        a.lookYaw += (wantFaceYaw - a.lookYaw) * Math.min(1, dt * 8.0); // Fast eye/face lead
        a.rig.bodyRig.rotation.y = a.lookYaw*.55 - .17;
        // Body follows slightly delayed with grounded weight shift
        wantYaw = a.baseRotY + a.lookYaw * 0.42;
        shiftX = a.lookYaw * 0.04;

        // Articulated Little Jelly Arms (independent wave on click/match or passing candy!)
        a.rig.uniforms.bounce.value=Math.sin(nowS*10)*(a.reactTimer>0?.054:nc?.025:.007);
        a.rig.uniforms.blink.value=.96*Math.pow(Math.max(0,Math.cos(nowS*1.72)),220);
        a.rig.bodyRig.rotation.z = -shiftX * 0.8 + (a.reactTimer > 0 ? Math.sin(nowS * 8.5) * 0.07 : 0);
      } else if (key === 'red_devil') {
        turning=Math.max(0,turning-dt);
        smile.update(nowS,a.reactTimer>0);
        // Devil glances calmly between Board, Boiler & Player; raises coffee mug to sip every ~9s!
        const nc = nearestCandy(a.baseX, a.baseZ, 2.5);
        const gaze = nc ? Math.atan2(nc.x - a.baseX, nc.z - a.baseZ) * 0.32 : a.targetLookYaw;
        a.lookYaw += (gaze - a.lookYaw) * Math.min(1, dt * 5.5);
        a.targetLookYaw *= Math.exp(-1.1 * dt);
        wantYaw = a.baseRotY + Math.max(-.24,Math.min(.24,a.lookYaw*.39));

        const sipCycle = (nowS + 2.4) % 9.2;
        if (sipCycle > 7.4 && sipCycle < 8.8 && a.reactTimer <= 0) {
          const s = Math.sin(((sipCycle - 7.4) / 1.4) * Math.PI);
          leanX = -s * 0.065;
          tiltZ = s * 0.055;
        }
        if (a.reactTimer > 0 && a.reactKind === 'cheer') {
          const env = Math.min(1, a.reactTimer * 2.2);
          leanX = -0.09 * env;
          tiltZ = Math.sin(nowS * 10.5) * 0.09 * env;
          breath += 0.04 * env;
        }
      } else if (key === 'wizard_cat') {
        // Rhythmic brushstroke leaning toward easel (completely independent cadence)
        const stroke = Math.sin(nowS * 2.35);
        tiltZ = stroke * 0.04;
        leanX = 0.025 + Math.sin(nowS * 1.1) * 0.02;
        if (a.actionClock > 3.6) {
          a.actionClock = 0;
          spawnFxBurst(a.baseX - 0.14, a.baseY + 0.56, a.baseZ + 0.14, 'spark', 2, 0.18);
        }
      } else if (key === 'hamster') {
        // Barista counter turn only when tending or serving strawberries
        wantYaw = a.baseRotY + (a.reactTimer > 0 ? Math.sin(nowS * 6.0) * 0.32 : Math.sin(nowS * 0.65) * 0.18);
      }

      if (a.reactTimer > 0) a.reactTimer = Math.max(0, a.reactTimer - dt);

      if(key==='red_devil' && turning>0){
        const reach=Math.sin(turning*Math.PI/.72);
        wantYaw=.12;
        tiltZ=-.10*reach+.055*Math.sin(turning*18);
        shiftX=.04*reach;
      }
      a.yaw += (wantYaw - a.yaw) * Math.min(1, dt * 4.2);
      // Leave both presenters beside the puzzle on a nearly square stage.
      const flank = mini && (key === 'green_jelly' || key === 'red_devil');
      const witch = state.boardOpen && key==='wizard_cat' && !mini;
      const tx = witch ? (isNarrow?4.47:4.56) : flank ? (key === 'green_jelly' ? 4.84 : 8.19) : key==='green_jelly' ? 5.46 : a.baseX;
      const tz = witch ? (isNarrow?3.5:2.95) : flank ? (key === "green_jelly" ? 6.19 : 3.1) : key==='green_jelly' ? 4.48 : a.baseZ;
      a.x += (tx + shiftX - a.x) * Math.min(1, dt * 7);
      a.z += (tz - a.z) * Math.min(1, dt * 7);
      a.wrap.position.set(a.x,a.baseY,a.z);
      a.wrap.rotation.set(leanX, a.yaw, tiltZ);

      const hs = a.hoverScale * (mini && key==='green_jelly' ? .74 : 1) * (witch ? (isNarrow?.84:1.05) : 1) * (key==='red_devil'&&!mini ? 1.06 : 1);
      if(key==='red_devil')boilerHero.tap.position.set(a.x+.347-shiftX,0,a.z+.074);
      if (key==='red_devil' && !turning && a.reactKind==='cheer' && a.reactTimer>0)
        a.wrap.position.y+=Math.max(0,Math.sin(a.reactTimer*8))*.12;
      if(key==='green_jelly') {
        a.wrap.position.y+=a.reactTimer>0 ? Math.max(0,Math.sin(a.reactTimer*11))*.06 : 0;
      }
      a.wrap.scale.set((1 - breath * 0.45) * hs, (1 + breath) * hs, (1 - breath * 0.45) * hs);
      if (a.sh) {
        a.sh.visible=true;
        a.sh.position.set(a.x, .026, a.z+.04);
        a.sh.scale.set(1.05 * hs, 1, .84 * hs);
      }
    }

    // Update Zero-Alloc Pooled VFX Sprites (including expanding Valve Steam puffs!)
    for (let i = 0; i < FX_POOL_MAX; i++) {
      const fx = fxPool[i];
      if (!fx.active) continue;
      fx.life += dt;
      if (fx.life >= fx.max) {
        fx.active = false;
        fx.sp.visible = false;
        continue;
      }
      const u = fx.life / fx.max;
      fx.sp.position.x += fx.vx * dt;
      fx.sp.position.y += fx.vy * dt;
      fx.sp.position.z += fx.vz * dt;
      if (fx.isSteam) {
        fx.vy *= Math.exp(-1.5 * dt);
        const s = fx.baseSz * (1.0 + u * 1.45);
        fx.sp.scale.set(s, s, 1);
      } else {
        fx.vy -= 0.45 * dt;
        const s = fx.baseSz * (1.0 - u * 0.65);
        fx.sp.scale.set(s, s, 1);
      }
    }

    pollGpuQueries();
    let q = null;
    if (gpuTimerExt && pendingQueries.length < 4) {
      q = gl.createQuery();
      gl.beginQuery(gpuTimerExt.TIME_ELAPSED_EXT, q);
    }
    renderer.info.reset();
    renderer.render(scene, camera);
    if (state.boardLayer) state.boardLayer.render();
    if (q) {
      gl.endQuery(gpuTimerExt.TIME_ELAPSED_EXT);
      pendingQueries.push(q);
    }

    const cpuMs = performance.now() - t0;
    cpuSamples.push(cpuMs);
    if (cpuSamples.length > 120) cpuSamples.shift();
    return cpuMs;
  }

  function getTelemetry() {
    pollGpuQueries();
    const mean = (a) => (a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : 0);
    const mem = performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1) : null;
    return {
      renderer: 'candy-diorama-three',
      loadMs: state.loadMs,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      activeBeltCandies: activeBeltCandies.length,
      beltHead: activeBeltCandies.length ? _screenCandy(activeBeltCandies[activeBeltCandies.length-1]) : null,
      cpuMeanMs: mean(cpuSamples),
      cpuP95Ms: percentile(cpuSamples, 95),
      cpuP99Ms: percentile(cpuSamples, 99),
      intervalMeanMs: mean(intervalSamples),
      intervalP95Ms: percentile(intervalSamples, 95),
      gpuTimerSupported: !!gpuTimerExt,
      gpuMeanMs: gpuSamples.length ? mean(gpuSamples) : null,
      jsHeapMB: mem,
      canvasSize: [canvas.width, canvas.height]
    };
  }

  function dispose() {
    if (state.disposed) return;
    state.disposed = true;
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('webglcontextlost', onCtxLost);
    canvas.removeEventListener('webglcontextrestored', onCtxRestored);
    window.removeEventListener('candyMatch', onCandyMatchEvent);
    for (const q of pendingQueries) { try { gl.deleteQuery(q); } catch {} }
    pendingQueries.length = 0;
    for (const fx of fxPool) { scene.remove(fx.sp); }
    for (const m of Object.values(fxSharedMats)) m.dispose();
    for (const t of Object.values(fxTextures)) t.dispose();
    for (const t of Object.values(tex)) t?.dispose?.();
    candyAtlasTex.dispose();
    scene.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          m.map?.dispose?.();
          m.normalMap?.dispose?.();
          m.roughnessMap?.dispose?.();
          m.dispose?.();
        }
      }
    });
    shadowGeo.dispose(); shadowMat.dispose(); emeraldShadowMat.dispose();
    arch.dispose();
    boilerHero.dispose();
    kitten.root.children[0].dispose();
    smile?.dispose();
    lamps.dispose(); halos.dispose();
    studioEnvRT.dispose();
    renderer.dispose();
    canvas.remove();
  }

  function setBoardOpen(on) { if(state.boardOpen!==!!on){ state.boardOpen=!!on; frameRoom(); } }
  function setKingCrown(on) { if (kingCrown) kingCrown.visible = on !== false; }

  const _projV = new THREE.Vector3();
  function _screenCandy(c) {
    return {type:c.candyType, ...projectWorld(c.pos.x,c.pos.y,c.pos.z)};
  }
  function projectWorld(wx, wy, wz) {
    _projV.set(wx, wy, wz).project(camera);
    if (_projV.z > 1) return null;
    return { x: (_projV.x * 0.5 + 0.5), y: (-_projV.y * 0.5 + 0.5) };
  }

  function getActorScreenPos(key) {
    const a = actors[key];
    if (!a) return null;
    return projectWorld(a.x, a.baseY + (a.labelHeight || 0.85), a.z);
  }

  function getBeltDropScreenPos(targetX=.22, targetY=.9, upwards=false) {
    // Re-project the real curve after a resize. The old fixed 12% point could
    // be off screen or behind the tray. On portrait layouts the outlet is above it.
    let best=Infinity, chosen=null;
    for(let i=0;i<60;i++){
      const u=i/90;
      const p=beltCurve.getPoint(u);
      const screen=projectWorld(p.x,beltTopY+.15,p.z);
      if(!screen || screen.x<.025 || screen.x>.975 || screen.y>.97 || screen.y<.03) continue;
      const dx=(screen.x-targetX)*camera.aspect, dy=screen.y-targetY;
      const cost=dx*dx*36+dy*dy+((upwards ? dy>0 : dy<0) ? 2 : 0);
      if(cost<best) { best=cost; chosen=screen; FUNNEL_BELT_U=u; }
    }
    if (!chosen) return {x:targetX,y:targetY};
    // Refine to subpixel horizontal alignment, independent of FOV.
    let lo=Math.max(0,FUNNEL_BELT_U-.016),hi=FUNNEL_BELT_U+.016;
    for(let i=0;i<10;i++){
      const u=(lo+hi)*.5,p=beltCurve.getPoint(u);
      const screen=projectWorld(p.x,beltTopY+.15,p.z);
      if(!screen) break;
      if(screen.x<targetX) lo=u; else hi=u;
      if(Math.abs(screen.x-targetX)<Math.abs(chosen.x-targetX) && screen.y<.98 &&
          (upwards ? screen.y<=targetY : screen.y>=targetY)){
        chosen=screen;
        FUNNEL_BELT_U=u;
      }
    }
    const p=beltCurve.getPoint(FUNNEL_BELT_U);
    const edge=projectWorld(p.x+.105,beltTopY+.15,p.z);
    chosen.size=2*Math.abs(edge.x-chosen.x);
    return chosen;
  }

  function getTargetScreenCoords() {
    const vp = new THREE.Vector3();
    boilerHero.valvePivot.getWorldPosition(vp);
    return {
      aquarium: projectWorld(4.52, 0.96, 1.85),
      portal:   projectWorld(6.18, 0.92, 1.62),
      boss:     projectWorld(7.68, 0.85, 2.02),
      valve:    projectWorld(vp.x, vp.y, vp.z),
      pufs:     projectWorld(actors.green_jelly.x,.34,actors.green_jelly.z),
      devil:    projectWorld(actors.red_devil?.x??6.58,.45,actors.red_devil?.z??3.04),
      orange_cat: actors.orange_cat && projectWorld(actors.orange_cat.x, actors.orange_cat.wrap.position.y+.27,actors.orange_cat.z),
      wizard_cat: projectWorld(actors.wizard_cat?.x??2.74,.44,actors.wizard_cat?.z??2.28)
    };
  }

  function getBossState() {
    return {
      wave: boilerHero.state.wave,
      hits: boilerHero.state.hits,
      goal: boilerHero.state.goal,
      pressure: Math.round(boilerHero.state.pressure),
      pileCount: chamberCandies.length,
      aquariumFed: aquariumHero.state.fed,
      aquariumGoal: aquariumHero.state.goal,
      goldenKoiUnlocked: aquariumHero.state.goldenKoiUnlocked
    };
  }

  return {
    THREE, scene, camera, renderer, canvas, state, pufsMesh:actors.green_jelly.rig.bodyRig,
    resize, setNightMode, setBoardOpen, setKingCrown, setDawn,
    setRealm(world){
      arch.setRealm(world);
      boilerHero.setRealm(world);
      if(world)spawnFxBurst(boilerHero.BASE_POS.x,1.35,boilerHero.BASE_POS.z+.6,'star',9,.85);
    },
    setOrder, setLevelMission, syncMissionVisuals, dropAquariumFood, nudgeValve, setGoldenKoiUnlocked,
    getBossState, getTargetScreenCoords,
    renderFrame, dropMatchedCandies, clearPendingDrops, triggerReaction, getActorScreenPos, getBeltDropScreenPos, getTelemetry, dispose
  };
}
