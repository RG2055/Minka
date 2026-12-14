// Keep the original mug, wings, horns and body. A smooth new head replaces
// the baked expression on the front of the one-piece workshop mascot.
export function fitSmile(T,actor,envMap){
  const model=actor.children[0];
  model.traverse(o=>{
    if(!o.isMesh)return;
    const pos=o.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i)*model.scale.x,y=pos.getY(i)*model.scale.y,z=pos.getZ(i)*model.scale.z;
      if(y>.373&&y<.707&&Math.abs(x)<.181&&z>.25)
        pos.setZ(i,(.25+(z-.25)*.21)/model.scale.z);
    }
    pos.needsUpdate=true;
    o.geometry.computeVertexNormals();
  });
  // The front meridian of SphereGeometry is at u=.25. Paint the smile
  // once in UV space. The head and eyelids move independently.
  const skin=document.createElement('canvas');
  skin.width=1024;skin.height=512;
  const g=skin.getContext('2d');
  g.fillStyle='#ed1828';g.fillRect(0,0,1024,512);
  g.translate(256,256);
  for(const s of [-1,1]){
    const blush=g.createRadialGradient(s*115,36,0,s*115,36,36);
    blush.addColorStop(0,'#ffb194');blush.addColorStop(1,'#ff828000');
    g.fillStyle=blush;g.fillRect(s*115-38,-1,76,76);
    g.strokeStyle='#7a1321';g.lineCap='round';g.lineWidth=9;
    g.beginPath();g.moveTo(s*55,-58);g.quadraticCurveTo(s*72,-70,s*92,-58);g.stroke();
  }
  g.beginPath();g.moveTo(-44,36);g.quadraticCurveTo(0,50,44,36);
  g.bezierCurveTo(34,107,-34,107,-44,36);
  g.closePath();g.fillStyle='#540f28';g.fill();g.save();g.clip();
  g.fillStyle='#ff8389';g.beginPath();g.ellipse(0,86,28,21,0,0,Math.PI*2);g.fill();
  g.fillStyle='#fff9dc';
  for(const s of [-1,1]){
    g.beginPath();g.moveTo(20*s,39);g.quadraticCurveTo(26*s,70,34*s,38);g.fill();
  }
  g.restore();
  const map=new T.CanvasTexture(skin);map.colorSpace=T.SRGBColorSpace;
  const head=new T.Mesh(new T.SphereGeometry(1,44,30),
    new T.MeshStandardMaterial({map,roughness:.29,envMap,envMapIntensity:.91}));
  head.position.set(.007,.552,.166);
  head.scale.set(.225,.196,.213);
  actor.add(head);
  const eyes=new T.InstancedMesh(new T.SphereGeometry(1,20,14),new T.MeshBasicMaterial(),10);
  head.add(eyes);
  const pose=new T.Object3D();
  const colors=[0xfff8ea,0x401926,0x28121c,0xffffff,0xffdba8];
  for(let i=0;i<10;i++)eyes.setColorAt(i,new T.Color(colors[i%5]));
  eyes.frustumCulled=false;
  function update(t,cheer){
    head.rotation.x=-.19-.045*Math.sin(t*2.7)-(cheer?.05:0);
    head.rotation.z=.035*Math.sin(t*2.1);
    const open=1-.93*Math.pow(Math.max(0,Math.sin(t*1.78)),210);
    const gaze=.024*Math.sin(t*1.7);
    let count=0;
    for(const side of [-1,1]){
      const angle=side*.45;
      const place=(x,y,z,w,h,d)=>{
        pose.position.set(Math.sin(angle)*z+Math.cos(angle)*x,y*open,Math.cos(angle)*z-Math.sin(angle)*x);
        pose.rotation.y=angle;
        pose.scale.set(w,h*open,d);
        pose.updateMatrix();
        eyes.setMatrixAt(count++,pose.matrix);
      };
      place(0,0,.962,.212,.274,.087);
      place(gaze,-.012,1.005,.173,.235,.073);
      place(gaze,.021,1.04,.154,.193,.055);
      place(gaze-.058,.099,1.088,.054,.063,.017);
      place(gaze+.079,-.078,1.084,.024,.028,.011);
    }
    eyes.instanceMatrix.needsUpdate=true;
  }
  update(0,false);
  return {update,dispose:()=>eyes.dispose()};
}
