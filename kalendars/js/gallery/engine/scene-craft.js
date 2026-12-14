// Scene 1 Craft Module — 2027-grade stylized 3D materials, architecture, and sculptural heroes.
// Built specifically for WebGL2 Three.js Lite with Intel HD 530 / UHD 630 budgets in mind:
// - Balanced warm daylight + dark walnut + matte brass + cream sandstone (ZERO orange saturation overload!)
// - Real 3D sculptural silhouettes: Curved-Glass Aquarium, Peppermint & Stone Portal Arch, Riveted Brass Boss Boiler
// - Real 3D volumetric Coffee Boss (articulated arms/mug/brows/crown) & real 3D translucent emerald Jelly Pufs!
// - Local color bounce light pools, grounded contact shadows, live analog pressure gauges & interactive brass valve!

export function buildBalancedStudioEnv(THREE, renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xdfd6c7);
  const addPanel = (w, h, colorHex, x, y, z, rx, ry) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    envScene.add(m);
  };
  // Crisp soft skylight overhead + subtle sky blue fill + dark walnut floor bounce + local cool/warm rims
  addPanel(14, 12, 0xfffaf0, -1.5, 6.2, 0.5, Math.PI / 2, 0);
  addPanel(7, 5, 0xcbe8ff, -3.8, 5.9, -0.8, Math.PI / 2, 0);
  addPanel(16, 16, 0x6b4528, 0, -5.0, 0, -Math.PI / 2, 0);
  addPanel(16, 10, 0xd8cec0, 0, 0.5, -7, 0, 0);
  addPanel(16, 10, 0xe8dcc8, 0, 0.5, 7, 0, Math.PI);
  addPanel(10, 8, 0x6cd8eb, -7, 0.4, -1.5, 0, Math.PI / 2);   // Aqua glint for glass & brass
  addPanel(10, 8, 0xb68cf0, 7, 0.6, -2.0, 0, -Math.PI / 2);  // Soft arcane violet rim
  const rt = pmrem.fromScene(envScene, 0.04);
  envScene.traverse((o) => { if (o.isMesh) { o.geometry?.dispose(); o.material?.dispose(); } });
  pmrem.dispose();
  return rt;
}

// Handcrafted procedural PBR textures (warm honey-oak parquet, dark walnut, sandstone masonry, brushed brass, peppermint)
export function createCraftTextures(THREE) {
  const makeTex = (w, h, draw, repeatX = 1, repeatY = 1, isSRGB = true) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 4;
    if (isSRGB) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // Single compressed atlas. Inset each tile by two pixels to keep neighbouring
  // colours out of its mip chain. Mirror seams on the floor and walls.
  const surfaces = [
    [makeTex(512,512,g=>{g.fillStyle='#be844b';g.fillRect(0,0,512,512)},2.65,1.8), 0,0],
    [makeTex(512,512,g=>{g.fillStyle='#7d4931';g.fillRect(0,0,512,512)}),1,0],
    [makeTex(512,512,g=>{g.fillStyle='#c9ac97';g.fillRect(0,0,512,512)},2,1.5),0,1],
    [makeTex(512,512,()=>{},1,1,false),1,1]
  ];
  const atlas = new Image();
  atlas.onload = () => {
    surfaces.forEach(([t,x,y]) => {
      const g = t.image.getContext('2d');
      g.filter = t === surfaces[2][0] ? 'saturate(.38) brightness(.93)' : 'saturate(.74)';
      g.drawImage(atlas,512*x+2,512*y+2,508,508,0,0,512,512);
      t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
      t.needsUpdate = true;
    });
  };
  atlas.src = new URL('../../../assets/club/textures/atelier.webp', import.meta.url).href;
  const [parquetColor,walnutColor,stoneColor,galaxy] = surfaces.map(s=>s[0]);

  const [reef,doors,porthole,planks]=Array.from({length:4},()=>makeTex(512,512,()=>{}));
  const detail = new Image();
  detail.onload=()=>{
    [reef,doors,porthole,planks].forEach((t,i)=>{
      const ctx=t.image.getContext('2d');
      ctx.filter=i===3 ? 'saturate(.49) brightness(1.25)' : 'saturate(.81)';
      ctx.drawImage(detail,512*(i%2)+3,512*(i>>1)+3,506,506,0,0,512,512);
      if(i===2){
        // Key the opening once at load time. The actor behind it stays fully 3D.
        const frame=ctx.getImageData(0,0,512,512), px=frame.data;
        for(let j=0;j<px.length;j+=4) if(px[j+1]>px[j]*1.18 && px[j+1]>px[j+2]*1.16) px[j+3]=0;
        ctx.putImageData(frame,0,0);
      }
      t.needsUpdate=true;
    });
  };
  detail.src=new URL('../../../assets/club/textures/relief.webp',import.meta.url).href;
  // 4. Brushed Matte Brass Texture (warm satin gold-bronze with micro-brushed directional streaks)
  const brassColor = makeTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#c89e52'); gr.addColorStop(0.5, '#dfc07c'); gr.addColorStop(1, '#9c7432');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const y = (i / 90) * h;
      g.strokeStyle = i % 2 ? 'rgba(255, 244, 210, 0.10)' : 'rgba(66, 42, 12, 0.10)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
  }, 1, 1, true);

  // 5. Spiral Peppermint Candy-Cane Texture (for Portal Arch columns)
  const peppermintColor = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fbf4ec';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9384a';
    for (let i = -4; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 64, 0); g.lineTo(i * 64 + 28, 0);
      g.lineTo(i * 64 + 28 + h, h); g.lineTo(i * 64 + h, h);
      g.closePath(); g.fill();
    }
    // Glossy subtle candy stripe highlight
    g.fillStyle = 'rgba(255, 210, 215, 0.25)';
    for (let i = -4; i < 8; i++) {
      g.beginPath();
      g.moveTo(i * 64 + 4, 0); g.lineTo(i * 64 + 10, 0);
      g.lineTo(i * 64 + 10 + h, h); g.lineTo(i * 64 + 4 + h, h);
      g.closePath(); g.fill();
    }
  }, 1, 2.2, true);

  // 6. Warm Sunlit Honey-Oak Ceiling Planks + Soft Sky-Cream Skylight + Woven Cream Rug
  const ceilingPlankColor = makeTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#c28a56'); gr.addColorStop(0.5, '#ad7442'); gr.addColorStop(1, '#8c5a30');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const planks = 12, pw = w / planks;
    for (let i = 0; i < planks; i++) {
      const x = i * pw;
      g.fillStyle = i % 2 ? 'rgba(255, 224, 180, 0.08)' : 'rgba(54, 26, 8, 0.08)';
      g.fillRect(x, 0, pw, h);
      g.strokeStyle = 'rgba(48, 22, 8, 0.42)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
      g.strokeStyle = 'rgba(255, 232, 198, 0.16)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x + 2, 0); g.lineTo(x + 2, h); g.stroke();
    }
  }, 3, 2, true);

  const skylightColor = makeTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#5cace8'); gr.addColorStop(0.52, '#a2d4f1'); gr.addColorStop(1, '#fff3dc');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    // Soft sun cloud glow in skylight
    const rad = g.createRadialGradient(w * 0.65, h * 0.35, 10, w * 0.65, h * 0.35, 130);
    rad.addColorStop(0, 'rgba(255, 252, 236, 0.92)');
    rad.addColorStop(1, 'rgba(255, 246, 220, 0)');
    g.fillStyle = rad; g.fillRect(0, 0, w, h);
  }, 1, 1, true);

  const rugColor = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e5d5bc'; g.fillRect(0, 0, w, h);
    for (let r = 122; r > 6; r -= 7) {
      g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2);
      g.strokeStyle = r % 14 === 0 ? 'rgba(164, 132, 96, 0.36)' : 'rgba(255, 248, 234, 0.45)';
      g.lineWidth = 3.5; g.stroke();
    }
    // Subtle woven fringe border ring
    g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(130, 96, 64, 0.42)'; g.lineWidth = 4; g.stroke();
  }, 1, 1, true);

  // 7. Soft Radial Contact Shadow + Colored Bounce Glow
  const makeRadialTex = (inner, mid, outer) => {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 60);
    gr.addColorStop(0, inner); gr.addColorStop(0.55, mid); gr.addColorStop(1, outer);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    parquetColor,
    galaxy,reef,doors,porthole,planks,
    walnutColor,
    stoneColor,
    brassColor,
    peppermintColor,
    ceilingPlankColor,
    skylightColor,
    rugColor,
    contactShadow: makeRadialTex('rgba(24, 11, 3, 0.68)', 'rgba(24, 11, 3, 0.28)', 'rgba(24, 11, 3, 0)'),
    emeraldShadow: makeRadialTex('rgba(8, 62, 24, 0.56)', 'rgba(16, 104, 40, 0.22)', 'rgba(16, 104, 40, 0)'),
    aquaBounce: makeRadialTex('rgba(72, 232, 255, 0.36)', 'rgba(42, 185, 224, 0.14)', 'rgba(42, 185, 224, 0)'),
    violetBounce: makeRadialTex('rgba(164, 108, 255, 0.44)', 'rgba(92, 165, 255, 0.18)', 'rgba(92, 165, 255, 0)'),
    warmBounce: makeRadialTex('rgba(255, 168, 86, 0.32)', 'rgba(220, 110, 42, 0.12)', 'rgba(220, 110, 42, 0)'),
    sunPool: makeRadialTex('rgba(255, 248, 226, 0.28)', 'rgba(255, 238, 198, 0.10)', 'rgba(255, 238, 198, 0)')
  };
}

