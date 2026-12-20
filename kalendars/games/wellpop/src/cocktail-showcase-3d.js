// WELL WELL WELL! POP — Live 3D Swirled Smoothie Cocktail Finale Showcase!
// Renders a custom 3D tall clear cocktail glass filled with a marbled multi-color smoothie swirled
// from the EXACT fruits you crushed during the level, complete with a red-and-white striped bent straw
// and your top 2 crushed fruits garnished right on the rim!

import * as THREE from 'three';

function makeStripedStrawTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff9f5';
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#e04238';
  for (let y = 0; y < 256; y += 36) {
    g.fillRect(0, y, 64, 18);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 3);
  return t;
}

export class CocktailShowcase3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.active = false;
    this.rafId = 0;
    this.elapsed = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(280, 260, false);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 280 / 260, 0.1, 30);
    this.camera.position.set(0, 0.55, 4.35);
    this.camera.lookAt(0, 0.12, 0);

    this.scene.add(new THREE.HemisphereLight(0xfff8f0, 0x5c2040, 1.35));
    const key = new THREE.DirectionalLight(0xffffff, 1.45);
    key.position.set(-2.5, 4.5, 4.5);
    this.scene.add(key);

    this.root = new THREE.Group();
    this.root.position.y = -0.18;
    this.scene.add(this.root);

    // 1. Marbled Multi-Color Smoothie Body (tapered cylinder matching tall cocktail glass!)
    this.smoothieUniforms = {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color('#ff6e54') },
      uColorB: { value: new THREE.Color('#ffd042') },
      uColorC: { value: new THREE.Color('#9cd85c') },
    };
    const bodyGeo = new THREE.CylinderGeometry(0.65, 0.47, 1.56, 48, 24, true);
    const bodyMat = new THREE.ShaderMaterial({
      uniforms: this.smoothieUniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          float ang = vUv.x * 6.283185;
          float y = vUv.y;
          // Diagonal marbled creamy smoothie waves (just like the reference cocktail!)
          float w1 = sin(ang * 2.0 + y * 5.2 + sin(y * 3.5) * 0.8);
          float w2 = cos(ang * 1.0 - y * 4.4 + 1.2);
          vec3 col = mix(uColorA, uColorB, smoothstep(-0.35, 0.55, w1));
          col = mix(col, uColorC, smoothstep(0.25, 0.88, w2) * 0.72);
          // Creamy velvety pastel blend
          col = mix(col, vec3(1.0, 0.95, 0.90), 0.22);

          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float ndl = 0.68 + 0.32 * max(0.0, dot(N, normalize(vec3(-0.5, 0.7, 1.0))));
          col *= ndl;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = 0.04;
    this.root.add(bodyMesh);

    // 2. Hypnotic Spiral Swirl Top Cap of the Smoothie!
    const topGeo = new THREE.CircleGeometry(0.65, 48);
    const topMat = new THREE.ShaderMaterial({
      uniforms: this.smoothieUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float a = atan(p.y, p.x);
          // Classic creamy spiral swirl right on top of the cocktail!
          float spiral = sin(a * 2.0 + r * 11.5 - uTime * 0.9);
          vec3 cream = mix(uColorB, vec3(1.0, 0.97, 0.92), 0.52);
          vec3 berry = mix(uColorA, vec3(1.0, 0.90, 0.88), 0.22);
          vec3 col = mix(berry, cream, smoothstep(-0.25, 0.35, spiral));
          col = mix(col, mix(uColorC, vec3(1.0), 0.35), smoothstep(0.65, 1.0, r) * 0.25);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const topCap = new THREE.Mesh(topGeo, topMat);
    topCap.rotation.x = -Math.PI / 2;
    topCap.position.y = 0.82;
    this.root.add(topCap);

    // 3. Tall Tapered Crystal Cocktail Glass with Vertical Studio Reflection Streaks!
    const glassPts = [
      new THREE.Vector2(0.01, -0.82),
      new THREE.Vector2(0.49, -0.82),
      new THREE.Vector2(0.51, -0.74),
      new THREE.Vector2(0.71,  1.02),
      new THREE.Vector2(0.69,  1.03),
    ];
    const glassGeo = new THREE.LatheGeometry(glassPts, 56);
    const glassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vY;
        void main() {
          vY = position.y;
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vY;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float fres = pow(1.0 - abs(dot(N, V)), 2.3);
          float streak1 = pow(max(0.0, dot(reflect(-normalize(vec3(-0.72, 0.20, 0.90)), N), V)), 28.0);
          float streak2 = pow(max(0.0, dot(reflect(-normalize(vec3(0.55, 0.15, 0.92)), N), V)), 42.0) * 0.65;
          float rim = smoothstep(0.97, 1.03, vY) * 0.65;
          float baseThick = smoothstep(-0.68, -0.82, vY) * 0.45;
          vec3 col = mix(vec3(0.90, 0.97, 1.0), vec3(1.0), 0.55 + streak1);
          float alpha = clamp(0.08 + fres * 0.46 + (streak1 + streak2) * 0.62 + rim * 0.55 + baseThick * 0.38, 0.0, 0.86);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.renderOrder = 10;
    this.root.add(glassMesh);

    // 4. Red-and-White Striped Bent Drinking Straw!
    const strawCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 0.15, 0.05),
      new THREE.Vector3(0.18, 0.85, 0.05),
      new THREE.Vector3(0.28, 1.38, 0.04),
      new THREE.Vector3(0.42, 1.54, 0.02),
      new THREE.Vector3(0.76, 1.72, 0.00),
    ]);
    const strawMesh = new THREE.Mesh(
      new THREE.TubeGeometry(strawCurve, 32, 0.058, 16, false),
      new THREE.MeshStandardMaterial({ map: makeStripedStrawTexture(), roughness: 0.35, metalness: 0.05 })
    );
    strawMesh.renderOrder = 8;
    this.root.add(strawMesh);

    // 5. Garnish Sprites Group (populated dynamically with the player's top 2 crushed fruits!)
    this.garnishGroup = new THREE.Group();
    this.root.add(this.garnishGroup);
    this.texLoader = new THREE.TextureLoader();
  }

  // Configure cocktail colors & rim garnishes from the player's exact crushed fruits!
  showCocktail(topFruits) {
    // topFruits: [{ id, name, hex, icon, count }, ...] sorted descending by count!
    const c0 = topFruits[0]?.hex || '#ff5e52';
    const c1 = topFruits[1]?.hex || '#ffd038';
    const c2 = topFruits[2]?.hex || '#7be058';
    this.smoothieUniforms.uColorA.value.set(c0);
    this.smoothieUniforms.uColorB.value.set(c1);
    this.smoothieUniforms.uColorC.value.set(c2);

    // Clear old garnishes
    while (this.garnishGroup.children.length) {
      const ch = this.garnishGroup.children[0];
      this.garnishGroup.remove(ch);
      if (ch.material?.map) ch.material.map.dispose();
      ch.material?.dispose();
      ch.geometry?.dispose();
    }

    // Place top 2 fruits perched right on the cocktail rim (just like the carrot + banana garnish!)
    const placements = [
      { pos: [-0.14, 1.15, 0.08], size: 0.84, rot: -0.14 },
      { pos: [-0.46, 0.90, 0.36], size: 0.56, rot: 0.28 },
    ];
    for (let i = 0; i < Math.min(2, topFruits.length); i++) {
      const f = topFruits[i];
      const pl = placements[i];
      const tex = this.texLoader.load(f.icon);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(pl.size, pl.size),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05, side: THREE.DoubleSide })
      );
      sp.position.set(...pl.pos);
      sp.rotation.z = pl.rot;
      sp.renderOrder = 9;
      this.garnishGroup.add(sp);
    }

    this.start();
  }

  start() {
    if (this.active) return;
    this.active = true;
    let last = performance.now();
    const tick = (now) => {
      if (!this.active) return;
      this.rafId = requestAnimationFrame(tick);
      if (now - last < 32 || !this.canvas.getClientRects().length) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.elapsed += dt;
      this.smoothieUniforms.uTime.value = this.elapsed;
      // Gentle proud turntable sway showing off the swirled cocktail!
      this.root.rotation.y = Math.sin(this.elapsed * 0.9) * 0.55;
      this.root.position.y = -0.18 + Math.sin(this.elapsed * 2.0) * 0.035;
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.active = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;
  }
}
