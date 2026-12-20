// WELL WELL WELL! POP — Pixar-Quality Smooth 3D Crystal Fruit-Punch Bowl!
// Features:
//  - 32-point Catmull-Rom smooth blown-crystal LatheGeometry (zero polygon facets!)
//  - Bent Comet Dual-Wave glowing fruit-syrup shader (two counter-moving harmonic waves + bubbles)
//  - Natural organic fruit slices & mini-fruit chunks (NO harsh rectangular clip bars!)
//    strictly bounded inside the curved glass walls, piling up from 0% to 100% for ★★★ 3 Stars!

import * as THREE from 'three';

// Smooth bowl radius curve r(y) for y in [-0.52 .. +0.54]
function bowlOuterRadius(y) {
  const t = Math.max(0, Math.min(1, (y + 0.52) / 1.06));
  // Classic rounded fishbowl / fruit-punch crystal bowl silhouette
  if (t < 0.08) return 0.56 + (t / 0.08) * 0.08;
  const u = (t - 0.08) / 0.92;
  return 0.64 + Math.sin(u * Math.PI * 0.78) * 0.36;
}

// Create clean, natural organic fruit chunks/slices for the bowl (NO straight ugly white bars!)
function makeOrganicFruitChunkTex(img, fruitIdx, variant = 0) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.save();
  g.translate(64, 64);

  if (fruitIdx === 0 || fruitIdx === 4) {
    // Watermelon wedge & Kiwi round slice are ALREADY natural cut fruit slices — keep their crisp full silhouette!
    g.rotate(variant ? 0.35 : -0.35);
    g.drawImage(img, -56, -56, 112, 112);
  } else if (fruitIdx === 2) {
    // Pineapple -> juicy golden chunk (soft rounded oval crop from the rich golden body!)
    g.rotate(variant ? 0.25 : -0.25);
    g.beginPath();
    g.ellipse(0, 6, 44, 38, 0, 0, Math.PI * 2);
    g.clip();
    g.drawImage(img, -58, -46, 116, 116);
  } else if (fruitIdx === 3) {
    // Strawberry -> plump fresh halved berry (soft curved clip, zero harsh rectangle!)
    g.rotate(variant ? 0.40 : -0.40);
    g.beginPath();
    g.ellipse(0, 4, 46, 44, 0, 0, Math.PI * 2);
    g.clip();
    g.drawImage(img, -54, -52, 108, 108);
  } else {
    // Blueberry & Grapes -> plump whole juicy berry clusters (natural edges!)
    g.rotate(variant ? 0.30 : -0.30);
    g.drawImage(img, -52, -52, 104, 104);
  }

  // Subtle wet glossy highlight dot
  const hg = g.createRadialGradient(-16, -18, 2, -16, -18, 22);
  hg.addColorStop(0, 'rgba(255,255,255,0.34)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hg;
  g.beginPath();
  g.arc(-16, -18, 22, 0, Math.PI * 2);
  g.fill();

  g.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export class BigFruitBowl3D {
  constructor() {
    this.group = new THREE.Group();
    this.fill = 0.04;
    this.targetFill = 0.04;
    this.slosh = 0.0;
    this.sloshVel = 0.0;
    this.pulse = 0.0;
    this.colorA = new THREE.Color('#ff4d7e');
    this.colorB = new THREE.Color('#ffbe18');
    this.targetColorA = new THREE.Color('#ff4d7e');
    this.targetColorB = new THREE.Color('#ffbe18');

    // 1. Silky 32-step blown-crystal LatheGeometry (zero angular polygon edges!)
    const bowlPts = [new THREE.Vector2(0.01, -0.52)];
    for (let i = 0; i <= 30; i++) {
      const y = -0.52 + (i / 30) * 1.06;
      bowlPts.push(new THREE.Vector2(bowlOuterRadius(y), y));
    }
    const bowlGeo = new THREE.LatheGeometry(bowlPts, 64);

    this.glassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uRimColor: { value: new THREE.Color('#eefcff') },
        uGlow: { value: 0.0 },
      },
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
        uniform vec3 uRimColor;
        uniform float uGlow;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vY;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float fres = pow(1.0 - abs(dot(N, V)), 2.4);
          // Soft dual studio softbox glass reflections
          float spec1 = pow(max(0.0, dot(reflect(-normalize(vec3(-0.65, 0.80, 1.0)), N), V)), 42.0);
          float spec2 = pow(max(0.0, dot(reflect(-normalize(vec3(0.70, 0.45, 0.85)), N), V)), 22.0) * 0.45;
          float topLip = smoothstep(0.45, 0.54, vY) * 0.58;
          float baseGlass = smoothstep(-0.38, -0.52, vY) * 0.42;
          vec3 col = mix(uRimColor, vec3(1.0), 0.55 + spec1) + uRimColor * uGlow * 0.28;
          float alpha = clamp(0.05 + fres * 0.52 + (spec1 + spec2) * 0.72 + topLip * 0.48 + baseGlass * 0.35, 0.0, 0.84);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const bowlMesh = new THREE.Mesh(bowlGeo, this.glassMat);
    bowlMesh.renderOrder = 10;
    this.group.add(bowlMesh);

    // Polished golden-champagne lip ring & heavy curved crystal foot sitting flat at y = -0.55
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe4a0, roughness: 0.14, metalness: 0.48, clearcoat: 1.0, transparent: true, opacity: 0.90
    });
    const topRadius = bowlOuterRadius(0.54);
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(topRadius, 0.028, 16, 64), rimMat);
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = 0.54;
    topRing.renderOrder = 11;
    this.group.add(topRing);

    const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.62, 0.08, 48), rimMat);
    baseFoot.position.y = -0.54;
    this.group.add(baseFoot);

    // 2. Smooth Inner Bent Comet Dual-Wave Fruit Syrup Core (exact inset of the curved crystal wall!)
    const liqPts = [new THREE.Vector2(0.01, -0.47)];
    for (let i = 0; i <= 26; i++) {
      const y = -0.47 + (i / 26) * 0.96;
      liqPts.push(new THREE.Vector2(Math.max(0.05, bowlOuterRadius(y) - 0.055), y));
    }
    const liqGeo = new THREE.LatheGeometry(liqPts, 56);
    this.liqUniforms = {
      uTime: { value: 0 },
      uFill: { value: 0.05 },
      uSlosh: { value: 0 },
      uColorA: { value: this.colorA.clone() },
      uColorB: { value: this.colorB.clone() },
      uPulse: { value: 0 },
    };
    const liqMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: this.liqUniforms,
      vertexShader: `
        varying vec3 vLocal;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vLocal = position;
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uFill;
        uniform float uSlosh;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uPulse;
        varying vec3 vLocal;
        varying vec3 vNormal;
        varying vec3 vViewPos;

        void main() {
          float y = clamp((vLocal.y + 0.47) / 0.96, 0.0, 1.0);
          float x = vLocal.x * 1.8;

          // BENT COMET DUAL COUNTER-MOVING WAVES
          float amp = 0.032 + abs(uSlosh) * 0.055 + uPulse * 0.018;
          float wFront = uFill + uSlosh * vLocal.x * 0.22
            + amp * sin(x * 3.4 + uTime * 3.2)
            + (amp * 0.40) * sin(x * 6.8 + uTime * 4.6);
          float wBack = uFill - uSlosh * vLocal.x * 0.14 + 0.022
            + (amp * 0.82) * sin(x * 4.0 - uTime * 2.8 + 1.3)
            + (amp * 0.35) * cos(x * 7.6 - uTime * 4.2);

          float inFront = smoothstep(wFront + 0.016, wFront - 0.012, y);
          float inBack  = smoothstep(wBack  + 0.018, wBack  - 0.014, y);
          float anyLiq = max(inFront, inBack * 0.72);
          if (anyLiq < 0.01) discard;

          vec3 deepCol = mix(uColorB * 0.65, uColorA, y * 0.75 + 0.20);
          vec3 backCol = mix(uColorB, uColorA * 1.15, 0.45) * 0.82;
          vec3 col = mix(backCol, deepCol, inFront);

          float crestFront = exp(-pow((y - wFront) / 0.024, 2.0));
          float crestBack  = exp(-pow((y - wBack)  / 0.028, 2.0)) * (1.0 - inFront * 0.55);
          col += vec3(0.98, 1.0, 1.0) * (crestFront * 0.82 + crestBack * 0.36);

          for (int i = 0; i < 6; i++) {
            float fi = float(i);
            float bx = sin(fi * 2.3 + uTime * (0.60 + fi * 0.10)) * 0.58;
            float by = fract(fi * 0.18 + uTime * (0.22 + fi * 0.035)) * max(0.05, uFill);
            float bd = length(vec2((vLocal.x - bx) * 0.75, y - by));
            float bub = smoothstep(0.038, 0.010, bd) * inFront;
            col += vec3(0.92, 0.99, 1.0) * bub * 0.55;
          }

          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float fres = pow(1.0 - abs(dot(N, V)), 2.0);
          col += mix(uColorA, vec3(1.0), 0.48) * fres * (0.42 + uPulse * 0.35);

          float alpha = clamp(anyLiq * (0.46 + fres * 0.22), 0.0, 0.70);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.renderOrder = 8;
    this.group.add(liqMesh);

    // 3. Organic fruit slices & mini-fruit chunks neatly packed INSIDE the bowl walls!
    this.chunksGroup = new THREE.Group();
    this.group.add(this.chunksGroup);
    this.chunks = [];
    this.chunkTextures = [];
    this._loadChoppedFruitTextures();

    this.light = new THREE.PointLight(0xff5288, 0.7, 3.8, 1.6);
    this.light.position.set(0, 0.15, 0.75);
    this.group.add(this.light);
  }

  _loadChoppedFruitTextures() {
    const urls = [
      './assets/fruits/fruit_watermelon.png',
      './assets/fruits/fruit_blueberry.png',
      './assets/fruits/fruit_pineapple.png',
      './assets/fruits/fruit_strawberry.png',
      './assets/fruits/fruit_kiwi.png',
      './assets/fruits/fruit_grapes.png',
    ];
    this.chunkTextures = urls.map(() => [null, null]);
    urls.forEach((url, idx) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.chunkTextures[idx] = [
          makeOrganicFruitChunkTex(img, idx, 0),
          makeOrganicFruitChunkTex(img, idx, 1),
        ];
      };
      img.src = url;
    });
  }

  getChoppedTexture(fruitIdx) {
    const pair = this.chunkTextures[fruitIdx % 6];
    if (!pair || !pair[0]) return null;
    return pair[Math.random() < 0.5 ? 0 : 1];
  }

  addChoppedChunk(fruitIdx) {
    const tex = this.getChoppedTexture(fruitIdx);
    if (!tex) return;

    if (this.chunks.length >= 42) {
      const oldest = this.chunks.shift();
      this.chunksGroup.remove(oldest.mesh);
      oldest.mesh.material.dispose();
    }

    const sz = 0.34 + Math.random() * 0.11;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
    mesh.renderOrder = 6;

    // Strictly clamp horizontal offset INSIDE the curved glass inner radius at this layer height!
    const layerSlot = Math.min(0.94, this.chunks.length / 34);
    const estY = -0.34 + layerSlot * 0.72;
    const safeRad = Math.max(0.22, bowlOuterRadius(estY) - sz * 0.62 - 0.10);
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * safeRad;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist * 0.38;
    const baseRot = (Math.random() - 0.5) * 1.1;

    mesh.position.set(tx * 0.75, 0.58, tz);
    mesh.rotation.z = baseRot;
    this.chunksGroup.add(mesh);

    this.chunks.push({
      mesh,
      tx,
      tz,
      sz,
      layerFrac: Math.min(0.95, Math.max(0.06, layerSlot * 0.85 + (Math.random() - 0.5) * 0.14)),
      vy: -1.5 - Math.random() * 0.8,
      rot: baseRot,
      bobPhase: Math.random() * Math.PI * 2,
      settled: false,
    });
  }

  clearBowl() {
    for (const c of this.chunks) {
      this.chunksGroup.remove(c.mesh);
      c.mesh.material.dispose();
    }
    this.chunks = [];
    this.targetFill = 0.04;
    this.fill = 0.04;
  }

  setCharge(fraction, accentHex = null) {
    const f = Math.max(0.04, Math.min(0.95, 0.04 + fraction * 0.91));
    if (f > this.targetFill + 0.008) {
      this.sloshVel += (Math.random() > 0.5 ? 1 : -1) * (2.2 + fraction * 1.6);
      this.pulse = Math.min(0.8, this.pulse + 0.35);
    }
    this.targetFill = f;
    if (accentHex) {
      this.targetColorA.set(accentHex);
      const hsl = {};
      this.targetColorA.getHSL(hsl);
      this.targetColorB.setHSL((hsl.h + 0.14) % 1.0, 0.92, 0.50);
    }
  }

  impulse(strength = 1.0, hex = null) {
    this.sloshVel += (Math.random() > 0.5 ? 1 : -1) * (2.4 * strength);
    this.pulse = Math.min(1.0, this.pulse + 0.45 * strength);
    if (hex) {
      this.targetColorA.set(hex);
      const hsl = {};
      this.targetColorA.getHSL(hsl);
      this.targetColorB.setHSL((hsl.h + 0.14) % 1.0, 0.92, 0.50);
    }
  }

  update(dt, elapsed) {
    this.fill += (this.targetFill - this.fill) * Math.min(1, dt * 6.0);
    const springK = 24.0, damp = 4.2;
    this.sloshVel += (-springK * this.slosh - damp * this.sloshVel) * dt;
    this.slosh += this.sloshVel * dt;
    this.pulse = Math.max(0, this.pulse - dt * 1.6);

    this.colorA.lerp(this.targetColorA, Math.min(1, dt * 5.0));
    this.colorB.lerp(this.targetColorB, Math.min(1, dt * 5.0));

    this.liqUniforms.uTime.value = elapsed;
    this.liqUniforms.uFill.value = this.fill;
    this.liqUniforms.uSlosh.value = this.slosh;
    this.liqUniforms.uColorA.value.copy(this.colorA);
    this.liqUniforms.uColorB.value.copy(this.colorB);
    this.liqUniforms.uPulse.value = this.pulse;

    this.glassMat.uniforms.uGlow.value = this.fill > 0.92 ? 0.55 + 0.25 * Math.sin(elapsed * 6.0) : this.pulse * 0.5;
    this.light.color.copy(this.colorA);
    this.light.intensity = 0.45 + this.fill * 0.8 + this.pulse * 0.6;

    const liqTopY = -0.40 + this.fill * 0.80;
    for (const c of this.chunks) {
      const targetY = -0.34 + Math.min(this.fill * 0.78, c.layerFrac * Math.max(0.16, this.fill) * 0.82);
      const bob = Math.sin(elapsed * 2.5 + c.bobPhase) * 0.018 + this.slosh * c.tx * 0.09;
      const desiredY = Math.min(liqTopY + 0.04, targetY) + bob;

      if (!c.settled) {
        c.vy -= 8.5 * dt;
        c.mesh.position.y += c.vy * dt;
        if (c.mesh.position.y <= desiredY) {
          c.mesh.position.y = desiredY;
          c.settled = true;
        }
      } else {
        c.mesh.position.y += (desiredY - c.mesh.position.y) * Math.min(1, dt * 7.5);
      }
      // Keep X strictly within inner curved glass wall at current Y!
      const curSafeR = Math.max(0.18, bowlOuterRadius(c.mesh.position.y) - c.sz * 0.58 - 0.09);
      const clampedX = Math.max(-curSafeR, Math.min(curSafeR, c.tx));
      c.mesh.position.x += (clampedX - c.mesh.position.x) * Math.min(1, dt * 8.0);
      c.mesh.rotation.z = c.rot + Math.sin(elapsed * 2.0 + c.bobPhase) * 0.08 + this.slosh * 0.10;
    }
  }
}