// Build Scene 1 Architectural Shell (parquet floor, sandstone/blush walls, dark walnut trusses & skylight, sunbeams, cozy café counter)
// Pack rigid siblings before registering pick targets. Keep the parent pivot, material
// and vertex normals. Animated children and transparent draws keep their own transforms.
function packRigid(THREE, parent, materials, skip = []) {
  for (const mat of materials) {
    const parts = parent.children.filter(o => o.isMesh && !o.isInstancedMesh &&
      o.material === mat && !mat.transparent && !skip.includes(o));
    if (parts.length < 2) continue;
    const merged = new THREE.BufferGeometry();
    const geometries = parts.map(o => {
      o.updateMatrix();
      return o.geometry.clone().applyMatrix4(o.matrix);
    });
    let count = 0;
    const indices = [];
    for (const geo of geometries) {
      const index = geo.index;
      const n = geo.attributes.position.count;
      for (let i = 0; i < (index ? index.count : n); i++) indices.push(count + (index ? index.getX(i) : i));
      count += n;
    }
    for (const name of ['position','normal','uv']) {
      const size = name === 'uv' ? 2 : 3;
      const data = new Float32Array(count * size);
      let offset = 0;
      for (const geo of geometries) {
        data.set(geo.attributes[name].array, offset);
        offset += geo.attributes[name].array.length;
      }
      merged.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    merged.setIndex(indices);
    parent.remove(...parts);
    parent.add(new THREE.Mesh(merged, mat));
    geometries.forEach(geo => geo.dispose());
  }
}

export function buildClubArchitecture(THREE, scene, tex, studioEnv, pbrMats, archMats) {
  const grp = new THREE.Group();
  scene.add(grp);

  const walnutMat = new THREE.MeshStandardMaterial({
    map: tex.walnutColor, roughness: 0.48, metalness: 0.06, envMap: studioEnv, envMapIntensity: 0.72
  });
  const walnutDarkMat = new THREE.MeshStandardMaterial({
    map: tex.walnutColor, color: 0x8c6d56, roughness: 0.56, metalness: 0.05, envMap: studioEnv, envMapIntensity: 0.58
  });
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex.parquetColor, roughness: 0.39, metalness: 0.04,
    envMap: studioEnv, envMapIntensity: 0.92
  });
  // The windows share one wrap-safe view over the confectionery hills.
  const view=new THREE.TextureLoader().load(new URL('../../../assets/candy/ui/map-w1.webp',import.meta.url).href);
  view.colorSpace=THREE.SRGBColorSpace;
  view.wrapS=THREE.MirroredRepeatWrapping;
  view.repeat.set(1.45,.65);
  view.offset.set(.05,.4);
  const stoneMat=new THREE.MeshBasicMaterial({map:view,toneMapped:false});
  const paper=document.createElement('canvas');
  paper.width=paper.height=256;
  const wctx=paper.getContext('2d');
  const paint=wctx.createLinearGradient(0,0,0,256);
  paint.addColorStop(0,'#ffa589');paint.addColorStop(.54,'#ffded0');paint.addColorStop(1,'#ff96a2');
  wctx.fillStyle=paint;wctx.fillRect(0,0,256,256);
  for(let i=0;i<5;i++){
    wctx.fillStyle='#fffcde55';wctx.fillRect(i*51.2,0,25.6,256);
    for(let j=0;j<4;j++){
      wctx.fillStyle='#fff4c9';wctx.beginPath();
      for(let a=0;a<8;a++){
        const r=a%2?1.8:5;
        wctx.lineTo(i*51.2+12.8+r*Math.cos(a*Math.PI/4),32+j*64+r*Math.sin(a*Math.PI/4));
      }
      wctx.fill();
    }
  }
  const paperMap=new THREE.CanvasTexture(paper);
  paperMap.colorSpace=THREE.SRGBColorSpace;
  paperMap.wrapS=THREE.RepeatWrapping;
  paperMap.repeat.x=3;
  const leftWallMat=new THREE.MeshBasicMaterial({map:paperMap,toneMapped:false});
  // Warm sunlit honey-oak ceiling planks (unlit baked-feel wood planks so ceiling NEVER crushes to muddy black!)
  const ceilingPlankMat = new THREE.MeshBasicMaterial({
    color: 0x85e2ef, side: THREE.DoubleSide
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: tex.brassColor, roughness: 0.34, metalness: 0.72, envMap: studioEnv, envMapIntensity: 1.25
  });
  const skyPaneMat = new THREE.MeshBasicMaterial({ map: tex.skylightColor, color: 0xffffff, toneMapped: false });

  [walnutMat, walnutDarkMat, floorMat, stoneMat, leftWallMat, brassMat].forEach((m) => {
    m.__dayEnvIntensity = m.envMapIntensity;
    pbrMats.push(m);
  });
  archMats.push(floorMat, stoneMat, leftWallMat, ceilingPlankMat, walnutMat, walnutDarkMat);

  // 1. Honey-Oak Parquet Floor (0..11.2m x 0.8..7.8m)
  // The down-tilted Mini camera sees several metres more foreground.
  tex.parquetColor.repeat.y *= 1.5;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 10.8), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(5.6, 0, 6.2);
  grp.add(floor);

  // Baked ambient wall-edge shadow strip along back wall (grounds ALL furniture & walls with zero real-time shadow map!)
  const aoStripCv = document.createElement('canvas'); aoStripCv.width = 64; aoStripCv.height = 128;
  {
    const g = aoStripCv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(32, 16, 6, 0.50)');
    gr.addColorStop(0.45, 'rgba(32, 16, 6, 0.16)');
    gr.addColorStop(1, 'rgba(32, 16, 6, 0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
  }
  const aoStripTex = new THREE.CanvasTexture(aoStripCv); aoStripTex.colorSpace = THREE.SRGBColorSpace;
  const aoFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 1.35),
    new THREE.MeshBasicMaterial({ map: aoStripTex, transparent: true, depthWrite: false })
  );
  aoFloor.rotation.x = -Math.PI / 2;
  aoFloor.position.set(5.6, 0.008, 1.85);
  grp.add(aoFloor);

  // Warm sunlit floor pool from upper-left skylight + Local color bounces under Aquarium, Portal, Boss Boiler!
  const addFloorDecal = (t, x, z, sx, sz, op = 0.85, additive = false) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(sx, sz),
      new THREE.MeshBasicMaterial({
        map: t, transparent: true, opacity: op, depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.012, z);
    grp.add(m);
    return m;
  };
  const sunPoolDecal = addFloorDecal(tex.sunPool, 4.85, 3.35, 3.8, 3.2, 0.72, true);
  const aqBounceDecal = addFloorDecal(tex.aquaBounce, 4.35, 2.55, 2.2, 1.45, 0.65, true);
  const portalBounceDecal = addFloorDecal(tex.violetBounce, 6.18, 2.22, 1.85, 1.55, 0.78, true);
  const bossBounceDecal = addFloorDecal(tex.warmBounce, 7.88, 2.65, 1.85, 1.45, 0.55, true);

  // 2. Back Walls (Left Blush-Cream Plaster for Art Corner & Aquarium + Center/Right Cream Sandstone Masonry for Portal & Boiler!)
  const leftBackWall = new THREE.Mesh(new THREE.PlaneGeometry(5.15, 3.8), stoneMat);
  leftBackWall.position.set(2.575, 1.9, 1.25);
  grp.add(leftBackWall);

  const stoneBackWall = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.8), stoneMat);
  stoneBackWall.position.set(8.35, 1.9, 1.25);
  grp.add(stoneBackWall);

  // Left & Right Side Walls
  const sideWallLeft = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.6), leftWallMat);
  sideWallLeft.rotation.y = Math.PI / 2;
  sideWallLeft.position.set(0.35, 1.8, 4.5);
  grp.add(sideWallLeft);

  const sideWallRight = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.6), stoneMat);
  sideWallRight.rotation.y = -Math.PI / 2;
  sideWallRight.position.set(10.65, 1.8, 4.5);
  grp.add(sideWallRight);

  // 3. Dark Walnut Architectural Timber Framing, Wainscot Trim, Central Gable King-Post Truss & Clean Roof (ZERO floating stubs!)
  const beamBoxes = [
    ...[3.34,5.40,6.96,9.1].flatMap(x=>[-1,1].map(s=>[[x+s*.21,2.29,1.37],[.085,.63,.1],[0,0,s*-.77]])),
    [[5.5, 2.42, 1.34],[10.4,.045,.22],[0,0,0]],
    [[5.5, .21, 1.34],[10.4,.045,.14],[0,0,0]],
    // Back wall dark walnut baseboard + left wainscot dado rail + upper crossbeam
    [[5.5, 0.10, 1.29], [10.4, 0.20, 0.08], [0, 0, 0]],
    [[2.4, 0.86, 1.29], [4.6, 0.07, 0.06], [0, 0, 0]],  // Warm wainscoting dado rail on left wall
    [[5.5, 2.52, 1.32], [10.4, 0.15, 0.16], [0, 0, 0]], // Upper horizontal crossbeam across back wall
    // Vertical timber pilasters cleanly separating the zones (NEVER overlapping heroes!)
    [[3.34, 1.35, 1.31], [0.16, 2.70, 0.14], [0, 0, 0]], // Between Wizard Art Corner & Aquarium
    [[5.40, 1.35, 1.31], [0.15, 2.70, 0.14], [0, 0, 0]], // Clean air gap between Aquarium & Portal Arch
    [[6.96, 1.35, 1.31], [0.15, 2.70, 0.14], [0, 0, 0]], // Clean air gap between Portal Arch & Boss Boiler
    [[9.10, 1.35, 1.31], [0.16, 2.70, 0.14], [0, 0, 0]], // Right wall corner post
    // Decorative central gable king-post timber truss above Portal Arch (flush on back wall!)
    [[5.62, 2.86, 1.35], [0.12, 1.15, 0.12], [0, 0, -0.78]],
    [[6.74, 2.86, 1.35], [0.12, 1.15, 0.12], [0, 0,  0.78]],
    [[6.18, 2.86, 1.35], [0.13, 0.72, 0.12], [0, 0,  0.00]],
    // Left wall baseboard trim
    [[0.40, 0.10, 4.4], [0.08, 0.20, 6.6], [0, 0, 0]]
  ];
  const trim=new THREE.MeshStandardMaterial({color:0x11acb4,emissive:0x003646,roughness:.36,metalness:.18,envMap:studioEnv});
  const beamInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), trim, beamBoxes.length);
  const dObj = new THREE.Object3D();
  beamBoxes.forEach(([p, s, r], i) => {
    dObj.position.set(p[0], p[1], p[2]);
    dObj.rotation.set(r[0], r[1], r[2]);
    dObj.scale.set(s[0], s[1], s[2]);
    dObj.updateMatrix();
    beamInst.setMatrixAt(i, dObj.matrix);
  });
  beamInst.instanceMatrix.needsUpdate = true;
  grp.add(beamInst);

  // Sloped Wooden Ceiling Planks (warm sunlit honey-walnut timber roof — NEVER pitch black!)
  const ceilRight = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.0), ceilingPlankMat);
  ceilRight.rotation.x = Math.PI / 2 - 0.30;
  ceilRight.position.set(8.3, 3.12, 2.65);
  grp.add(ceilRight);
  // The awning ends in a row of half circles. Shared indexed geometry
  // extends up behind the ceiling to avoid cracks in the roofline.
  const skirt=new THREE.PlaneGeometry(1,1,16,6);
  const pts=skirt.attributes.position;
  for(let i=0;i<pts.count;i++){
    const u=pts.getX(i),v=pts.getY(i)+.5;
    pts.setXYZ(i,u*.362,.68*v-(1-v)*Math.sqrt(.25-u*u)*.34,.068*Math.cos(u*3.1)-.18*v);
  }
  skirt.computeVertexNormals();
  const awning=new THREE.InstancedMesh(skirt,new THREE.MeshStandardMaterial({roughness:.43,envMap:studioEnv}),31);
  for(let i=0;i<31;i++){
    dObj.rotation.set(0,0,0);
    dObj.scale.setScalar(1);
    dObj.position.set(.2+i*.36,2.67,1.83);
    dObj.updateMatrix();
    awning.setMatrixAt(i,dObj.matrix);
    awning.setColorAt(i,new THREE.Color(i%2?0xff4161:0xfff3bb));
  }
  grp.add(awning);

  const ceilLeft = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 4.0), ceilingPlankMat);
  ceilLeft.rotation.x = Math.PI / 2 - 0.30;
  ceilLeft.position.set(1.5, 3.12, 2.65);
  grp.add(ceilLeft);

  // Bright Angled Skylight Window overhead (x = 3.1..5.5) with dark-walnut muntin grid!
  const skyGroup = new THREE.Group();
  skyGroup.position.set(4.35, 3.065, 3.13);
  skyGroup.rotation.x = Math.PI / 2 - 0.30;
  const skyGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 2.20), skyPaneMat);
  skyGroup.add(skyGlass);
  const muntinGeo = new THREE.BoxGeometry(1, 1, 1);
  const muntinInst = new THREE.InstancedMesh(muntinGeo, trim, 7);
  [
    [[0, 0, 0.03], [2.42, 0.09, 0.08]],
    [[0, 1.08, 0.03], [2.42, 0.11, 0.09]],
    [[0, -1.08, 0.03], [2.42, 0.11, 0.09]],
    [[-0.78, 0, 0.03], [0.09, 2.22, 0.08]],
    [[ 0.78, 0, 0.03], [0.09, 2.22, 0.08]],
    [[-1.17,0,.03],[.09,2.22,.08]],[[1.17,0,.03],[.09,2.22,.08]]
  ].forEach(([p, s], i) => {
    dObj.position.set(p[0], p[1], p[2]); dObj.rotation.set(0, 0, 0); dObj.scale.set(s[0], s[1], s[2]); dObj.updateMatrix();
    muntinInst.setMatrixAt(i, dObj.matrix);
  });
  muntinInst.instanceMatrix.needsUpdate = true;
  skyGroup.add(muntinInst);
  grp.add(skyGroup);

  // Soft Feathered Radial Sunbeam Haze from Skylight (zero hard rectangular edges!)
  const beamCv = document.createElement('canvas'); beamCv.width = 256; beamCv.height = 256;
  {
    const g = beamCv.getContext('2d');
    const gr = g.createRadialGradient(128, 72, 16, 128, 128, 124);
    gr.addColorStop(0, 'rgba(255, 248, 224, 0.20)');
    gr.addColorStop(0.55, 'rgba(255, 240, 200, 0.08)');
    gr.addColorStop(1, 'rgba(255, 240, 200, 0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
  const sunBeamTex = new THREE.CanvasTexture(beamCv); sunBeamTex.colorSpace = THREE.SRGBColorSpace;
  const sunBeamMat = new THREE.MeshBasicMaterial({
    map: sunBeamTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const sunBeam = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.2), sunBeamMat);
  sunBeam.position.set(4.55, 2.05, 2.75);
  grp.add(sunBeam);

  // Subtle decorative pastel candy-cane accent stripes on far left wall (matching reference top-left corner)
  const candyAccentMat = new THREE.MeshStandardMaterial({
    map: tex.peppermintColor, roughness: 0.30, metalness: 0.04, envMap: studioEnv, envMapIntensity: 0.85
  });
  pbrMats.push(candyAccentMat);
  const leftPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.55, 16), candyAccentMat);
  leftPole.position.set(1.15, 1.28, 1.38);
  grp.add(leftPole);

  // Woven Cream Braided Linen Rugs under Orange Cat & Wizard Cat (textured — NOT sterile white discs!)
  const rugMat = new THREE.MeshStandardMaterial({ map: tex.rugColor, roughness: 0.90, metalness: 0.0, envMap: studioEnv, envMapIntensity: 0.35 });
  pbrMats.push(rugMat);
  const catRug = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.022, 28), rugMat);
  catRug.position.set(7.72, 0.011, 4.66);
  grp.add(catRug);
  const wizRug = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 0.020, 24), rugMat);
  wizRug.position.set(2.74, 0.010, 2.28);
  grp.add(wizRug);

  // Cozy Dark-Walnut Löfbergs Coffee Bar Counter on Far Right (x = 9.35, clear of Boss Boiler & Orange Cat!)
  const cafeGroup = new THREE.Group();
  cafeGroup.position.set(9.45, 0, 3.35);
  cafeGroup.rotation.y = -0.52;
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.78, 0.68), walnutMat);
  counterBase.position.y = 0.39;
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 0.78), walnutDarkMat);
  counterTop.position.y = 0.80;
  const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(1.53, 0.025, 0.79), brassMat);
  brassTrim.position.y = 0.75;
  cafeGroup.add(counterBase, counterTop, brassTrim);
  grp.add(cafeGroup);

  let panorama=null;
  const rooms=[floorMat,walnutMat,leftWallMat,ceilingPlankMat], base=rooms.map(m=>m.color.clone());
  return {
    setRealm(world){
      if(panorama)panorama.dispose();
      panorama=null;
      stoneMat.map=view;
      rooms.forEach((m,i)=>m.color.copy(base[i]));
      if(!world)return;
      const path=new URL('../../../assets/club/textures/realm'+world.id+'.webp',import.meta.url);
      panorama=new THREE.TextureLoader().load(path.href,texture=>{
        if(panorama===texture)stoneMat.map=texture;
      });
      panorama.colorSpace=THREE.SRGBColorSpace;
      floorMat.color.set(['#fff9cf','#b1eeff','#ffbf9d','#ffec93','#ffcee6','#98efff'][world.id]);
      walnutMat.color.lerp(new THREE.Color(world.mid),.55);
      leftWallMat.color.set(world.rim);
      ceilingPlankMat.color.set(world.mid);
    },
    dispose(){panorama=null;view.dispose();},
    walnutMat, walnutDarkMat, brassMat, skyPaneMat, sunBeamMat, ceilingPlankMat,
    sunPoolDecal, aqBounceDecal, portalBounceDecal, bossBounceDecal, cafeGroup
  };
}

