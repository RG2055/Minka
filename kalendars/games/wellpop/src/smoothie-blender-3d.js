// WELL WELL WELL! POP — Cute 3D Coral-Red Kitchen Smoothie Blender (inspired by fruit-slice!)
// Sits solidly on Barons Muris's wooden table beside his chair:
//  - Coral-red tapered base with glossy white power dial button
//  - Crystal-clear tapered glass pitcher with measurement ticks & curved handle
//  - Spinning steel 4-blade rotor inside the bottom
//  - Coral-red lid with white cap (tilts slightly open while catching fruits, snaps shut when blending!)
//  - Bent Comet dual-wave liquid + organic fruit chunks piling inside (all 12 fruits supported!)
//  - Turbo finale blend animation: lid closes, blades whirl, chunks swirl into a creamy marbled smoothie!

import * as THREE from 'three';
import { ALL_FRUITS } from './constants.js';

// Tapered blender pitcher inner radius r(y) for y in [-0.30 .. +0.76]
function pitcherRadius(y) {
  const t = Math.max(0, Math.min(1, (y + 0.30) / 1.06));
  return 0.44 + t * 0.16; // narrower base (0.44) widening cleanly toward rim (0.60)
}

function makeOrganicChunkTex(img, fruitId, variant = 0) {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  g.save();
  g.translate(64, 64);
  g.rotate(variant ? 0.35 : -0.35);

  if (fruitId === 'watermelon' || fruitId === 'kiwi') {
    g.drawImage(img, -56, -56, 112, 112);
  } else if (fruitId === 'pineapple' || fruitId === 'mango' || fruitId === 'apple' || fruitId === 'lemon') {
    g.beginPath();
    g.ellipse(0, 4, 46, 42, 0, 0, Math.PI * 2);
    g.clip();
    g.drawImage(img, -56, -50, 112, 112);
  } else {
    g.drawImage(img, -52, -52, 104, 104);
  }

  const hg = g.createRadialGradient(-16, -18, 2, -16, -18, 20);
  hg.addColorStop(0, 'rgba(255,255,255,0.34)');
  hg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hg;
  g.beginPath();
  g.arc(-16, -18, 20, 0, Math.PI * 2);
  g.fill();
  g.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export class SmoothieBlender3D {
  constructor() {
    this.group = new THREE.Group();
    this.bodyGroup = new THREE.Group(); // vibrates subtly during turbo blending!
    this.group.add(this.bodyGroup);

    this.fill = 0.04;
    this.targetFill = 0.04;
    this.slosh = 0.0;
    this.sloshVel = 0.0;
    this.pulse = 0.0;
    this.blending = false;
    this.blendProgress = 0.0; // 0 -> 1 creamy vortex blend!
    this.bladeSpeed = 0.8;

    this.colorA = new THREE.Color('#ff5d6c');
    this.colorB = new THREE.Color('#ffbe33');
    this.colorC = new THREE.Color('#74d962');
    this.targetColorA = new THREE.Color('#ff5d6c');
    this.targetColorB = new THREE.Color('#ffbe33');
    this.targetColorC = new THREE.Color('#74d962');

    // Sleek 2026 Designer Studio Blender Materials (Obsidian Satin + Brushed Champagne Brass + Chrome + Crystal Glass!)
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x202432, roughness: 0.28, metalness: 0.35, clearcoat: 0.85, clearcoatRoughness: 0.16, envMapIntensity: 1.25
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4ad62, roughness: 0.24, metalness: 0.86, clearcoat: 0.65, envMapIntensity: 1.35
    });
    const chromeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6edf7, roughness: 0.14, metalness: 0.94, clearcoat: 0.8, envMapIntensity: 1.4
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x141720, roughness: 0.72, metalness: 0.08
    });
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });

    // 1. Sculpted Rounded-Shoulder 2026 Designer Motor Base (rests solidly at y = -0.86)
    const basePts = [
      new THREE.Vector2(0.01, -0.86),
      new THREE.Vector2(0.58, -0.86),
      new THREE.Vector2(0.62, -0.82),
      new THREE.Vector2(0.62, -0.52),
      new THREE.Vector2(0.57, -0.42),
      new THREE.Vector2(0.49, -0.37),
      new THREE.Vector2(0.46, -0.35),
    ];
    const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(basePts, 56), bodyMat);
    this.bodyGroup.add(baseMesh);

    // Subtle matte-rubber foot pad + brushed champagne-gold accent band around lower waist
    const footRing = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.61, 0.04, 48), rubberMat);
    footRing.position.y = -0.84;
    this.bodyGroup.add(footRing);

    const waistBand = new THREE.Mesh(new THREE.TorusGeometry(0.615, 0.018, 12, 56), brassMat);
    waistBand.rotation.x = Math.PI / 2;
    waistBand.position.y = -0.78;
    this.bodyGroup.add(waistBand);

    // Brushed-Chrome & Glowing Amber LED Halo Rotary Speed Dial (clean 2026 industrial design!)
    const dialBezel = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.014, 12, 32), ledMat);
    dialBezel.position.set(0, -0.60, 0.612);
    this.bodyGroup.add(dialBezel);

    const dialKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.11, 0.065, 32), chromeMat);
    dialKnob.rotation.x = Math.PI / 2;
    dialKnob.position.set(0, -0.60, 0.625);
    this.bodyGroup.add(dialKnob);

    const dialCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.072, 28), bodyMat);
    dialCenter.rotation.x = Math.PI / 2;
    dialCenter.position.set(0, -0.60, 0.628);
    this.bodyGroup.add(dialCenter);

    // Brushed Champagne-Brass Collar Cushion under the crystal glass carafe
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.52, 0.11, 48), brassMat);
    collar.position.y = -0.35;
    this.bodyGroup.add(collar);

    // 2. Spinning 4-Blade Chrome Rotor inside bottom of carafe
    this.bladesGroup = new THREE.Group();
    this.bladesGroup.position.set(0, -0.26, 0);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.09, 16), chromeMat);
    this.bladesGroup.add(hub);
    const bladeGeo = new THREE.BoxGeometry(0.32, 0.018, 0.055);
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(bladeGeo, chromeMat);
      const ang = (i / 4) * Math.PI * 2;
      b.position.set(Math.cos(ang) * 0.14, i % 2 === 0 ? 0.02 : -0.01, Math.sin(ang) * 0.14);
      b.rotation.y = -ang;
      b.rotation.z = i % 2 === 0 ? 0.28 : -0.14;
      this.bladesGroup.add(b);
    }
    this.bodyGroup.add(this.bladesGroup);

    // 3. Crystal-Clear Sculpted Glass Carafe (clean studio glass, chrome rim, sleek ergonomic handle!)
    const pitcherPts = [];
    for (let i = 0; i <= 20; i++) {
      const y = -0.30 + (i / 20) * 1.06;
      pitcherPts.push(new THREE.Vector2(pitcherRadius(y), y));
    }
    const pitcherGeo = new THREE.LatheGeometry(pitcherPts, 56);
    this.glassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uRimColor: { value: new THREE.Color('#dceeff') },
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
          float fres = pow(1.0 - abs(dot(N, V)), 2.5);
          float spec1 = pow(max(0.0, dot(reflect(-normalize(vec3(-0.65, 0.70, 1.0)), N), V)), 48.0);
          float spec2 = pow(max(0.0, dot(reflect(-normalize(vec3(0.65, 0.30, 0.90)), N), V)), 24.0) * 0.45;
          float topLip = smoothstep(0.68, 0.76, vY) * 0.50;
          vec3 col = mix(uRimColor, vec3(1.0), 0.55 + spec1) + uRimColor * uGlow * 0.25;
          float alpha = clamp(0.06 + fres * 0.44 + (spec1 + spec2) * 0.74 + topLip * 0.45, 0.0, 0.80);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const pitcherMesh = new THREE.Mesh(pitcherGeo, this.glassMat);
    pitcherMesh.renderOrder = 10;
    this.bodyGroup.add(pitcherMesh);

    // Subtle glass rim chrome ring
    const glassRim = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.015, 10, 48), chromeMat);
    glassRim.rotation.x = Math.PI / 2;
    glassRim.position.y = 0.755;
    this.bodyGroup.add(glassRim);

    // Sleek sculpted dark-obsidian handle with brushed-brass mounts on the right side
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.57, 0.60, 0),
      new THREE.Vector3(0.84, 0.52, 0),
      new THREE.Vector3(0.82, 0.10, 0),
      new THREE.Vector3(0.50, -0.08, 0),
    ]);
    const handleMesh = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 28, 0.044, 14, false), bodyMat);
    handleMesh.renderOrder = 9;
    this.bodyGroup.add(handleMesh);
    for (const hy of [0.59, -0.07]) {
      const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 16), brassMat);
      mount.rotation.z = Math.PI / 2;
      mount.position.set(hy > 0 ? 0.59 : 0.52, hy, 0);
      this.bodyGroup.add(mount);
    }

    // 4. Cleanly Seated Sculpted Designer Lid (RESTS FLUSH & CLOSED — only pops gently when catching fruits!)
    this.lidPivot = new THREE.Group();
    this.lidPivot.position.set(-0.58, 0.76, 0);
    this.bodyGroup.add(this.lidPivot);

    const lidGasket = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.58, 0.04, 48), rubberMat);
    lidGasket.position.set(0.58, 0.01, 0);
    this.lidPivot.add(lidGasket);

    const lidDome = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.63, 0.08, 48), bodyMat);
    lidDome.position.set(0.58, 0.06, 0);
    this.lidPivot.add(lidDome);

    const lidTrim = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.014, 10, 48), brassMat);
    lidTrim.rotation.x = Math.PI / 2;
    lidTrim.position.set(0.58, 0.05, 0);
    this.lidPivot.add(lidTrim);

    const lidCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.085, 32), chromeMat);
    lidCap.position.set(0.58, 0.13, 0);
    this.lidPivot.add(lidCap);

    // Cleanly closed at rest — pops open briefly only when fruits splash in!
    this.lidOpenAngle = 0.0;
    this.lidTargetAngle = 0.0;
    this.lidPopTimer = 0.0;
    this.lidPivot.rotation.z = 0.0;

    // 5. Inner Bent Comet Dual-Wave + Swirling Creamy Smoothie Core!
    const liqPts = [new THREE.Vector2(0.01, -0.27)];
    for (let i = 0; i <= 18; i++) {
      const y = -0.27 + (i / 18) * 0.96;
      liqPts.push(new THREE.Vector2(pitcherRadius(y) - 0.036, y));
    }
    const liqGeo = new THREE.LatheGeometry(liqPts, 48);
    this.liqUniforms = {
      uTime: { value: 0 },
      uFill: { value: 0.05 },
      uSlosh: { value: 0 },
      uBlend: { value: 0 },
      uColorA: { value: this.colorA.clone() },
      uColorB: { value: this.colorB.clone() },
      uColorC: { value: this.colorC.clone() },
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
        uniform float uBlend;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        uniform float uPulse;
        varying vec3 vLocal;
        varying vec3 vNormal;
        varying vec3 vViewPos;

        void main() {
          float y = clamp((vLocal.y + 0.27) / 0.96, 0.0, 1.0);
          float ang = atan(vLocal.z, vLocal.x);
          float x = vLocal.x * 2.1;

          // Bent Comet dual counter-moving waves (turns into spinning vortex when blending!)
          float amp = 0.034 + abs(uSlosh) * 0.06 + uBlend * 0.05;
          float spd = 3.2 + uBlend * 11.0;
          float wFront = uFill + uSlosh * vLocal.x * 0.22
            + amp * sin(x * 3.8 + uTime * spd)
            + (amp * 0.40) * sin(x * 7.2 + uTime * (spd * 1.4));
          float wBack = uFill - uSlosh * vLocal.x * 0.14 + 0.022
            + (amp * 0.80) * sin(x * 4.2 - uTime * (spd * 0.85) + 1.3);

          float inFront = smoothstep(wFront + 0.016, wFront - 0.012, y);
          float inBack  = smoothstep(wBack  + 0.018, wBack  - 0.014, y);
          float anyLiq = max(inFront, inBack * 0.72);
          if (anyLiq < 0.01) discard;

          // Marbled 3-color smoothie swirl when blending!
          float swirl = sin(ang * 2.0 + y * 6.5 - uTime * (2.5 + uBlend * 12.0));
          float swirl2 = cos(ang * 3.0 - y * 5.0 + uTime * (1.8 + uBlend * 9.0));
          vec3 baseCol = mix(uColorB * 0.78, uColorA, y * 0.70 + 0.22);
          vec3 marbleCol = mix(mix(uColorA, uColorB, smoothstep(-0.6, 0.6, swirl)), uColorC, smoothstep(0.15, 0.85, swirl2) * 0.65);
          // Creamier pastel lift when blended into smoothie
          marbleCol = mix(marbleCol, vec3(1.0, 0.94, 0.88), 0.18);

          vec3 col = mix(baseCol, marbleCol, uBlend * 0.92 + 0.18);
          float crestFront = exp(-pow((y - wFront) / 0.024, 2.0));
          col += vec3(1.0, 0.98, 0.95) * crestFront * 0.75;

          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float fres = pow(1.0 - abs(dot(N, V)), 2.0);
          col += mix(uColorA, vec3(1.0), 0.45) * fres * 0.35;

          float alpha = clamp(anyLiq * (0.50 + uBlend * 0.38 + fres * 0.16), 0.0, 0.94);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.renderOrder = 8;
    this.bodyGroup.add(liqMesh);

    // 6. Physical Chopped Fruit Chunks piling up inside the pitcher!
    this.chunksGroup = new THREE.Group();
    this.bodyGroup.add(this.chunksGroup);
    this.chunks = [];
    this.chunkTextures = new Map(); // fruitId -> [tex0, tex1]
    this.loadChunkTextures(ALL_FRUITS);

    this.light = new THREE.PointLight(0xff6b7a, 0.55, 3.6, 1.6);
    this.light.position.set(0, 0.20, 0.75);
    this.bodyGroup.add(this.light);
  }

  loadChunkTextures(list) {
    for (const f of list) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        this.chunkTextures.set(f.id, [
          makeOrganicChunkTex(img, f.id, 0),
          makeOrganicChunkTex(img, f.id, 1),
        ]);
      };
      img.src = f.icon;
    }
  }

  getChoppedTexture(fruitId) {
    const pair = this.chunkTextures.get(fruitId);
    if (!pair || !pair[0]) return null;
    return pair[Math.random() < 0.5 ? 0 : 1];
  }

  addChoppedChunk(fruitId) {
    const tex = this.getChoppedTexture(fruitId);
    if (!tex) return;

    if (this.chunks.length >= 38) {
      const oldest = this.chunks.shift();
      this.chunksGroup.remove(oldest.mesh);
      oldest.mesh.material.dispose();
    }

    const sz = 0.28 + Math.random() * 0.09;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.06,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), mat);
    mesh.renderOrder = 6;

    const layerSlot = Math.min(0.92, this.chunks.length / 32);
    const estY = -0.18 + layerSlot * 0.72;
    const safeRad = Math.max(0.14, pitcherRadius(estY) - sz * 0.55 - 0.07);
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * safeRad;
    const tx = Math.cos(ang) * dist;
    const tz = Math.sin(ang) * dist * 0.42;
    const baseRot = (Math.random() - 0.5) * 1.1;

    mesh.position.set(tx * 0.65, 0.80, tz);
    mesh.rotation.z = baseRot;
    this.chunksGroup.add(mesh);

    // Quick playful blade nudge + brief lid pop when fruit drops in!
    this.bladeSpeed = Math.max(this.bladeSpeed, 7.5);
    this.lidTargetAngle = 0.24;

    this.chunks.push({
      mesh,
      tx,
      tz,
      sz,
      orbitAng: ang,
      orbitRad: dist,
      layerFrac: Math.min(0.95, Math.max(0.06, layerSlot * 0.85 + (Math.random() - 0.5) * 0.12)),
      vy: -1.6 - Math.random() * 0.8,
      rot: baseRot,
      bobPhase: Math.random() * Math.PI * 2,
      settled: false,
    });
  }

  // Turbo Smoothie Blending Finale! Lid snaps shut, blades whirl, chunks dissolve into creamy marbled swirl!
  startBlending(topColorHexes = []) {
    this.blending = true;
    this.blendProgress = 0.0;
    this.lidTargetAngle = 0.0; // SNAP LID SHUT!
    if (topColorHexes[0]) this.targetColorA.set(topColorHexes[0]);
    if (topColorHexes[1]) this.targetColorB.set(topColorHexes[1]);
    if (topColorHexes[2]) this.targetColorC.set(topColorHexes[2]);
  }

  clearBowl() {
    for (const c of this.chunks) {
      this.chunksGroup.remove(c.mesh);
      c.mesh.material.dispose();
    }
    this.chunks = [];
    this.targetFill = 0.04;
    this.fill = 0.04;
    this.blending = false;
    this.blendProgress = 0.0;
    this.bladeSpeed = 0.8;
    this.lidTargetAngle = 0.0;
    this.bodyGroup.position.set(0, 0, 0);
    this.bodyGroup.rotation.set(0, 0, 0);
  }

  setCharge(fraction, accentHex = null) {
    const f = Math.max(0.04, Math.min(0.94, 0.04 + fraction * 0.90));
    if (f > this.targetFill + 0.008) {
      this.sloshVel += (Math.random() > 0.5 ? 1 : -1) * (2.0 + fraction * 1.4);
      this.pulse = Math.min(0.8, this.pulse + 0.35);
    }
    this.targetFill = f;
    if (accentHex) {
      this.targetColorC.copy(this.targetColorB);
      this.targetColorB.copy(this.targetColorA);
      this.targetColorA.set(accentHex);
    }
  }

  impulse(strength = 1.0, hex = null) {
    this.sloshVel += (Math.random() > 0.5 ? 1 : -1) * (2.2 * strength);
    this.pulse = Math.min(1.0, this.pulse + 0.40 * strength);
    this.bladeSpeed = Math.max(this.bladeSpeed, 6.0 + strength * 4.0);
    if (hex) {
      this.targetColorC.copy(this.targetColorB);
      this.targetColorB.copy(this.targetColorA);
      this.targetColorA.set(hex);
    }
  }

  update(dt, elapsed) {
    this.fill += (this.targetFill - this.fill) * Math.min(1, dt * 6.0);
    const springK = 24.0, damp = 4.2;
    this.sloshVel += (-springK * this.slosh - damp * this.sloshVel) * dt;
    this.slosh += this.sloshVel * dt;
    this.pulse = Math.max(0, this.pulse - dt * 1.6);

    if (this.blending) {
      this.blendProgress = Math.min(1.0, this.blendProgress + dt * 0.72);
      this.bladeSpeed += (38.0 - this.bladeSpeed) * Math.min(1, dt * 6.0);
      // Playful lively blender motor rumble!
      const vib = Math.sin(this.blendProgress * Math.PI) * 0.028;
      this.bodyGroup.position.set(
        Math.sin(elapsed * 78.0) * vib,
        Math.abs(Math.cos(elapsed * 64.0)) * vib * 0.65,
        0
      );
      this.bodyGroup.rotation.z = Math.sin(elapsed * 52.0) * vib * 1.4;
    } else {
      this.bladeSpeed += (0.8 - this.bladeSpeed) * Math.min(1, dt * 3.0);
      this.lidTargetAngle += (0.0 - this.lidTargetAngle) * Math.min(1, dt * 4.5);
      this.bodyGroup.position.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, dt * 10));
      this.bodyGroup.rotation.z *= Math.max(0, 1 - dt * 10);
    }

    this.bladesGroup.rotation.y += this.bladeSpeed * dt;
    this.lidOpenAngle += (this.lidTargetAngle - this.lidOpenAngle) * Math.min(1, dt * 10.0);
    this.lidPivot.rotation.z = this.lidOpenAngle;

    this.colorA.lerp(this.targetColorA, Math.min(1, dt * 5.0));
    this.colorB.lerp(this.targetColorB, Math.min(1, dt * 5.0));
    this.colorC.lerp(this.targetColorC, Math.min(1, dt * 5.0));

    this.liqUniforms.uTime.value = elapsed;
    this.liqUniforms.uFill.value = this.fill;
    this.liqUniforms.uSlosh.value = this.slosh;
    this.liqUniforms.uBlend.value = this.blendProgress;
    this.liqUniforms.uColorA.value.copy(this.colorA);
    this.liqUniforms.uColorB.value.copy(this.colorB);
    this.liqUniforms.uColorC.value.copy(this.colorC);
    this.liqUniforms.uPulse.value = this.pulse;

    this.glassMat.uniforms.uGlow.value = this.blending ? 0.55 : this.pulse * 0.35;
    this.light.color.copy(this.colorA);
    this.light.intensity = 0.42 + this.fill * 0.65 + (this.blending ? 0.5 : 0);

    const liqTopY = -0.22 + this.fill * 0.86;
    for (const c of this.chunks) {
      if (this.blending) {
        // Whirl chunks in a high-speed vortex and dissolve into the creamy smoothie!
        c.orbitAng += dt * (12.0 + this.blendProgress * 18.0);
        const rad = c.orbitRad * (1 - this.blendProgress * 0.45);
        c.mesh.position.x = Math.cos(c.orbitAng) * rad;
        c.mesh.position.z = Math.sin(c.orbitAng) * rad * 0.45;
        c.mesh.rotation.z += dt * 14.0;
        const shrink = Math.max(0.01, 1.0 - this.blendProgress * 1.15);
        c.mesh.scale.setScalar(shrink);
        c.mesh.material.opacity = Math.max(0, 1.0 - this.blendProgress * 1.25);
        continue;
      }

      const targetY = -0.18 + Math.min(this.fill * 0.82, c.layerFrac * Math.max(0.16, this.fill) * 0.84);
      const bob = Math.sin(elapsed * 2.5 + c.bobPhase) * 0.015 + this.slosh * c.tx * 0.08;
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
      const curSafeR = Math.max(0.14, pitcherRadius(c.mesh.position.y) - c.sz * 0.55 - 0.06);
      const clampedX = Math.max(-curSafeR, Math.min(curSafeR, c.tx));
      c.mesh.position.x += (clampedX - c.mesh.position.x) * Math.min(1, dt * 8.0);
      c.mesh.rotation.z = c.rot + Math.sin(elapsed * 2.0 + c.bobPhase) * 0.07 + this.slosh * 0.09;
    }
  }
}
