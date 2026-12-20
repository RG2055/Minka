// Bent Comet Dual-Wave Liquid Vessel — Custom Three.js GLSL Shader!
// Features TWO counter-moving harmonic liquid waves (front luminous wave moving right,
// translucent deeper rear wave moving left), glowing surface meniscus, rising fizzy micro-bubbles,
// reactive slosh tilt physics on every match/explosion, and crystal glass Fresnel reflections.

import * as THREE from 'three';

export class BentCometLiquidVessel {
  constructor() {
    this.group = new THREE.Group();
    this.fill = 0.08;
    this.targetFill = 0.08;
    this.slosh = 0.0;
    this.sloshVel = 0.0;
    this.pulse = 0.0;
    this.colorA = new THREE.Color('#00d8ff');
    this.colorB = new THREE.Color('#ff2ca8');
    this.targetColorA = new THREE.Color('#00d8ff');
    this.targetColorB = new THREE.Color('#ff2ca8');

    // 1. Sleek 3D Crystal Tumbler Glass Shell (transparent Fresnel rim)
    const glassGeo = new THREE.CylinderGeometry(0.46, 0.36, 1.18, 36, 1, true);
    const glassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uRimColor: { value: new THREE.Color('#c8f4ff') },
        uGlow: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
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
        varying vec2 vUv;
        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float fres = pow(1.0 - abs(dot(N, V)), 2.4);
          float spec = pow(max(0.0, dot(reflect(-normalize(vec3(-0.6, 0.8, 1.0)), N), V)), 28.0);
          float rimBand = smoothstep(0.92, 0.99, vUv.y) * 0.65 + smoothstep(0.06, 0.0, vUv.y) * 0.5;
          vec3 col = mix(uRimColor, vec3(1.0), 0.45 + spec) + uRimColor * uGlow * 0.4;
          float alpha = clamp(0.07 + fres * 0.68 + spec * 0.7 + rimBand * 0.45, 0.0, 0.92);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    this.glassMat = glassMat;
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    this.group.add(glassMesh);

    // Thick glass base puck + top glass lip ring
    const baseMat = new THREE.MeshPhysicalMaterial({
      color: 0xdaf6ff, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.42, clearcoat: 1.0
    });
    const basePuck = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.35, 0.09, 32), baseMat);
    basePuck.position.y = -0.57;
    this.group.add(basePuck);

    const lipRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.022, 12, 36), baseMat);
    lipRing.rotation.x = Math.PI / 2;
    lipRing.position.y = 0.59;
    this.group.add(lipRing);

    // 2. Inner Bent Comet Dual-Wave Liquid Core Shader!
    // Renders TWO counter-moving harmonic waves inside the cylindrical glass volume!
    const liqGeo = new THREE.CylinderGeometry(0.42, 0.33, 1.08, 36, 20, false);
    this.liqUniforms = {
      uTime: { value: 0 },
      uFill: { value: 0.12 },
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
        varying vec2 vUv;
        varying vec3 vLocal;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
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
        varying vec2 vUv;
        varying vec3 vLocal;
        varying vec3 vNormal;
        varying vec3 vViewPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        void main() {
          // Normalized height y in [0, 1] inside glass
          float y = clamp((vLocal.y + 0.54) / 1.08, 0.0, 1.0);
          float x = vLocal.x * 2.4;

          // BENT COMET EFFECT: TWO COUNTER-MOVING WAVES!
          float amp = 0.042 + abs(uSlosh) * 0.065 + uPulse * 0.025;
          // Wave 1 (Front luminous wave moving RIGHT +x)
          float wFront = uFill + uSlosh * vLocal.x * 0.38
            + amp * sin(x * 3.8 + uTime * 3.6)
            + (amp * 0.45) * sin(x * 7.4 + uTime * 5.2);
          // Wave 2 (Rear translucent counter-wave moving LEFT -x!)
          float wBack = uFill - uSlosh * vLocal.x * 0.24 + 0.028
            + (amp * 0.88) * sin(x * 4.4 - uTime * 3.1 + 1.4)
            + (amp * 0.40) * cos(x * 8.2 - uTime * 4.7);

          float inFront = smoothstep(wFront + 0.015, wFront - 0.012, y);
          float inBack  = smoothstep(wBack  + 0.018, wBack  - 0.014, y);
          float anyLiq = max(inFront, inBack * 0.72);
          if (anyLiq < 0.01) discard;

          // Rich bioluminescent vertical gradient + iridescent wave sheen
          vec3 deepCol = mix(uColorB * 0.55, uColorA, y * 0.78 + 0.15);
          vec3 backCol = mix(uColorB, uColorA * 1.15, 0.45) * 0.78;
          vec3 col = mix(backCol, deepCol, inFront);

          // Luminous foam / glowing meniscus crest on BOTH counter-moving wave edges!
          float crestFront = exp(-pow((y - wFront) / 0.024, 2.0));
          float crestBack  = exp(-pow((y - wBack)  / 0.028, 2.0)) * (1.0 - inFront * 0.55);
          col += vec3(0.95, 1.0, 1.0) * (crestFront * 0.92 + crestBack * 0.42);

          // Rising fizzy sparkling micro-bubbles inside liquid
          for (int i = 0; i < 6; i++) {
            float fi = float(i);
            float bx = sin(fi * 2.4 + uTime * (0.7 + fi * 0.12)) * 0.34;
            float by = fract(fi * 0.19 + uTime * (0.24 + fi * 0.05)) * max(0.05, uFill);
            float bd = length(vec2((vLocal.x - bx) * 1.1, y - by));
            float bub = smoothstep(0.042, 0.012, bd) * inFront;
            col += vec3(0.85, 0.98, 1.0) * bub * 0.65;
          }

          // Glass internal caustic Fresnel glow
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float fres = pow(1.0 - abs(dot(N, V)), 2.0);
          col += mix(uColorA, vec3(1.0), 0.5) * fres * (0.55 + uPulse * 0.6);
          col *= (1.0 + uPulse * 0.45);

          float alpha = clamp(anyLiq * (0.78 + fres * 0.22), 0.0, 0.96);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const liqMesh = new THREE.Mesh(liqGeo, liqMat);
    liqMesh.position.y = -0.02;
    this.group.add(liqMesh);

    // Subtle glowing liquid light projecting onto nearby table & cat paw!
    this.light = new THREE.PointLight(0x00d8ff, 1.2, 4.5, 1.6);
    this.light.position.set(0, 0.1, 0.45);
    this.group.add(this.light);
  }

  setCharge(fraction, accentHex = null) {
    const f = Math.max(0.06, Math.min(0.94, 0.08 + fraction * 0.84));
    if (f > this.targetFill + 0.01) {
      this.sloshVel += (Math.random() > 0.5 ? 1 : -1) * (2.6 + fraction * 2.2);
      this.pulse = Math.min(1.0, this.pulse + 0.55);
    }
    this.targetFill = f;
    if (accentHex) {
      this.targetColorA.set(accentHex);
      const hsl = {};
      this.targetColorA.getHSL(hsl);
      this.targetColorB.setHSL((hsl.h + 0.16) % 1.0, 0.95, 0.46);
    }
  }

  impulse(strength = 1.0, hex = null) {
    this.sloshVel += (Math.random() > 0.5 ? 1 : -1) * (3.2 * strength);
    this.pulse = Math.min(1.4, this.pulse + 0.75 * strength);
    if (hex) {
      this.targetColorA.set(hex);
      const hsl = {};
      this.targetColorA.getHSL(hsl);
      this.targetColorB.setHSL((hsl.h + 0.14) % 1.0, 0.95, 0.48);
    }
  }

  update(dt, elapsed) {
    // Smooth fill spring & slosh harmonic damper
    this.fill += (this.targetFill - this.fill) * Math.min(1, dt * 6.0);
    const springK = 26.0, damp = 4.2;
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

    this.glassMat.uniforms.uGlow.value = this.fill > 0.85 ? 0.8 + 0.4 * Math.sin(elapsed * 7.0) : this.pulse;
    this.light.color.copy(this.colorA);
    this.light.intensity = 0.8 + this.fill * 1.4 + this.pulse * 1.8;
  }
}