// =================================================================================================
// HERO 1: CURVED-GLASS LIVING AQUARIUM ON ORNATE DARK-WALNUT CABINET + OVERHEAD CANDY HOPPER
// =================================================================================================
export function buildAquariumHero(THREE, scene, tex, studioEnv, clubBase, pbrMats, registerClickable) {
  const aqGroup = new THREE.Group();
  aqGroup.position.set(4.52, 0.0, 1.72);
  scene.add(aqGroup);

  const AQ_W = 1.62, AQ_H = 0.96, AQ_BASE_Y = 0.48, AQ_D = 0.46;
  const walnutMat = new THREE.MeshStandardMaterial({
    map: tex.walnutColor, roughness: 0.44, metalness: 0.06, envMap: studioEnv, envMapIntensity: 0.85
  });
  const walnutTrimMat = new THREE.MeshStandardMaterial({
    map: tex.walnutColor, color: 0x7c5436, roughness: 0.38, metalness: 0.10, envMap: studioEnv, envMapIntensity: 0.95
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: tex.brassColor, roughness: 0.30, metalness: 0.74, envMap: studioEnv, envMapIntensity: 1.35
  });
  pbrMats.push(walnutMat, walnutTrimMat, brassMat);

  // 1. Ornate Dark-Walnut Cabinet Stand with recessed beveled panels & brushed-brass knobs (InstancedMesh!)
  const cabParts = [
    ...[-1,1].flatMap(s=>[
      ...[-1,1].map(d=>[[s*.37+d*.294,AQ_BASE_Y*.53,.265],[.034,.32,.034]]),
      ...[-1,1].map(d=>[[s*.37,AQ_BASE_Y*.53+d*.15,.265],[.59,.033,.034]])
    ]),
    [[0, AQ_BASE_Y * 0.5, 0.02], [AQ_W + 0.08, AQ_BASE_Y, AQ_D]],                   // main body
    [[0, 0.045, 0.04], [AQ_W + 0.14, 0.09, AQ_D + 0.06]],                            // sculpted plinth base
    [[0, AQ_BASE_Y + 0.015, 0.05], [AQ_W + 0.16, 0.065, AQ_D + 0.10]],               // curved cabinet ledge
    [[-0.36, AQ_BASE_Y * 0.52, AQ_D * 0.5 + 0.022], [0.58, 0.28, 0.028]],            // left cabinet door panel
    [[ 0.36, AQ_BASE_Y * 0.52, AQ_D * 0.5 + 0.022], [0.58, 0.28, 0.028]],            // right cabinet door panel
    // Top ornate walnut hood cornice
    [[0, AQ_BASE_Y + AQ_H + 0.055, 0.04], [AQ_W + 0.14, 0.11, AQ_D + 0.08]],
    [[0, AQ_BASE_Y + AQ_H + 0.125, 0.03], [AQ_W + 0.06, 0.045, AQ_D + 0.02]]
  ];
  const cabInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), walnutMat, cabParts.length);
  const d = new THREE.Object3D();
  cabParts.forEach(([p, s], i) => {
    d.position.set(p[0], p[1], p[2]); d.scale.set(s[0], s[1], s[2]); d.updateMatrix();
    cabInst.setMatrixAt(i, d.matrix);
  });
  cabInst.instanceMatrix.needsUpdate = true;
  aqGroup.add(cabInst);
  const carving=new THREE.Mesh(new THREE.PlaneGeometry(1.50,.36),
    new THREE.MeshBasicMaterial({map:tex.doors,alphaTest:.5,toneMapped:false}));
  carving.position.set(0,.27,.287);
  aqGroup.add(carving);

  // Rounded corner columns on cabinet + aquarium side mullions + brass knobs
  for (const s of [-1, 1]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, AQ_BASE_Y + 0.03, 14), walnutTrimMat);
    col.position.set(s * (AQ_W * 0.5 + 0.02), AQ_BASE_Y * 0.5, AQ_D * 0.44);
    aqGroup.add(col);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), brassMat);
    knob.position.set(s * 0.12, AQ_BASE_Y * 0.52, AQ_D * 0.5 + 0.074);
    aqGroup.add(knob);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, AQ_H + 0.02, 12), walnutTrimMat);
    post.position.set(s * (AQ_W * 0.5 + 0.01), AQ_BASE_Y + AQ_H * 0.5, AQ_D * 0.34);
    aqGroup.add(post);
  }

  for (const y of [AQ_BASE_Y+.015, AQ_BASE_Y+AQ_H+.063]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(AQ_W+.09,.018,.02),brassMat);
    rail.position.set(0,y,.327); aqGroup.add(rail);
    for(let i=-6;i<=6;i++){
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(.014,6,4),brassMat);
      bolt.position.set(i*.132,y,.344); aqGroup.add(bolt);
    }
  }
  // 2. Deep Volumetric-Feel Underwater Interior with Animated Caustic Sunbeams Shader
  const waterBackMat = new THREE.ShaderMaterial({
    uniforms: { uReef:{value:tex.reef},uTime: { value: 0 }, uExcite: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uReef; uniform float uTime; uniform float uExcite;
      varying vec2 vUv;
      void main() {
        vec3 topCol  = vec3(0.32, 0.86, 0.94);
        vec3 midCol  = vec3(0.10, 0.58, 0.76);
        vec3 deepCol = vec3(0.05, 0.34, 0.50);
        vec3 col = mix(deepCol, midCol, smoothstep(0.08, 0.52, vUv.y));
        col = mix(col, topCol, smoothstep(0.50, 0.98, vUv.y));
        // Drifting underwater skylight caustic shafts
        float ray1 = sin((vUv.x * 11.0 - vUv.y * 3.2) + uTime * 0.85) * 0.5 + 0.5;
        float ray2 = sin((vUv.x * 18.0 - vUv.y * 4.6) - uTime * 0.62) * 0.5 + 0.5;
        float rays = pow(ray1 * 0.6 + ray2 * 0.4, 2.4) * smoothstep(0.12, 0.96, vUv.y);
        col += vec3(0.45, 0.92, 0.98) * rays * (0.28 + uExcite * 0.14);
        // Subtle water surface bright meniscus line at top
        float surf = smoothstep(0.92, 0.98, vUv.y);
        col = mix(col, vec3(0.76, 0.98, 1.0), surf * 0.52);
        // Warm sandy seabed floor gradient along bottom 13%
        float sand = smoothstep(0.16, 0.08, vUv.y);
        col = mix(col, vec3(0.76, 0.68, 0.52), sand);
        vec4 reef=texture2D(uReef,vUv);
        col=mix(col,pow(reef.rgb,vec3(.4545)) + rays*.18,reef.a*.92);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const aqBack = new THREE.Mesh(new THREE.PlaneGeometry(AQ_W - 0.02, AQ_H), waterBackMat);
  aqBack.position.set(0, AQ_BASE_Y + AQ_H * 0.5, -0.14);
  aqGroup.add(aqBack);

  // 3D Sculpted Sandy Seabed + Colorful Coral Reef & Swaying Kelp inside the tank!
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd7c59d, roughness: 0.92, metalness: 0.0, envMap: studioEnv, envMapIntensity: 0.35 });
  const seabed = new THREE.Mesh(new THREE.BoxGeometry(AQ_W - 0.06, 0.07, AQ_D * 0.72), sandMat);
  seabed.position.set(0, AQ_BASE_Y + 0.04, 0.02);
  aqGroup.add(seabed);

  // 3. Curved Front Glass Pane (True 3D Cylinder arc bulging gently forward toward room!)
  const curveR = 2.65;
  const arcSpan = AQ_W / curveR;
  const curvedGlassGeo = new THREE.CylinderGeometry(curveR, curveR, AQ_H - 0.01, 24, 1, true, -arcSpan * 0.5, arcSpan);
  const curvedGlassMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv; varying vec3 vNormal; varying vec3 vView;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.6);
        // Diagonal glossy studio glass reflection streaks
        float spec1 = smoothstep(0.14, 0.16, vUv.x + vUv.y * 0.22) * smoothstep(0.24, 0.21, vUv.x + vUv.y * 0.22);
        float spec2 = smoothstep(0.78, 0.80, vUv.x - vUv.y * 0.16) * smoothstep(0.84, 0.82, vUv.x - vUv.y * 0.16);
        float edgeRim = smoothstep(0.46, 0.50, abs(vUv.x - 0.5)) * 0.55;
        vec3 col = vec3(0.84, 0.97, 1.0);
        float a = clamp(0.06 + fres * 0.34 + spec1 * 0.18 + spec2 * 0.12 + edgeRim * 0.32, 0.0, 0.52);
        gl_FragColor = vec4(col, a);
      }
    `
  });
  const aqGlass = new THREE.Mesh(curvedGlassGeo, curvedGlassMat);
  aqGlass.position.set(0, AQ_BASE_Y + AQ_H * 0.5, AQ_D * 0.40 - curveR + 0.08);
  aqGlass.renderOrder = 6;
  aqGlass.userData.rgKind = 'aquarium';
  aqGroup.add(aqGlass);

  // 4. Overhead Glass Candy Hopper & Curved Brass Feeder Track linking physically into the Aquarium Lid!
  {
    const hop = new THREE.Group();
    hop.position.set(-AQ_W * 0.42, AQ_BASE_Y + AQ_H + 0.14, 0.10);
    const hopGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.08, 0.24, 16),
      new THREE.MeshStandardMaterial({ color: 0xdff6ff, roughness: 0.14, metalness: 0.05, transparent: true, opacity: 0.56, envMap: studioEnv })
    );
    hopGlass.position.y = 0.22;
    const hopRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 18), brassMat);
    hopRim.rotation.x = Math.PI / 2; hopRim.position.y = 0.34;
    const hopCollar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.11, 0.18), brassMat);
    hopCollar.position.y = 0.06;
    // Curved brass feeder track physically channeling candies from hopper into aquarium top hood!
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.06, 0.06, 0.02),
      new THREE.Vector3(0.24, 0.05, 0.04),
      new THREE.Vector3(0.38, -0.04, 0.05)
    ]);
    const feederTrack = new THREE.Mesh(new THREE.TubeGeometry(railCurve, 12, 0.036, 8, false), brassMat);
    const candCol = [0xff4b6e, 0xffd23f, 0x3ec878, 0x3ea8ff, 0xff8c2e];
    const miniInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.22, envMap: studioEnv }), 12);
    for (let i = 0; i < 10; i++) {
      const a = i * 1.9;
      d.position.set(Math.cos(a) * 0.055, 0.15 + (i % 3) * 0.042, Math.sin(a) * 0.055);
      d.rotation.set(0, 0, 0); d.scale.set(1.1, 0.85, 1.0); d.updateMatrix();
      miniInst.setMatrixAt(i, d.matrix);
      miniInst.setColorAt(i, new THREE.Color(candCol[i % candCol.length]));
    }
    // 2 candies visibly rolling down the curved brass feeder chute!
    [[0.18, 0.08, 0.04], [0.30, 0.03, 0.05]].forEach(([cx, cy, cz], k) => {
      d.position.set(cx, cy, cz); d.scale.set(1.0, 0.85, 1.0); d.updateMatrix();
      miniInst.setMatrixAt(10 + k, d.matrix);
      miniInst.setColorAt(10 + k, new THREE.Color(candCol[(k + 2) % candCol.length]));
    });
    miniInst.instanceMatrix.needsUpdate = true;
    if (miniInst.instanceColor) miniInst.instanceColor.needsUpdate = true;
    hop.add(hopGlass, hopRim, hopCollar, feederTrack, miniInst);
    aqGroup.add(hop);
  }

  // 5. Ornate Dark-Walnut & Matte-Brass Header Plaque ("ZIVJU BAROŠANA" + "0 / 5 🐟")
  const aqHeaderCv = document.createElement('canvas'); aqHeaderCv.width = 768; aqHeaderCv.height = 148;
  const aqHeaderCtx = aqHeaderCv.getContext('2d');
  const aqHeaderTex = new THREE.CanvasTexture(aqHeaderCv);
  aqHeaderTex.colorSpace = THREE.SRGBColorSpace;
  aqHeaderTex.anisotropy = 8;
  const aqHeaderMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.44, 0.31),
    new THREE.MeshBasicMaterial({ map: aqHeaderTex, transparent: true, toneMapped: false })
  );
  aqHeaderMesh.position.set(0, .28, AQ_D*.5+.12);
  aqGroup.add(aqHeaderMesh);

  const aqState = { fed: 0, goal: 5, excite: 0, goldenKoiUnlocked: false };
  function repaintHeader() {
    const g = aqHeaderCtx;
    g.clearRect(0, 0, 768, 148);
    // Dark walnut plaque with beveled matte-brass outer border
    const bg = g.createLinearGradient(0, 8, 0, 140);
    bg.addColorStop(0, '#149ee7'); bg.addColorStop(0.5, '#0774bc'); bg.addColorStop(1, '#015690');
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(10, 10, 748, 128, 22); g.fill();
    g.strokeStyle = '#d4aa62'; g.lineWidth = 7; g.stroke();
    g.strokeStyle = 'rgba(255, 236, 194, 0.45)'; g.lineWidth = 2;
    g.beginPath(); g.roundRect(18, 18, 732, 112, 16); g.stroke();

    const done = aqState.fed >= aqState.goal;
    g.fillStyle = done ? '#b5ffbe' : '#fff6e4';
    g.font = '900 42px "Space Grotesk", Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(done ? 'ZIVIS PAĒDUŠAS! ✨' : 'ZIVJU BAROŠANA', 384, 48);

    const bx = 96, by = 82, bw = 576, bh = 44;
    g.fillStyle = '#142430';
    g.beginPath(); g.roundRect(bx, by, bw, bh, 22); g.fill();
    g.strokeStyle = '#d4aa62'; g.lineWidth = 4; g.stroke();
    const f = Math.max(0, Math.min(1, aqState.fed / Math.max(1, aqState.goal)));
    if (f > 0) {
      const bar = g.createLinearGradient(bx, 0, bx + bw, 0);
      bar.addColorStop(0, '#36ccf0'); bar.addColorStop(0.65, '#4ae8b0'); bar.addColorStop(1, '#ffe26a');
      g.fillStyle = bar;
      g.beginPath(); g.roundRect(bx + 4, by + 4, Math.max(28, (bw - 8) * f), bh - 8, 18); g.fill();
    }
    g.fillStyle = '#ffffff';
    g.font = '900 30px "Space Grotesk", Inter, sans-serif';
    g.fillText(`${aqState.fed} / ${aqState.goal} 🐟`, 384, by + bh * 0.5 + 1);
    aqHeaderTex.needsUpdate = true;
  }
  repaintHeader();

  // 6. 8 HD Pixar Tropical Fish + Unlockable Permanent Golden Royal Koi (1 draw call InstancedMesh!)
  const fishAtlasTex = new THREE.TextureLoader().load(`${clubBase}fish_atlas.webp`);
  fishAtlasTex.colorSpace = THREE.SRGBColorSpace;
  const FISH_MAX = 9; // 8 normal + slot 8 = permanent Golden Royal Koi reward!
  const fishGeoInst = new THREE.PlaneGeometry(0.28, 0.28);
  const fishSlotArr = new Float32Array(FISH_MAX);
  const fishFlipArr = new Float32Array(FISH_MAX);
  const fishGoldArr = new Float32Array(FISH_MAX);
  for (let i = 0; i < FISH_MAX; i++) {
    fishSlotArr[i] = i === 8 ? 0 : (i % 4);
    fishFlipArr[i] = 1;
    fishGoldArr[i] = i === 8 ? 1.0 : 0.0;
  }
  fishGeoInst.setAttribute('aSlot', new THREE.InstancedBufferAttribute(fishSlotArr, 1));
  fishGeoInst.setAttribute('aFlip', new THREE.InstancedBufferAttribute(fishFlipArr, 1));
  fishGeoInst.setAttribute('aGold', new THREE.InstancedBufferAttribute(fishGoldArr, 1));

  const fishAtlasMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uMap: { value: fishAtlasTex }, uTime: { value: 0 } },
    vertexShader: `
      attribute float aSlot; attribute float aFlip; attribute float aGold;
      varying vec2 vUv; varying float vGold;
      void main() {
        float u = mix(uv.x, 1.0 - uv.x, step(aFlip, 0.0));
        vUv = vec2((aSlot + u) * 0.25, uv.y);
        vGold = aGold;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uTime;
      varying vec2 vUv; varying float vGold;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.08) discard;
        if (vGold > 0.5) {
          float sh = 0.85 + 0.25 * sin(uTime * 5.0 + vUv.x * 16.0);
          c.rgb = mix(c.rgb, vec3(1.0, 0.86, 0.28) * sh, 0.52);
        }
        gl_FragColor = c;
      }
    `
  });
  const fishInst = new THREE.InstancedMesh(fishGeoInst, fishAtlasMat, FISH_MAX);
  fishInst.renderOrder = 4;
  aqGroup.add(fishInst);

  // Stateful autonomous fish agents (swim smoothly + steer directly toward falling food pellets!)
  const fishSims = Array.from({ length: FISH_MAX }, (_, i) => ({
    x: -0.5 + (i % 5) * 0.24,
    y: AQ_BASE_Y + 0.26 + (i % 4) * 0.18,
    z: -0.05 + (i % 3) * 0.055,
    vx: (i % 2 ? 1 : -1) * (0.28 + (i % 3) * 0.08),
    vy: 0,
    phase: i * 1.31,
    laneY: AQ_BASE_Y + 0.26 + (i % 4) * 0.17,
    sz: i === 8 ? 1.15 : (0.82 + (i % 3) * 0.14),
    facing: 1,
    happyTimer: 0
  }));

  // The fish approaches the paw, then flees before contact. Use simulation
  // time so a hidden tab never catches up with a burst of splashes.
  const chase={time:0,track:0,reach:0,side:1,attempts:0};
  const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function lure(dt,burst){
    chase.time+=dt;
    const prev=chase.reach;
    if(chase.time>3.7+.35*chase.side){
      chase.time=0;chase.side*=-1;
    }
    const t=chase.time;
    chase.reach=ease((t-1.42)/.24)*(1-ease((t-1.77)/.46));
    const fs=fishSims[2];
    chase.track=Math.max(-1,Math.min(1,(fs.x-.12)*2.7));
    if(prev<.76 && chase.reach>=.76){
      fs.vx=-1.85;fs.vy=-1.24;fs.happyTimer=.44;
      chase.attempts++;
      burst?.(4.86,1.43,2.1,'cyan',6,.44);
    }
  }

  // 7. Animated 3D Falling Fish Food Pellets & Rising Bubbles inside the Aquarium!
  const MAX_PELLETS = 14;
  const pelletInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.026, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0xffc845, emissive: 0x553000, roughness: 0.28, envMap: studioEnv }),
    MAX_PELLETS
  );
  pelletInst.count = 0;
  pelletInst.renderOrder = 5;
  aqGroup.add(pelletInst);
  const pellets = []; // { x, y, z, vy, life }

  function dropFood(count = 2) {
    aqState.excite = Math.max(aqState.excite, 2.2);
    for (let i = 0; i < count; i++) {
      if (pellets.length >= MAX_PELLETS) pellets.shift();
      pellets.push({
        x: (Math.random() - 0.5) * (AQ_W - 0.45),
        y: AQ_BASE_Y + AQ_H - 0.08 + i * 0.04,
        z: 0.02 + (Math.random() - 0.5) * 0.08,
        vy: -0.34 - Math.random() * 0.12,
        life: 3.5
      });
    }
  }

  function update(nowS, dt, spawnFxBurst) {
    waterBackMat.uniforms.uTime.value = nowS;
    waterBackMat.uniforms.uExcite.value = aqState.excite;
    curvedGlassMat.uniforms.uTime.value = nowS;
    fishAtlasMat.uniforms.uTime.value = nowS;
    aqState.excite = Math.max(0, aqState.excite - dt);

    // Update falling food pellets
    let pCnt = 0;
    for (let i = pellets.length - 1; i >= 0; i--) {
      const p = pellets[i];
      p.life -= dt;
      p.y += p.vy * dt;
      p.x += Math.sin(nowS * 5 + i) * 0.04 * dt;
      if (p.y < AQ_BASE_Y + 0.10) { p.y = AQ_BASE_Y + 0.10; p.vy = 0; }
      if (p.life <= 0) { pellets.splice(i, 1); continue; }
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(0, 0, 0);
      d.scale.setScalar(1.0);
      d.updateMatrix();
      pelletInst.setMatrixAt(pCnt++, d.matrix);
    }
    pelletInst.count = pCnt;
    pelletInst.instanceMatrix.needsUpdate = true;

    // Autonomous fish steering: seek nearest falling food pellet -> eat it -> splash bubbles!
    lure(dt,spawnFxBurst);
    const activeFish = aqState.goldenKoiUnlocked ? 9 : 8;
    fishInst.count = activeFish;
    const halfW = AQ_W * 0.42;
    for (let i = 0; i < activeFish; i++) {
      const fs = fishSims[i];
      fs.happyTimer = Math.max(0, fs.happyTimer - dt);

      // Find closest pellet
      let targetP = null, bestDist = 0.85, bestIdx = -1;
      for (let j = 0; j < pellets.length; j++) {
        const p = pellets[j];
        const dist = Math.hypot(p.x - fs.x, p.y - fs.y);
        if (dist < bestDist) { bestDist = dist; targetP = p; bestIdx = j; }
      }

      if(i===2 && chase.time<2.1){
        if(chase.time<1.6){
          const dx=.34+.055*chase.side-fs.x;
          const dy=1.28-fs.y;
          fs.vx+= (dx*3.9-fs.vx)*Math.min(1,dt*9);
          fs.vy+= (dy*3.9-fs.vy)*Math.min(1,dt*9);
        }else{
          fs.vx*=Math.exp(-dt*2);fs.vy*=Math.exp(-dt*3);
        }
      } else if (targetP) {
        const dx = targetP.x - fs.x, dy = targetP.y - fs.y;
        const len = Math.max(0.01, Math.hypot(dx, dy));
        const chaseSpd = 0.92;
        fs.vx += ((dx / len) * chaseSpd - fs.vx) * Math.min(1, dt * 6.5);
        fs.vy += ((dy / len) * chaseSpd - fs.vy) * Math.min(1, dt * 6.5);
        if (len < 0.10) {
          pellets.splice(bestIdx, 1);
          fs.happyTimer = 1.2;
          spawnFxBurst?.(aqGroup.position.x + fs.x, fs.y + 0.06, aqGroup.position.z + 0.12, 'cyan', 3, 0.25);
        }
      } else {
        // Calm cruising patrol with organic vertical drift
        const cruiseDir = fs.vx >= 0 ? 1 : -1;
        const wantVx = cruiseDir * (0.26 + (i % 3) * 0.08 + aqState.excite * 0.18);
        const wantVy = (fs.laneY + Math.sin(nowS * 1.4 + fs.phase) * 0.09 - fs.y) * 2.2;
        fs.vx += (wantVx - fs.vx) * Math.min(1, dt * 2.8);
        fs.vy += (wantVy - fs.vy) * Math.min(1, dt * 3.0);
      }

      fs.x += fs.vx * dt;
      fs.y += fs.vy * dt;
      if (fs.x > halfW) { fs.x = halfW; fs.vx = -Math.abs(fs.vx); }
      if (fs.x < -halfW) { fs.x = -halfW; fs.vx = Math.abs(fs.vx); }
      fs.y = Math.max(AQ_BASE_Y + 0.18, Math.min(AQ_BASE_Y + AQ_H - 0.14, fs.y));
      if (Math.abs(fs.vx) > 0.03) fs.facing = fs.vx >= 0 ? 1 : -1;
      fishFlipArr[i] = fs.facing;

      const tail = 1.0 + Math.sin(nowS * (targetP ? 14 : 7.5) + fs.phase) * 0.06;
      const pitch = Math.max(-0.32, Math.min(0.32, fs.vy * 0.45 * fs.facing));
      d.position.set(fs.x, fs.y, fs.z);
      d.rotation.set(0, 0, pitch + (fs.happyTimer > 0 ? Math.sin(nowS * 18) * 0.14 : 0));
      d.scale.set(fs.sz * tail, fs.sz * (fs.happyTimer > 0 ? 1.12 : 1.0), 1);
      d.updateMatrix();
      fishInst.setMatrixAt(i, d.matrix);
    }
    fishInst.instanceMatrix.needsUpdate = true;
    fishGeoInst.attributes.aFlip.needsUpdate = true;
  }

  packRigid(THREE, aqGroup, [walnutMat, walnutTrimMat, brassMat]);
  registerClickable(aqGroup, 'aquarium');
  return {
    sign:aqHeaderMesh,chase,
    group: aqGroup,
    state: aqState,
    repaintHeader,
    dropFood,
    update,
    topPos: new THREE.Vector3(aqGroup.position.x, AQ_BASE_Y + AQ_H - 0.06, aqGroup.position.z + 0.06)
  };
}

// =================================================================================================
// HERO 2: SCULPTED PEPPERMINT & STONE PORTAL ARCH WITH HANGING BRASS LANTERNS & GALAXY VORTEX
// =================================================================================================
export function buildPortalArchHero(THREE, scene, tex, studioEnv, pbrMats, makeGlowTex, registerClickable) {
  const grp = new THREE.Group();
  grp.position.set(6.18, 0.0, 1.56);
  scene.add(grp);

  const stoneArchMat = new THREE.MeshStandardMaterial({
    color: 0xf1dfd2, roughness: 0.72, metalness: 0.04, envMap: studioEnv, envMapIntensity: 0.55
  });
  const blushStoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6b5ac, roughness: 0.68, metalness: 0.04, envMap: studioEnv, envMapIntensity: 0.58
  });
  const pepperMat = new THREE.MeshStandardMaterial({
    map: tex.peppermintColor, roughness: 0.24, metalness: 0.05, envMap: studioEnv, envMapIntensity: 1.05
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x4b3424, roughness: 0.42, metalness: 0.65, envMap: studioEnv, envMapIntensity: 0.9
  });
  const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffdc8a, toneMapped: false });
  pbrMats.push(stoneArchMat, blushStoneMat, pepperMat, ironMat);

  // 1. Twin Peppermint Spiral Columns with cream stone plinth bases & capitals
  const colX = 0.56, colH = 1.02;
  for (const s of [-1, 1]) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.26), stoneArchMat);
    plinth.position.set(s * colX, 0.07, 0.06);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.094, colH, 18), pepperMat);
    col.position.set(s * colX, 0.14 + colH * 0.5, 0.06);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.26), stoneArchMat);
    cap.position.set(s * colX, 0.14 + colH + 0.04, 0.06);
    grp.add(plinth, col, cap);
  }

  // 2. Sculpted Segmented Sandstone Keystone Arch batched into 1 InstancedMesh (9 -> 1 draw call!)
  const archR = colX;
  const archCenterY = 0.14 + colH + 0.06;
  const segCount = 9;
  const archMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.70, metalness: 0.04, envMap: studioEnv, envMapIntensity: 0.55 });
  pbrMats.push(archMat);
  const cut = new THREE.Shape();
  cut.moveTo(-.076,-.084); cut.lineTo(.076,-.084); cut.lineTo(.105,.084); cut.lineTo(-.105,.084); cut.closePath();
  const wedge = new THREE.ExtrudeGeometry(cut,{depth:.188,bevelSize:.011,bevelThickness:.018,bevelSegments:3});
  wedge.translate(0,0,-.094);
  const archInst = new THREE.InstancedMesh(wedge, archMat, segCount);
  const ad = new THREE.Object3D();
  const cBlush = new THREE.Color(0xe37e6e), cCream = new THREE.Color(0xf1dfd2);
  for (let i = 0; i < segCount; i++) {
    const a = Math.PI - ((i + 0.5) / segCount) * Math.PI;
    ad.position.set(Math.cos(a) * archR, archCenterY + Math.sin(a) * archR, 0.06);
    ad.rotation.set(0, 0, a - Math.PI * 0.5);
    ad.scale.setScalar(1);
    ad.updateMatrix();
    archInst.setMatrixAt(i, ad.matrix);
    archInst.setColorAt(i, i % 2 === 0 ? cBlush : cCream);
  }
  archInst.instanceMatrix.needsUpdate = true;
  if (archInst.instanceColor) archInst.instanceColor.needsUpdate = true;
  grp.add(archInst);

  // 3. Curved Walnut & Brass "PORTĀLS" Plaque mounted cleanly at the crown of the Arch
  const signCv = document.createElement('canvas'); signCv.width = 512; signCv.height = 128;
  let shown=-1;
  function setCharge(charge){
    if(charge===shown)return;
    shown=charge;
    const g = signCv.getContext('2d');
    g.clearRect(0,0,512,128);
    const bg = g.createLinearGradient(0, 12, 0, 116);
    bg.addColorStop(0, '#069bba'); bg.addColorStop(1, '#065190');
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(22, 16, 468, 96, 44); g.fill();
    g.strokeStyle = '#d9b168'; g.lineWidth = 7; g.stroke();
    g.fillStyle = '#fff5e0';
    g.font = '900 54px "Space Grotesk", Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`⚡ ${charge}/15`, 256, 66);
    signTex.needsUpdate=true;
  }
  const signTex = new THREE.CanvasTexture(signCv); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 8;
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.21),
    new THREE.MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false })
  );
  signMesh.position.set(0, archCenterY + archR + 0.08, 0.22);
  grp.add(signMesh);

  // 4. Symmetrical Wrought-Iron & Warm-Amber Hanging Lanterns flanking the Arch (ZERO overlap with sign or neighbors!)
  const lanterns = [];
  for (const s of [-1, 1]) {
    const lan = new THREE.Group();
    lan.position.set(s * 0.72, 2.02, 0.14);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.48, 6), ironMat);
    chain.position.y = 0.34;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.08, 6), ironMat);
    cap.position.y = 0.08;
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.050, 0.14, 6), lanternGlowMat);
    glass.position.y = -0.02;
    const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.030, 0.04, 6), ironMat);
    bot.position.y = -0.10;
    lan.add(chain, cap, glass, bot);
    packRigid(THREE, lan, [ironMat]);
    grp.add(lan);
    lanterns.push(lan);
  }

  // 5. Luminous Deep Violet-Blue Swirling Galaxy Vortex inside the Arch
  const portalMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uNebula:{value:tex.galaxy}, uTime: { value: 0 }, uPulse: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D uNebula; uniform float uTime; uniform float uPulse; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float angle = -.19*uTime + .28*uPulse + .04*sin(8.*r-uTime);
        mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        vec3 col=texture2D(uNebula, .5 + spin*p*.495).rgb;
        float rim = 1. - smoothstep(.96,1.,r);
        col+=vec3(.36,.6,1.)*(pow(r,9.)+.36*uPulse);
        gl_FragColor = vec4(col, rim);
      }
    `
  });
  const vortexY = 0.85;
  portalMat.forceSinglePass = true;
  const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(0.52, 48), portalMat);
  portalDisc.scale.set(1.0, 1.66, 1);
  portalDisc.position.set(0, vortexY, 0.02);
  portalDisc.renderOrder = 3;
  grp.add(portalDisc);

  const haloMat = new THREE.MeshBasicMaterial({
    map: makeGlowTex(THREE, '#d5b0ff', 'rgba(72, 165, 255, 0.55)'),
    transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const portalHalo = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.72), haloMat);
  portalHalo.position.set(0, vortexY, -0.02);
  grp.add(portalHalo);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xaef6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const portalFlashRing = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.30, 32), ringMat);
  portalFlashRing.position.set(0, vortexY, 0.08);
  grp.add(portalFlashRing);

  packRigid(THREE, grp, [pepperMat, stoneArchMat, ironMat]);
  registerClickable(grp, 'portal');
  return {
    group: grp,
    portalMat,setCharge,
    ringMat,
    portalFlashRing,
    lanterns,
    eyeWorld: new THREE.Vector3(grp.position.x, vortexY, grp.position.z + 0.08)
  };
}

