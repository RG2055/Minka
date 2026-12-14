// Orthographic 3D tray. Share the room's WebGL context and leave input, specials
// and animated effects on the transparent 2D board immediately above it.
export function mountCandyLayer(rt, board, dock, sprites) {
  const {THREE:T, renderer, canvas} = rt;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0,420,420,0,.1,300);
  camera.position.z = 150;
  const pose = new T.Object3D();
  const texture = image => {
    const map = new T.CanvasTexture(image);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  };
  const tray = new T.Mesh(new T.PlaneGeometry(420,420),
    new T.MeshBasicMaterial({map:texture(board.well),toneMapped:false}));
  tray.position.set(210,210,-20);
  scene.add(tray, new T.HemisphereLight(0xfffaff,0xffefda,2.4));
  const key = new T.DirectionalLight(0xfffaff,1.55);
  key.position.set(-4,6,8);
  scene.add(key);

  // The distance from the silhouette gives jelly pieces rounded shoulders,
  // including the inner edge of the ring. Build each mould only once.
  const tile = document.createElement('canvas');
  const n = 17;
  tile.width = tile.height = n;
  const ctx = tile.getContext('2d',{willReadFrequently:true});
  const meshes = sprites.base.map(img=>{
    ctx.clearRect(0,0,n,n);
    ctx.drawImage(img,0,0,n,n);
    const pixels = ctx.getImageData(0,0,n,n).data;
    const geometry = new T.PlaneGeometry(1,1,n-1,n-1);
    const edge = [];
    for (let k=0;k<n*n;k++) if (pixels[k*4+3]<80) edge.push(k);
    for (let k=0;k<n*n;k++) {
      let d=36;
      for (const e of edge) d=Math.min(d,(e%n-k%n)**2+(Math.floor(e/n)-Math.floor(k/n))**2);
      geometry.attributes.position.setZ(k,.19*Math.sqrt(Math.sqrt(d)/6));
    }
    geometry.computeVertexNormals();
    const material = new T.MeshPhongMaterial({map:texture(img),alphaTest:.38,
      specular:0x57524e,shininess:30,toneMapped:false});
    const mesh = new T.InstancedMesh(geometry,material,49);
    mesh.frustumCulled=false;
    mesh.count=0;
    scene.add(mesh);
    return mesh;
  });
  // Share the jelly's mesh, shader and texture. One extra draw only on ×2.
  const guest=rt.pufsMesh.clone();
  guest.visible=false;
  scene.add(guest);
  let burstAt=-Infinity;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let last, dirty=false;
  dock.classList.add('has-relief');
  board.dirty=true;
  return {
    celebrate() {
      if(!reduced.matches)burstAt=performance.now();
    },
    begin() {
      if(last!==board.trayRevision) {
        last=board.trayRevision;
        tray.material.map.needsUpdate=true;
      }
      dirty=true;
      for (const mesh of meshes) mesh.count=0;
    },
    put(cell,x,y,size,tilt) {
      const mesh=meshes[cell.t];
      pose.position.set(x,420-y,tilt?5:0);
      pose.scale.setScalar(size*.98);
      pose.rotation.set(Math.max(-.32,Math.min(.32,cell.oy*.007)),tilt-cell.ox*.006,tilt*.3);
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count++,pose.matrix);
    },
    render() {
      if (dock.classList.contains('is-collapsed')) return;
      const u=(performance.now()-burstAt)/700;
      guest.visible=u>=0 && u<1;
      if(guest.visible){
        const lift=Math.sin(u*Math.PI);
        guest.position.set(213-118*u,115+lift*96,61);
        guest.rotation.set(.28,Math.sin(u*6)*.32,.42-u*.85);
        guest.scale.setScalar(168*lift);
      }
      if (dirty) for (const mesh of meshes) mesh.instanceMatrix.needsUpdate=true;
      dirty=false;
      const frame=canvas.getBoundingClientRect(), box=board.canvas.getBoundingClientRect();
      if (!frame.width || !frame.height || !box.width || !box.height) return;
      const sx=canvas.width/frame.width, sy=canvas.height/frame.height;
      const x=Math.round((box.left-frame.left)*sx), y=Math.round((frame.bottom-box.bottom)*sy);
      const w=Math.round(box.width*sx), h=Math.round(box.height*sy);
      renderer.setViewport(x,y,w,h);
      renderer.setScissor(x,y,w,h);
      renderer.setScissorTest(true);
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(scene,camera);
      renderer.autoClear=true;
      renderer.setScissorTest(false);
      renderer.setViewport(0,0,canvas.width,canvas.height);
    },
    dispose() {
      for (const mesh of [...meshes,tray]) {
        mesh.geometry.dispose();
        mesh.material.map.dispose();
        mesh.material.dispose();
        mesh.dispose?.();
      }
    }
  };
}
