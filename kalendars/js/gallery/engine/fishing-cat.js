// A single instanced mesh for the ginger kitten. All positions are relative
// to the aquarium rim. Only the moving joints and their children are updated.
export function fishingCat(T,scene,envMap){
  const root=new T.Group();
  scene.add(root);
  const ball=new T.InstancedMesh(new T.SphereGeometry(1,14,10),
    new T.MeshStandardMaterial({roughness:.36,envMap,envMapIntensity:1.04}),64);
  ball.frustumCulled=false;
  root.add(ball);
  const staticParts=[],moving=[];
  const ginger=0xff952d, stripe=0xc84a16, cream=0xffefd7, rose=0xff8087, dark=0x2d0b14;
  function joint(x,y,z){
    const j=new T.Object3D();
    j.position.set(x,y,z);
    return j;
  }
  const head=joint(0,.224,.056), tail=joint(-.17,.08,-.14);
  const paw=joint(.14,0,.17), leg=joint(.14,.02,.14);
  function piece(parent,color,x,y,z,w,h,d,angle=0){
    const o=joint(x,y,z);
    o.scale.set(w,h,d);
    o.rotation.z=angle;
    o.updateMatrix();
    (parent?moving:staticParts).push({parent,o,color});
    return o;
  }
  piece(null,ginger,0,.116,-.076,.234,.149,.206);
  piece(null,cream,0,.09,.055,.157,.088,.094);
  piece(null,ginger,-.161,.046,.09,.081,.062,.105);
  piece(null,cream,-.17,.003,.138,.093,.069,.083);
  for(let i=-1;i<=1;i++)piece(null,cream,-.17+i*.045,-.02,.198,.036,.041,.035);
  for(let i=0;i<8;i++){
    const u=i/7;
    piece(tail,i===7?cream:i%3===2?stripe:ginger,-.245*Math.sin(u*1.7),.30*u*u,0,.055,.066,.059);
  }
  piece(head,ginger,0,0,0,.256,.208,.204);
  const eyes=[];
  for(const s of [-1,1]){
    piece(head,ginger,s*.169,.127,-.02,.081,.152,.069,-s*.43);
    piece(head,rose,s*.174,.15,.029,.045,.093,.032,-s*.43);
    piece(head,cream,s*.053,-.08,.165,.099,.074,.054);
    piece(head,rose,s*.159,-.05,.153,.045,.019,.016,s*.09);
    eyes.push(piece(head,dark,s*.097,.009,.184,.049,.067,.034));
    eyes.push(piece(head,0xffffff,s*.095-.012,.032,.216,.016,.018,.009));
    eyes.push(piece(head,0xffdb94,s*.098+.011,-.016,.215,.008,.008,.005));
    for(let i=0;i<2;i++){
      piece(head,0x793122,s*.192,-.068-i*.029,.19,.076,.004,.004,s*(.12-i*.2));
      piece(head,stripe,s*.211,.057*i,.091,.052,.014,.026,s*(.25+i*.15));
    }
  }
  piece(head,dark,0,-.116,.204,.031,.023,.011);
  piece(head,rose,0,-.123,.212,.019,.012,.008);
  piece(head,0x9c3233,0,-.055,.221,.026,.018,.015);
  for(let i=-1;i<=1;i++)piece(head,stripe,i*.061,.155,.112,.018,i?.052:.071,.026,-i*.18);
  piece(leg,ginger,0,0,0,.069,1,.065);
  for(const y of [-.36,.1])piece(leg,stripe,0,y,.054,.047,.06,.012);
  piece(paw,cream,0,0,0,.081,.078,.073);
  for(let i=-1;i<=1;i++)piece(paw,cream,i*.045,-.036,.016,.038,.049,.058);
  const parts=[...staticParts,...moving];
  ball.count=parts.length;
  parts.forEach(({color,o},i)=>{
    ball.setColorAt(i,new T.Color(color));
    ball.setMatrixAt(i,o.matrix);
  });
  const matrix=new T.Matrix4();
  function update(t,fish,react){
    const hit=fish.reach;
    const track=fish.track;
    head.position.y=.225-.072*hit+.009*Math.sin(3*t)+react*.04;
    head.position.z=.056+hit*.082;
    head.rotation.set(.16+.27*hit,.39*track,-.09*track-.12*hit);
    tail.rotation.z=.31*Math.sin(t*3.1)+.26*hit;
    const blink=1-.93*Math.max(0,1-Math.abs(t%4.6-3.15)*12);
    for(const eye of eyes){
      eye.scale.y=(eye.scale.x>.04?.067:eye.scale.x)*blink;
      eye.updateMatrix();
    }
    const dx=.092*hit+.047*track,dy=.065+.268*hit;
    leg.position.set(.131+dx*.5,.047-dy*.5,.155);
    leg.scale.y=Math.hypot(dx,dy)*.5+.045;
    leg.rotation.z=Math.atan2(dx,dy);
    paw.position.set(.131+dx,.047-dy,.175);
    paw.rotation.z=.24*hit;
    head.updateMatrix();tail.updateMatrix();leg.updateMatrix();paw.updateMatrix();
    for(let i=staticParts.length;i<parts.length;i++){
      const {parent,o}=parts[i];
      ball.setMatrixAt(i,matrix.multiplyMatrices(parent.matrix,o.matrix));
    }
    ball.instanceMatrix.needsUpdate=true;
    ball.computeBoundingSphere();
  }
  return {root,update};
}