// =================================================================================================
// HERO 3: RIVETED BRASS & STEEL COFFEE BOSS BOILER + LIVE ANALOG GAUGE + INTERACTIVE VALVE + 3D BOSS
// =================================================================================================
export function buildBossBoilerHero(THREE, scene, tex, studioEnv, pbrMats, registerClickable, addHitBox) {
  const grp = new THREE.Group();
  const BASE_POS = new THREE.Vector3(7.68, 0.02, 1.84);
  grp.position.copy(BASE_POS);
  grp.rotation.y = -0.20;
  scene.add(grp);

  const W = 1.24, H = 1.42, D = 0.44;
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x5c6670, roughness: 0.42, metalness: 0.62, envMap: studioEnv, envMapIntensity: 1.05
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: tex.brassColor, roughness: 0.30, metalness: 0.76, envMap: studioEnv, envMapIntensity: 1.35
  });
  const copperPipeMat = new THREE.MeshStandardMaterial({
    color: 0xa87c3e, roughness: 0.34, metalness: 0.72, envMap: studioEnv, envMapIntensity: 1.25
  });
  const redValveMat = new THREE.MeshStandardMaterial({
    color: 0xc9352b, roughness: 0.30, metalness: 0.25, envMap: studioEnv, envMapIntensity: 1.0
  });
  pbrMats.push(gunmetalMat, brassMat, copperPipeMat, redValveMat);

  // 1. Heavy Sculpted Gunmetal-Steel & Matte-Brass Boiler Housing with Rounded Vertical Corners!
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.16, 0.12, D + 0.12), gunmetalMat);
  plinth.position.set(0, 0.06, 0);
  const backShell = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, H + 0.06, 0.045), gunmetalMat);
  backShell.position.set(0, H * 0.5 + 0.06, -D * 0.44);
  const topDome = new THREE.Mesh(new THREE.BoxGeometry(W + 0.10, 0.12, D + 0.06), gunmetalMat);
  topDome.position.set(0, H + 0.10, 0);
  grp.add(plinth, backShell, topDome);

  // Rounded Brass Side Pillars & Beveled Horizontal Bezel Bars
  for (const s of [-1, 1]) {
    const sideCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, H + 0.10, 14), brassMat);
    sideCyl.position.set(s * (W * 0.5 + 0.02), H * 0.5 + 0.06, D * 0.34);
    const sidePlate = new THREE.Mesh(new THREE.BoxGeometry(0.10, H + 0.08, D * 0.84), gunmetalMat);
    sidePlate.position.set(s * (W * 0.5 + 0.03), H * 0.5 + 0.06, -0.02);
    grp.add(sideCyl, sidePlate);
  }
  const topBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, W + 0.08, 12), brassMat);
  topBezel.rotation.z = Math.PI / 2;
  topBezel.position.set(0, H + 0.07, D * 0.64);
  const botBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, W + 0.08, 12), brassMat);
  botBezel.rotation.z = Math.PI / 2;
  botBezel.position.set(0, 0.12, D * 0.64);
  grp.add(topBezel, botBezel);

  // Instanced Bold Perimeter Brass Rivets around the entire Boiler Window (clearly readable at 960x500 & 1280x720!)
  const rivetPos = [];
  for (let i = 0; i < 7; i++) {
    const x = -W * 0.45 + (i / 6) * (W * 0.90);
    rivetPos.push([x, H + 0.07, D * 0.76], [x, 0.1, D * 0.76]);
  }
  for (let i = 1; i < 6; i++) {
    const y = 0.14 + (i / 6) * (H - 0.06);
    rivetPos.push([-W * 0.5 - 0.015, y, D * 0.43], [W * 0.5 + 0.015, y, D * 0.43]);
  }
  const rivetDarkBrass = new THREE.MeshStandardMaterial({ color: 0x875f28, roughness: 0.28, metalness: 0.82, envMap: studioEnv, envMapIntensity: 1.4 });
  pbrMats.push(rivetDarkBrass);
  const rivetInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 8, 6), rivetDarkBrass, rivetPos.length);
  const d = new THREE.Object3D();
  rivetPos.forEach(([x, y, z], i) => {
    d.position.set(x, y, z); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 0.68); d.updateMatrix();
    rivetInst.setMatrixAt(i, d.matrix);
  });
  rivetInst.instanceMatrix.needsUpdate = true;
  grp.add(rivetInst);
  const rim=new THREE.Mesh(new THREE.PlaneGeometry(W+.135,H+.095),
    new THREE.MeshBasicMaterial({map:tex.porthole,alphaTest:.55,toneMapped:false}));
  rim.position.set(0,H/2+.065,.352);
  grp.add(rim);

  // 2. Curved 3D Matte-Brass Boiler Pipes rising into ceiling & looping down right side!
  const addPipe = (pts, r = 0.042) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, r, 10, false), copperPipeMat);
    grp.add(m);
    return m;
  };
  addPipe([[-0.48, H + 0.12, 0.02], [-0.48, H + 0.62, 0.02], [-0.48, H + 1.05, 0.02]], 0.044);
  addPipe([[ 0.52, H + 0.12, 0.02], [ 0.52, H + 0.68, 0.02], [ 0.52, H + 1.05, 0.02]], 0.044);
  addPipe([[ W * 0.5 + 0.05, 1.32, 0.06], [W * 0.5 + 0.24, 1.32, 0.10], [W * 0.5 + 0.24, 0.42, 0.10], [W * 0.5 + 0.05, 0.42, 0.06]], 0.036);
  addPipe([[-W * 0.5 - 0.05, 1.24, 0.05], [-W * 0.5 - 0.20, 1.24, 0.05], [-W * 0.5 - 0.20, 0.56, 0.05], [-W * 0.5 - 0.05, 0.56, 0.05]], 0.034);

  // 3. Glowing Pulsing Red Siren Beacon on Top Center of Boiler!
  const sirenBase = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.105, 0.055, 14), brassMat);
  sirenBase.position.set(0, H + 0.18, 0.14);
  const sirenMat = new THREE.MeshStandardMaterial({
    color: 0xff3b28, emissive: 0xff2814, emissiveIntensity: 1.4, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.90
  });
  const sirenDome = new THREE.Mesh(new THREE.SphereGeometry(0.072, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), sirenMat);
  sirenDome.scale.set(1, 1.28, 1);
  sirenDome.position.set(0, H + 0.205, 0.14);
  grp.add(sirenBase, sirenDome);

  // 4. Interactive Right-Side Brass Handwheel VALVE + Side Analog Pressure Gauge!
  const valvePivot = new THREE.Group();
  valvePivot.position.set(W * 0.5 + 0.25, 0.92, 0.18);
  const valveRim = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.026, 10, 20), redValveMat);
  const valveHub = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.06, 12), brassMat);
  valveHub.rotation.x = Math.PI / 2;
  valvePivot.add(valveRim, valveHub);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.25, 8), brassMat);
    spoke.rotation.z = (i / 4) * Math.PI;
    valvePivot.add(spoke);
  }
  // Pulsing brass ready-halo behind valve when pressure >= 40%!
  const valveHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffdc64, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const valveHalo = new THREE.Mesh(new THREE.RingGeometry(0.145, 0.205, 24), valveHaloMat);
  valveHalo.position.z = -0.02;
  valvePivot.add(valveHalo);
  // A floor-mounted tap brings the control down to the little keeper's paw.
  const tap=new THREE.Group();
  scene.add(tap);
  const post=new THREE.Mesh(new THREE.CylinderGeometry(.041,.052,.44,16),brassMat);
  post.position.y=.23;
  const foot=new THREE.Mesh(new THREE.CylinderGeometry(.088,.115,.055,20),brassMat);
  foot.position.y=.035;
  const collar=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,.044,16),gunmetalMat);
  collar.position.y=.15;
  const bend=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,.35,0),new THREE.Vector3(0,.46,0),new THREE.Vector3(.06,.49,0),
    new THREE.Vector3(.128,.46,0),new THREE.Vector3(.13,.395,0)]);
  const spout=new THREE.Mesh(new THREE.TubeGeometry(bend,12,.037,10,false),brassMat);
  const lip=new THREE.Mesh(new THREE.CylinderGeometry(.046,.05,.033,12),brassMat);
  lip.position.set(.13,.394,0);
  const knob=new THREE.Mesh(new THREE.SphereGeometry(.061,14,10),brassMat);
  knob.position.set(0,.434,.02);
  tap.add(post,foot,collar,spout,lip,knob);
  packRigid(THREE,tap,[brassMat]);
  valvePivot.position.set(0,.44,.085);
  valvePivot.scale.setScalar(.71);
  tap.add(valvePivot);
  tap.position.set(6.6,0,4.15);
  packRigid(THREE, valvePivot, [brassMat, redValveMat]);
  registerClickable(tap,'boss_valve');


  // Side Mini Analog Pressure Gauge directly above the Brass Valve!
  const sideDialCv = document.createElement('canvas'); sideDialCv.width = 128; sideDialCv.height = 128;
  const sideDialCtx = sideDialCv.getContext('2d');
  const sideDialTex = new THREE.CanvasTexture(sideDialCv); sideDialTex.colorSpace = THREE.SRGBColorSpace;
  const sideDialRing = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.045, 18), brassMat);
  sideDialRing.rotation.x = Math.PI / 2;
  sideDialRing.position.set(W * 0.5 + 0.25, 1.24, 0.15);
  const sideDialFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.088, 18),
    new THREE.MeshBasicMaterial({ map: sideDialTex, toneMapped: false })
  );
  sideDialFace.position.set(W * 0.5 + 0.25, 1.24, 0.178);
  grp.add(sideDialRing, sideDialFace);
  registerClickable(sideDialRing, 'boss_valve');

  // 5. Top Riveted Brass Header Plaque with LIVE ANALOG PRESSURE GAUGE + "COFFEE BOSS • APSTĀDINĀTS"!
  const headerCv = document.createElement('canvas'); headerCv.width = 768; headerCv.height = 164;
  const headerCtx = headerCv.getContext('2d');
  const headerTex = new THREE.CanvasTexture(headerCv);
  headerTex.colorSpace = THREE.SRGBColorSpace;
  headerTex.anisotropy = 8;
  const headerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 0.36),
    new THREE.MeshBasicMaterial({ map: headerTex, transparent: true, toneMapped: false })
  );
  headerMesh.position.set(0, H + 0.51, 0.24);
  grp.add(headerMesh);

  // 6. Interior Contained Tank Backdrop (rich luminous deep-teal & turquoise mist — NEVER flat gray!)
  const backCv = document.createElement('canvas'); backCv.width = 256; backCv.height = 320;
  {
    const g = backCv.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 320);
    bg.addColorStop(0, '#5ce0f5'); bg.addColorStop(0.45, '#1f88ab'); bg.addColorStop(1, '#0e425c');
    g.fillStyle = bg; g.fillRect(0, 0, 256, 320);
    const sp = g.createRadialGradient(128, 36, 10, 128, 120, 165);
    sp.addColorStop(0, 'rgba(218, 252, 255, 0.72)'); sp.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = sp; g.fillRect(0, 0, 256, 320);
    // Subtle curved interior tank seam ribs
    g.strokeStyle = 'rgba(220, 250, 255, 0.14)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(82, 0); g.lineTo(82, 320); g.moveTo(174, 0); g.lineTo(174, 320); g.stroke();
  }
  const backTex = new THREE.CanvasTexture(backCv); backTex.colorSpace = THREE.SRGBColorSpace;
  const tankBack = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.04, H - 0.04),
    new THREE.MeshBasicMaterial({ map: backTex, toneMapped: false })
  );
  tankBack.position.set(0, H * 0.5 + 0.06, -D * 0.31);
  grp.add(tankBack);

  // The original king has three painted poses. Give each a rounded
  // silhouette, a projecting muzzle and a separate depth for the crown.
  const bossBody=new THREE.Group();
  grp.add(bossBody);
  const poses={};
  let champion=null;
  const originals={};
  for(const name of ['laugh','angry','dizzy']){
    const geo=new THREE.PlaneGeometry(1.24,1.31,32,32);
    const vertex=geo.attributes.position;
    for(let i=0;i<vertex.count;i++){
      const x=vertex.getX(i),y=vertex.getY(i);
      const bulge=(cx,cy,w,h)=>Math.sqrt(Math.max(0,1-((x-cx)/w)**2-((y-cy)/h)**2));
      vertex.setZ(i,.17*bulge(0,-.17,.49,.43)+.19*bulge(-.04,.105,.35,.28)+.11*bulge(-.06,.36,.25,.18));
    }
    geo.computeVertexNormals();
    const tex=new THREE.TextureLoader().load(new URL('../../../assets/club/boss/boss_'+name+'.webp',import.meta.url).href);
    tex.colorSpace=THREE.SRGBColorSpace;
    const actor=new THREE.Mesh(geo,new THREE.MeshPhongMaterial({map:tex,alphaTest:.42,emissiveMap:tex,emissive:0x777777,specular:0x36250b,shininess:30,toneMapped:false}));
    actor.visible=false;
    originals[name]=tex;
    poses[name]=actor;
    bossBody.add(actor);
  }

  // 8. Rising Candy-Jelly Slosh Wave + Curved Front Boiler Glass + Slam Ripple
  const sloshMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uFill: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uFill; varying vec2 vUv;
      void main() {
        float wave = sin(vUv.x * 10.0 + uTime * 3.8) * 0.022 + cos(vUv.x * 6.0 - uTime * 2.4) * 0.014;
        float topY = uFill * 0.48 + wave;
        if (uFill < 0.01 || vUv.y > topY) discard;
        float crest = smoothstep(topY - 0.04, topY, vUv.y);
        vec3 col = mix(vec3(0.95, 0.36, 0.64), vec3(0.28, 0.84, 0.96), clamp(vUv.y / max(0.05, topY), 0.0, 1.0));
        col = mix(col, vec3(1.0), crest * 0.65);
        gl_FragColor = vec4(col, 0.28 + crest * 0.34);
      }
    `
  });
  const chSlosh = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.08, H - 0.14), sloshMat);
  chSlosh.position.set(0, H * 0.5 + 0.05, 0.14);
  chSlosh.renderOrder = 4;
  grp.add(chSlosh);

  const slamRingMat = new THREE.MeshBasicMaterial({ color: 0xe6fcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const slamRing = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.19, 24), slamRingMat);
  slamRing.position.set(0, 0.72, D * 0.45);
  slamRing.renderOrder = 7;
  grp.add(slamRing);

  // Curved Front Boiler Glass Pane
  const bCurveR = 2.45;
  const bSpan = (W - 0.06) / bCurveR;
  const bGlassGeo = new THREE.CylinderGeometry(bCurveR, bCurveR, H - 0.06, 20, 1, true, -bSpan * 0.5, bSpan);
  const bGlassMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
        float streak = smoothstep(0.12, 0.15, vUv.x + vUv.y * 0.25) * smoothstep(0.24, 0.20, vUv.x + vUv.y * 0.25);
        float rim = smoothstep(0.45, 0.50, abs(vUv.x - 0.5)) * 0.45;
        gl_FragColor = vec4(0.84, 0.96, 1.0, clamp(0.07 + fres * 0.34 + streak * 0.20 + rim * 0.28, 0.0, 0.50));
      }
    `
  });
  const chGlassFront = new THREE.Mesh(bGlassGeo, bGlassMat);
  chGlassFront.position.set(0, H * 0.5 + 0.06, D * 0.42 - bCurveR + 0.05);
  chGlassFront.renderOrder = 6;
  chGlassFront.userData.rgKind = 'boss_chamber';
  grp.add(chGlassFront);
  packRigid(THREE, grp, [brassMat, gunmetalMat, copperPipeMat], [backShell, sideDialRing]);
  registerClickable(backShell, 'boss_chamber');
  registerClickable(chGlassFront, 'boss_chamber');
  registerClickable(headerMesh, 'boss_chamber');

  const bossState = {
    wave: 1, hits: 0, goal: 10, pressure: 0, displayPressure: 0,
    completed: false, flinch: 0, slamTimer: 2.8, slamFlash: 0,
    valveSpin: 0, valveSpinVel: 0, boostArmed: false
  };

  function drawAnalogGauge(g, cx, cy, r, pressurePct) {
    // Brass bezel + cream dial face + green/amber/red pressure arc + live dark needle!
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fillStyle = '#c89e52'; g.fill();
    g.strokeStyle = '#4a2b10'; g.lineWidth = Math.max(2, r * 0.10); g.stroke();

    g.beginPath(); g.arc(cx, cy, r * 0.80, 0, Math.PI * 2);
    g.fillStyle = '#fdf4e0'; g.fill();

    // Colored zones along top arc (PI*0.78 -> PI*2.22)
    const a0 = Math.PI * 0.78, span = Math.PI * 1.44;
    const zones = [[0, 0.45, '#38b85a'], [0.45, 0.78, '#f0a629'], [0.78, 1.0, '#e33b2e']];
    for (const [z0, z1, col] of zones) {
      g.beginPath();
      g.arc(cx, cy, r * 0.62, a0 + z0 * span, a0 + z1 * span);
      g.strokeStyle = col; g.lineWidth = r * 0.22; g.stroke();
    }
    // Live needle
    const frac = Math.max(0, Math.min(1, pressurePct / 100));
    const na = a0 + frac * span;
    g.strokeStyle = '#2c180a'; g.lineWidth = Math.max(2.5, r * 0.10); g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(na) * r * 0.64, cy + Math.sin(na) * r * 0.64); g.stroke();
    g.beginPath(); g.arc(cx, cy, r * 0.14, 0, Math.PI * 2);
    g.fillStyle = '#9e321a'; g.fill();
    g.restore();
  }

  let lastPaintedPressure = -1;
  function repaintHeader(force = false) {
    const pRound = Math.round(bossState.displayPressure);
    if (!force && pRound === lastPaintedPressure) return;
    lastPaintedPressure = pRound;

    const g = headerCtx;
    g.clearRect(0, 0, 768, 164);
    const bg = g.createLinearGradient(0, 10, 0, 154);
    bg.addColorStop(0, '#ff7153'); bg.addColorStop(0.5, '#da321d'); bg.addColorStop(1, '#922137');
    g.fillStyle = bg;
    g.beginPath(); g.roundRect(12, 14, 744, 136, 22); g.fill();
    g.strokeStyle = '#d4aa62'; g.lineWidth = 7; g.stroke();

    // Live Analog Pressure Gauge on Left!
    drawAnalogGauge(g, 88, 82, 50, bossState.displayPressure);

    // Title & Percentage Containment Readout (bold, ultra-legible at 960x500!)
    const pct = Math.round((bossState.hits / Math.max(1, bossState.goal)) * 100);
    g.fillStyle = '#fff5df';
    g.font = '900 44px "Space Grotesk", Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(bossState.completed ? 'KATLĀ MIERS' : champion?.label||'KARALIS', 416, 48);

    // Progress pill bar
    const bx = 166, by = 82, bw = 492, bh = 48;
    g.fillStyle = '#1b1109';
    g.beginPath(); g.roundRect(bx, by, bw, bh, 24); g.fill();
    g.strokeStyle = '#d4aa62'; g.lineWidth = 4; g.stroke();
    if (pct > 0) {
      const bar = g.createLinearGradient(bx, 0, bx + bw, 0);
      bar.addColorStop(0, '#38d8f0'); bar.addColorStop(0.55, '#f2c14e'); bar.addColorStop(1, '#f25c84');
      g.fillStyle = bar;
      g.beginPath(); g.roundRect(bx + 4, by + 4, Math.max(28, (bw - 8) * (pct / 100)), bh - 8, 20); g.fill();
    }
    g.fillStyle = '#ffffff';
    g.font = '900 28px "Space Grotesk", Inter, sans-serif';
    g.fillText(`${bossState.hits} / ${bossState.goal}`, 416, by + bh * 0.5 + 1);

    // Right amber warning badge (lights up bright when valve pressure >= 40%!)
    const ready = bossState.pressure >= 40 && !bossState.completed;
    g.fillStyle = ready ? '#ffb82e' : '#7a5a2c';
    g.beginPath(); g.moveTo(710, 48); g.lineTo(740, 104); g.lineTo(680, 104); g.closePath(); g.fill();
    g.fillStyle = '#2a1506'; g.font = '900 34px sans-serif'; g.fillText('!', 710, 86);
    headerTex.needsUpdate = true;

    // Also repaint side analog gauge!
    sideDialCtx.clearRect(0, 0, 128, 128);
    drawAnalogGauge(sideDialCtx, 64, 64, 58, bossState.displayPressure);
    sideDialTex.needsUpdate = true;
  }
  repaintHeader(true);

  function nudgeValve(turned, res) {
    bossState.valveSpinVel = turned ? 13.5 : 3.2;
    if (turned && res) {
      bossState.pressure = res.pressure ?? bossState.pressure;
      bossState.boostArmed = !!res.boostArmed;
      bossState.flinch = Math.max(bossState.flinch, 0.95);
    }
  }

  function update(nowS, dt, spawnFxBurst) {
    // Smooth damped spring needle on Analog Pressure Gauge
    const diff = bossState.pressure - bossState.displayPressure;
    bossState.displayPressure += diff * Math.min(1, dt * 6.5);
    if (Math.abs(diff) > 0.25) repaintHeader(false);

    // Valve wheel spin + glowing ready halo when pressure >= 40%
    if (Math.abs(bossState.valveSpinVel) > 0.05) {
      bossState.valveSpin += bossState.valveSpinVel * dt;
      bossState.valveSpinVel *= Math.exp(-3.4 * dt);
      valvePivot.rotation.z = bossState.valveSpin;
    }
    const valveReady = bossState.pressure >= 40 && !bossState.completed;
    valveHalo.visible = valveReady;
    slamRing.visible = bossState.slamFlash > .02;
    valveHaloMat.opacity = valveReady ? (0.35 + 0.30 * Math.sin(nowS * 5.2)) : 0;
    const hSc = valveReady ? (1.0 + 0.08 * Math.sin(nowS * 5.2)) : 1.0;
    valveHalo.scale.setScalar(hSc);

    // Siren beacon pulse (faster as Boss gets more contained or pressure rises!)
    const pct = bossState.hits / Math.max(1, bossState.goal);
    const pulseRate = 2.4 + pct * 4.5 + (valveReady ? 2.0 : 0);
    sirenMat.emissiveIntensity = 0.75 + 0.95 * (0.5 + 0.5 * Math.sin(nowS * pulseRate));

    // Slosh wave fill
    sloshMat.uniforms.uTime.value = nowS;
    sloshMat.uniforms.uFill.value += (pct - sloshMat.uniforms.uFill.value) * Math.min(1, dt * 4.5);

    // Periodic glass-slam panic when candies pile up
    if (!bossState.completed && bossState.hits >= 3) {
      bossState.slamTimer -= dt;
      if (bossState.slamTimer <= 0) {
        bossState.slamTimer = 3.2 + Math.random() * 1.5;
        bossState.slamFlash = 1.0;
        bossState.flinch = Math.max(bossState.flinch, 0.72);
        spawnFxBurst?.(BASE_POS.x, BASE_POS.y + 0.84, BASE_POS.z + 0.28, 'spark', 4, 0.32);
      }
    }
    bossState.slamFlash = Math.max(0, bossState.slamFlash - dt * 2.2);
    if (bossState.slamFlash > 0.02) {
      const s = 1.0 + (1.0 - bossState.slamFlash) * 2.4;
      slamRing.scale.set(s, s, 1);
      slamRingMat.opacity = bossState.slamFlash * 0.82;
    } else {
      slamRingMat.opacity = 0;
    }

    bossState.flinch=Math.max(0,bossState.flinch-dt*2.9);
    const f=bossState.flinch;
    poses.dizzy.visible=bossState.completed;
    poses.angry.visible=!bossState.completed&&(f>.1||bossState.duel&&pct>.5);
    poses.laugh.visible=!poses.dizzy.visible&&!poses.angry.visible;
    const hop=Math.sin(Math.PI*f);
    bossBody.position.set(-.008,.775+.052*hop+.013*Math.sin(nowS*3.1),-.045);
    bossBody.rotation.set(.025,.075*Math.sin(nowS*1.6),.055*Math.sin(nowS*2.3)+f*.13);
    bossBody.scale.set(1+.025*f,1-.056*f,1);
  }

  // World positions for energy beams & steam bursts
  const ventWorld = new THREE.Vector3(BASE_POS.x, BASE_POS.y + H - 0.06, BASE_POS.z + 0.06);
  const valveWorld = new THREE.Vector3();
  valvePivot.getWorldPosition(valveWorld);


  return {
    group: grp,
    state: bossState,sign:headerMesh,
    setRealm(world){
      champion=world;
      for(const [name,actor] of Object.entries(poses)){
        const mat=actor.material;
        if(mat.map!==originals[name])mat.map.dispose();
        mat.map=mat.emissiveMap=originals[name];
        if(!world)continue;
        const suffix={laugh:'',angry:'-angry',dizzy:'-stun'}[name];
        const src='../../../assets/bubble/boss-'+world.boss+suffix+'.webp';
        new THREE.TextureLoader().load(new URL(src,import.meta.url).href,t=>{
          if(champion!==world){t.dispose();return;}
          if(mat.map!==originals[name])mat.map.dispose();
          t.colorSpace=THREE.SRGBColorSpace;
          mat.map=mat.emissiveMap=t;
        });
      }
      repaintHeader(true);
    },
    dispose(){champion=null;for(const map of Object.values(originals))map.dispose();},
    repaintHeader,
    nudgeValve,
    update,
    ventWorld,
    valvePivot,tap,
    BASE_POS,
    H
  };
}

// =================================================================================================
// REAL 3D VOLUMETRIC TRANSLUCENT EMERALD JELLY PUFS (Single Sculpted Gumdrop + Subsurface Fresnel Shader!)
// =================================================================================================
export function buildPufs3D(THREE) {
  // A closed sugar shell. Artwork coordinates are in the original 512px
  // portrait. The sides and back carry the same glass, without a second face.
  const wrap=new THREE.Group(), bodyRig=new THREE.Group();
  wrap.add(bodyRig);
  const portrait=new THREE.TextureLoader().load(new URL('../../../assets/butnes/pufs-happy.webp',import.meta.url).href);
  const shell=new THREE.LatheGeometry(new THREE.SplineCurve([
    [0,0],[.175,.017],[.23,.04],[.278,.113],[.298,.206],[.284,.324],
    [.28,.422],[.25,.515],[.193,.582],[.106,.635],[0,.656]
  ].map(([x,y])=>new THREE.Vector2(x,y))).getPoints(38),56);
  const pos=shell.attributes.position;
  const bell=(a,b)=>Math.exp(-a*a-b*b);
  for(let i=0;i<pos.count;i++){
    const x=Math.abs(pos.getX(i)), y=pos.getY(i), z=pos.getZ(i);
    if(z<=0)continue;
    const foot=bell((x-.17)/.076,(y-.083)/.079);
    const hand=bell((x-.212+.38*(.23-y))/.057,(y-.206)/.089);
    const eye=bell((x-.127)/.049,(y-.414)/.055);
    pos.setXYZ(i,pos.getX(i),y-.046*foot,z*.89+.12*foot+.079*hand+.018*eye);
  }
  shell.computeVertexNormals();
  const uniforms={art:{value:portrait},bounce:{value:0},blink:{value:0}};
  const mat=new THREE.ShaderMaterial({
    transparent:true,uniforms,
    vertexShader:`
      varying vec3 n,v,local;
      uniform float bounce,blink;
      void main(){
        local=position;
        vec3 p=position;
        vec2 paw=(vec2(abs(p.x),p.y)-vec2(.215,.208))/vec2(.071,.107);
        float front=smoothstep(.04,.18,p.z);
        p.y+=bounce*exp(-dot(paw,paw))*front*sign(p.x);
        vec2 eye=(vec2(abs(p.x),p.y)-vec2(.127,.414))/vec2(.083,.098);
        p.y-=blink*(p.y-.414)*front*exp(-dot(eye,eye));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        n=normalMatrix*normal;v=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 n,v,local;
      uniform sampler2D art;
      void main(){
        vec3 N=normalize(n), V=normalize(v);
        vec2 st=(vec2(254.,55.)+local.xy*516.)/512.;
        vec4 ink=texture2D(art,st);
        float edge=pow(1.-clamp(dot(N,V),0.,1.),2.);
        vec3 glass=vec3(.07,.82,.22)+vec3(.20,.15,.13)*edge;
        vec3 col=mix(glass,ink.rgb*vec3(1.,1.15,.88),ink.a*smoothstep(-.01,.087,local.z));
        vec3 R=reflect(-V,N);
        col+=vec3(.75,.99,.87)*(.22*edge+.37*pow(max(0.,dot(R,normalize(vec3(.48,.73,.60)))),34.));
        gl_FragColor=vec4(col,.98-.19*edge);
      }`
  });
  mat.map=portrait;
  const mesh=new THREE.Mesh(shell,mat);
  mesh.rotation.x=-.30;
  mesh.position.set(0,.045,.112);
  bodyRig.add(mesh);
  return {wrap,bodyRig,uniforms};
}
