// The workshop cat casts spells inside a playable gingerbread arcade.
import { QualityController } from '../gallery/engine/quality.js';
import { mergeGeometries } from '../vendor/three/BufferGeometryUtils.js';
import * as T from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';

// Coordinates in units of actor height. The glTF character is a single baked
// mesh, so remove only the palette in front of the robe and the brush above
// the paw. No edits to the shared workshop model or its textures.
const V=(x,y,z)=>new T.Vector3(x,y,z);
function enamel(color,gloss=45,emissive=0){
  return new T.MeshPhongMaterial({color,specular:0x594050,shininess:gloss,emissive});
}
function put(parent,geometry,material,x=0,y=0,z=0){
  const o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o;
}
function bead(parent,material,x,y,z,r){
  return put(parent,new T.SphereGeometry(r,12,8),material,x,y,z);
}
function rod(parent,material,a,b,r){
  const obj=put(parent,new T.CylinderGeometry(r,r,a.distanceTo(b),16),material);
  obj.position.lerpVectors(a,b,.5);
  obj.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize());
  return obj;
}
function trim(parent,path,mat,radius){
  const curve=new T.CatmullRomCurve3(path);
  return put(parent,new T.TubeGeometry(curve,32,radius,8),mat);
}
function plaque(parent,mat,w,h,d,r,x,y,z){
  const s=new T.Shape(),a=w/2-r,b=h/2-r;
  s.moveTo(-a,-h/2);s.lineTo(a,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-b);
  s.lineTo(w/2,b);s.quadraticCurveTo(w/2,h/2,a,h/2);s.lineTo(-a,h/2);
  s.quadraticCurveTo(-w/2,h/2,-w/2,b);s.lineTo(-w/2,-b);s.quadraticCurveTo(-w/2,-h/2,-a,-h/2);
  const bevel=Math.min(.005,d*.24);
  return put(parent,new T.ExtrudeGeometry(s,{depth:d,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:4}),mat,x,y,z-d/2);
}
function dressWizard(cat){
  // The workshop GLB has no skeleton. Blend rotations in bind space at the
  // neck, shoulder and tail root, leaving the feet and robe planted.
  const motion=new T.Vector4(); // look, nod, paw lift, tail sweep
  const gold=enamel(0xffad29,24,0x52220a),leather=enamel(0x371665),paper=enamel(0xffdd9d,12,0x633012);
  const light=enamel(0x73edff,48,0x358eff);
  cat.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    m.normalScale.setScalar(.32);
    m.map.anisotropy=4;
    m.onBeforeCompile=shader=>{
      shader.uniforms.wizardMotion={value:motion};
      shader.vertexShader=`
        varying vec3 localPos;
        uniform vec4 wizardMotion;
        mat2 turn(float a){float c=cos(a), s=sin(a);return mat2(c,s,-s,c);}
      `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        localPos=position/.92;
        float neck=smoothstep(.386,.492,localPos.y);
        float arm=smoothstep(.097,.185,-localPos.x)*smoothstep(.015,.14,localPos.z)
          *(1.-smoothstep(.38,.435,localPos.y))*smoothstep(.17,.28,localPos.y);
        float tail=smoothstep(.085,.245,localPos.x)*smoothstep(.18,.26,-localPos.z)
          *(1.-smoothstep(.385,.45,localPos.y));
        mat2 look=turn(neck*wizardMotion.x), nod=turn(neck*wizardMotion.y);
        mat2 reach=turn(-arm*wizardMotion.z), sweep=turn(tail*wizardMotion.w);
        objectNormal.yz=nod*objectNormal.yz;
        objectNormal.xz=look*objectNormal.xz;
        objectNormal.xy=reach*objectNormal.xy;
        objectNormal.xy=sweep*objectNormal.xy;
      `).replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec3 p=localPos;
        p.yz=vec2(.41,-.04)+nod*(p.yz-vec2(.41,-.04));
        p.xz=vec2(0.,-.04)+look*(p.xz-vec2(0.,-.04));
        p.xy=vec2(-.105,.345)+reach*(p.xy-vec2(-.105,.345));
        p.xy=vec2(.125,.14)+sweep*(p.xy-vec2(.125,.14));
        transformed=p*.92;
      `);
      shader.fragmentShader='varying vec3 localPos;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        if(localPos.z>.203 && localPos.y<.386 && localPos.y>.18 && localPos.x>-.14)discard;
        if(localPos.x<-.203 && localPos.y>.368 && localPos.y<.525 && localPos.z>.128)discard;
        #include <map_fragment>
        diffuseColor.rgb=pow(diffuseColor.rgb,vec3(1.11));
      `);
    };
  });
  const book=new T.Group();cat.add(book);
  book.position.set(.058,.266,.263);book.rotation.set(.34,-.07,.06);
  for(const sign of [-1,1]){
    const leaf=new T.Group();leaf.rotation.z=sign*.23;book.add(leaf);
    plaque(leaf,gold,.157,.025,.166,.007,.08*sign,0,0);
    plaque(leaf,leather,.156,.016,.17,.005,.08*sign,0,0);
    plaque(leaf,paper,.142,.036,.152,.006,.074*sign,.025,0);
    for(let i=0;i<4;i++)rod(leaf,gold,V(sign*.024,.048,i*.025-.04),V(sign*(.122-i*.009),.048,i*.025-.04),.003);
    for(const z of [-.08,.08])bead(leaf,gold,.15*sign,.003,z,.013);
  }
  bead(book,light,0,0,.089,.018);
  const wand=new T.Group();cat.add(wand);wand.position.set(-.206,.342,.185);
  rod(wand,leather,V(0,0,0),V(0,.193,0),.014);
  for(const y of [.04,.17,.19])bead(wand,gold,0,y,0,.018);
  const orb=bead(wand,light,0,.244,0,.033);
  put(wand,new T.TorusGeometry(.055,.007,10,40),gold,0,.244,0);
  for(let i=0;i<4;i++)bead(wand,gold,.055*Math.sin(i*Math.PI/2),.244+.055*Math.cos(i*Math.PI/2),0,.012);
  return {wand,orb,book,motion};
}

// Rebuild the icing, rails, monitor and rounded cabinet from the workshop
// silhouette. Only the screen texture updates when the board settles.
function cabinet(onRestore){
  const cab=new T.Group();
  const biscuit=enamel(0xba5221,23),choc=enamel(0x45182b),red=enamel(0xe50b39,35);
  const cream=enamel(0xfff0ce),gold=enamel(0xffb534,48,0x341003),ink=enamel(0x211638);
  const candy=[red,enamel(0x17cfcb),enamel(0xff50b6),gold,enamel(0x8960ff)];
  const side=new T.Shape();
  side.moveTo(-.22,.025);side.lineTo(.22,.025);side.lineTo(.22,.343);side.lineTo(.27,.355);
  side.lineTo(.27,.427);side.lineTo(.15,.458);side.lineTo(.083,.8);side.lineTo(.154,.82);
  side.lineTo(.154,.962);side.quadraticCurveTo(-.218,1.05,-.22,.77);side.closePath();
  // Local shading follows the curved biscuit sides, with a toasted edge,
  // fine crumb and contact shading beneath the lip and control panel.
  biscuit.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 crust;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncrust=position;');
    shader.fragmentShader='varying vec3 crust;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=crust;
      float grain=fract(sin(dot(floor(p*220.),vec3(12.9898,78.233,31.873)))*43758.5453);
      float side=1.-smoothstep(.0,.027,min(p.z,.53-p.z));
      float crumb=.78+.27*grain;
      float warm=.67+.46*smoothstep(.04,.31,p.y);
      float falloff=smoothstep(.01,.12,.33-p.y);
      float under=mix(1.,.53+.47*falloff,step(.21,p.x)*step(p.y,.345));
      diffuseColor.rgb*=crumb*warm*under;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.45,.69)+vec3(.48,.62,.46)*smoothstep(-.18,.15,p.x),side);
      diffuseColor.rgb+=vec3(.22,.094,.035)*smoothstep(.76,1.,p.y);
    `);
  };
  const body=put(cab,new T.ExtrudeGeometry(side,{depth:.53,bevelSegments:5,bevelSize:.014,bevelThickness:.014}),biscuit,.265,0,0);
  body.rotation.y=-Math.PI/2;
  plaque(cab,choc,.575,.059,.48,.012,0,.019,0);
  plaque(cab,gold,.582,.012,.486,.005,0,.031,0);
  plaque(cab,gold,.548,.008,.454,.003,0,.054,0);
  plaque(cab,gold,.537,.147,.036,.021,0,.897,.162);
  plaque(cab,red,.513,.124,.024,.016,0,.897,.18);
  for(const sign of [-1,1])for(let i=0;i<2;i++)bead(cab,cream,sign*(.157+.045*i),.899,.197,.012);
  plaque(cab,gold,.525,.017,.041,.008,0,.82,.16);
  plaque(cab,choc,.53,.077,.035,.015,0,.389,.274);
  const counter=plaque(cab,gold,.535,.017,.14,.006,0,.445,.218);counter.rotation.x=.22;
  const panel=new T.Group();cab.add(panel);panel.position.set(0,.636,.143);panel.rotation.x=-.19;
  plaque(panel,choc,.54,.36,.052,.025,0,0,0);
  plaque(panel,gold,.468,.332,.022,.03,0,0,.03);
  plaque(panel,ink,.452,.319,.024,.027,0,0,.042);
  const screen=document.createElement('canvas');screen.width=320;screen.height=256;
  const tex=new T.CanvasTexture(screen);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
  screen.addEventListener('contextrestored',onRestore);
  put(panel,new T.PlaneGeometry(.414,.289),new T.MeshBasicMaterial({map:tex}),0,0,.06);
  const lens=screen.getContext('2d');
  cab.userData.reflect=board=>{
    if(!board.width)return;
    lens.fillStyle='#181539';lens.fillRect(0,0,320,256);
    lens.drawImage(board,0,0,320,256);tex.needsUpdate=true;
  };
  const path=[[.06,.233],[.31,.233],[.356,.291],[.43,.291],[.471,.165],[.785,.108],[.823,.18],[.956,.18],[.985,.121]];
  const icing=enamel(0xfff5dc,35);
  const stripe=document.createElement('canvas');stripe.width=stripe.height=128;
  function paintStripe(){
    const c=stripe.getContext('2d');c.fillStyle='#fff9de';c.fillRect(0,0,128,128);
    c.fillStyle='#ee1332';
    for(let j=-1;j<2;j++){c.beginPath();c.moveTo(j*128,0);c.lineTo(j*128+60,0);c.lineTo(j*128+188,128);c.lineTo(j*128+128,128);c.fill();}
  }
  paintStripe();
  stripe.addEventListener('contextrestored',()=>{paintStripe();silk.needsUpdate=true;onRestore();});
  const silk=new T.CanvasTexture(stripe);silk.colorSpace=T.SRGBColorSpace;
  silk.wrapS=silk.wrapT=T.RepeatWrapping;silk.repeat.set(16,1);
  icing.map=silk;
  for(const sign of [-1,1]){
    trim(cab,path.map(([y,z])=>V(.267*sign,y,z)),icing,.021);
    trim(cab,[V(sign*.27,.972,.162),V(sign*.27,.962,-.073),V(sign*.27,.85,-.219),V(sign*.27,.06,-.225)],icing,.018);
    const wrap=put(cab,new T.CylinderGeometry(.038,.012,.06,6),gold,.084*sign,.896,.203);
    wrap.rotation.z=-sign*Math.PI/2;
    for(let j=0;j<7;j++)bead(cab,cream,sign*j*.042,.971,.185,.029).scale.y=j%3===1?1.18:.82;
    for(let j=0;j<13;j++){
      const y=.1+.062*j,z=(j%3-1)*.095-.04;
      const bean=bead(cab,candy[j%5],sign*.283,y,z,.021);bean.scale.set(.65,1.74,1);bean.rotation.x=Math.sin(j*5);
    }
  }
  bead(cab,gold,0,.9,.217,.06).scale.z=.52;
  for(let i=0;i<3;i++)bead(cab,candy[i+1],.01+i*.082,.455,.236,.03).scale.y=.45;
  for(let i=0;i<9;i++)bead(cab,cream,(i-4)*.053,.39,.295,.012);
  bead(cab,ink,-.182,.452,.248,.041).scale.y=.3;
  rod(cab,gold,V(-.182,.455,.248),V(-.202,.505,.253),.011);
  bead(cab,red,-.202,.51,.253,.034);
  plaque(cab,choc,.163,.157,.03,.021,0,.2,.24);
  for(const sign of [-1,1]){
    plaque(cab,gold,.048,.095,.013,.008,sign*.038,.212,.26);
    plaque(cab,ink,.014,.061,.012,.004,sign*.038,.219,.27);
    for(let i=0;i<3;i++){
      const sprinkle=bead(cab,candy[(i+(sign===1?0:3))%5],sign*(i===1?.193:.14),.115+i*.092,.237,.019);
      sprinkle.scale.y=1.9;sprinkle.rotation.z=(i%2?.64:-.76);
    }
  }
  // The trim never moves independently. Bake its transforms once and
  // submit one batch per material and index layout. Keep the screen separate.
  for(const mat of new Set([cream,icing,gold,choc,ink,...candy])){
    for(const indexed of [true,false]){
      const parts=cab.children.filter(o=>o.material===mat && !!o.geometry.index===indexed);
      if(parts.length<2)continue;
      const merged=mergeGeometries(parts.map(o=>{
        o.updateMatrix();
        return o.geometry.clone().applyMatrix4(o.matrix);
      }));
      if(!merged)continue;
      for(const o of parts){cab.remove(o);o.geometry.dispose();}
      put(cab,merged,mat);
    }
  }
  return cab;
}

async function actors(mount,quality,onRestore) {
  const loader=new GLTFLoader();
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,0,.01,12);
  camera.position.z=5;
  scene.add(new T.HemisphereLight(0xe1eaff,0xd990b9,1.72));
  const key=new T.DirectionalLight(0xffe6cf,2.58);
  key.position.set(-2,4,5);scene.add(key);
  const rim=new T.DirectionalLight(0x91deff,3.8);
  rim.position.set(1,2,-3);scene.add(rim);
  const brushLight=new T.PointLight(0x82e0ff,0,0,2);
  scene.add(brushLight);
  const faceLight=new T.PointLight(0xffe3d8,0,0,2);
  scene.add(faceLight);
  const fill=new T.DirectionalLight(0xff9f61,.83);
  fill.position.set(4,1,1);scene.add(fill);
  let renderer,lost=false,closed=false;
  function lostGL(event){
    event.preventDefault();
    lost=true;
    mount.classList.remove('is-ready');
  }
  function restoredGL(){
    lost=false;
    mount.classList.add('is-ready');
    onRestore();
  }
  function close(){
    if(closed)return;
    closed=true;
    const materials=new Set(),textures=new Set();
    scene.traverse(o=>{
      if(!o.isMesh)return;
      o.geometry.dispose();
      for(const mat of [].concat(o.material))materials.add(mat);
    });
    for(const mat of materials){
      for(const v of Object.values(mat))if(v?.isTexture)textures.add(v);
      mat.dispose();
    }
    for(const tex of textures)tex.dispose();
    if(!renderer)return;
    renderer.domElement.removeEventListener('webglcontextlost',lostGL);
    renderer.domElement.removeEventListener('webglcontextrestored',restoredGL);
    renderer.domElement.remove();
    renderer.dispose();
    if(!lost)renderer.forceContextLoss();
  }
  async function load(name){
    const src=new URL('../../assets/club/models/'+name+'.glb',import.meta.url);
    const obj=(await loader.loadAsync(src.href)).scene;
    const box=new T.Box3().setFromObject(obj), ctr=box.getCenter(new T.Vector3());
    const k=1/(box.max.y-box.min.y);
    obj.scale.setScalar(k);obj.position.set(-ctr.x*k,-box.min.y*k,-ctr.z*k);
    const group=new T.Group();group.add(obj);scene.add(group);return group;
  }
  let cat,cab,wand,orb,book,motion;
  try {
    cat=await load('witch_cat_art');
    if(!mount.isConnected){close();return null;}
    renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.domElement.className='sw-cast';
    renderer.domElement.addEventListener('webglcontextlost',lostGL);
    renderer.domElement.addEventListener('webglcontextrestored',restoredGL);
    ({wand,orb,book,motion}=dressWizard(cat));
    cab=cabinet(onRestore);scene.add(cab);
  } catch(e) {close();throw e;}
  mount.append(renderer.domElement);
  const halo=document.createElement('div');halo.className='sw-wand';mount.append(halo);
  const ground=document.createElement('canvas');
  ground.addEventListener('contextrestored',onRestore);
  ground.className='sw-ground';mount.prepend(ground);
  // Project the corners of the plinth onto the stage. The shadow touches
  // both visible faces, and the polished floor reflects just their feet.
  function groundActors(w,h,left,top){
    const scale=Math.min(quality.spec.maxDpr,devicePixelRatio);
    const y0=.68*h;
    ground.width=w*scale;ground.height=(h-y0)*scale;
    const c=ground.getContext('2d');c.scale(scale,scale);c.translate(0,-y0);
    function project(x,z){
      const p=cab.localToWorld(V(x,-.01,z));
      return [h*p.x,h*(1-p.y)];
    }
    const a=project(-.287,.24),b=project(.287,.24),d=project(.287,-.24),e=project(-.287,-.24);
    const unit=cab.scale.y*h;
    const src=renderer.domElement;
    // Read the resolved scene only once per layout, never during a cast.
    const bottom=Math.max(a[1],b[1]);
    const depth=Math.max(2,Math.min(unit*.21,h-bottom));
    c.save();c.beginPath();c.moveTo(a[0]-unit*.09,a[1]);c.lineTo(...a);c.lineTo(...b);c.lineTo(...d);
    c.lineTo(d[0]+unit*.09,d[1]);c.lineTo(d[0]+unit*.09,bottom+depth);c.lineTo(a[0]-unit*.09,bottom+depth);c.closePath();c.clip();
    c.save();c.translate(0,bottom*2);c.scale(1,-1);c.globalAlpha=.27;
    c.filter='blur(3px)';c.drawImage(src,left,top,w-left,h-top);c.restore();
    const fade=c.createLinearGradient(0,bottom,0,bottom+depth);
    fade.addColorStop(0,'black');fade.addColorStop(1,'transparent');
    c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,y0,w,h);c.restore();
    for(const [blur,offset,opacity] of [[.055,.019,.68],[.018,.006,.93],[.006,0,.97]]){
      c.save();c.translate(-unit*offset,unit*offset);
      c.filter='blur('+Math.max(.7,unit*blur*scale)+'px)';
      c.fillStyle='rgba(12,3,33,'+opacity+')';
      c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);c.lineTo(...e);c.closePath();c.fill();
      c.restore();
    }
    const feet=cat.scale.y*h;
    c.save();c.translate(cat.position.x*h,h*(1-cat.position.y));c.scale(feet,.14*feet);
    const shade=c.createRadialGradient(0,0,.02,0,0,.41);
    shade.addColorStop(0,'#090221f5');shade.addColorStop(.4,'#0c0325cc');shade.addColorStop(1,'#0c032500');
    c.fillStyle=shade;c.fillRect(-.44,-.44,.88,.88);c.restore();
  }
  let pixels,origin,compactBounds,areaW,areaH;
  function resolution(){
    if(lost||!areaW)return;
    const size=quality.computeSize(areaW,areaH);
    const scale=Math.min(devicePixelRatio,quality.spec.maxDpr,size.w/areaW,size.h/areaH,
      Math.sqrt(1050000/(areaW*areaH))) * (quality.tier===0?.8:1);
    const x=Math.ceil(areaW*scale),y=Math.ceil(areaH*scale);
    if(renderer.domElement.width!==x||renderer.domElement.height!==y)renderer.setSize(x,y,false);
  }
  function reflect(board){
    if(lost||!pixels)return;
    cab.userData.reflect(board);renderer.render(scene,camera);
  }
  function pose(t,idle=0){
    if(lost||!pixels)return;
    // A short preparation, a forward sweep, then a slower return. The wand
    // shares the shoulder pivot with the sleeve, with extra wrist rotation.
    const ease=(a,b)=>T.MathUtils.smoothstep(t,a,b);
    const ready=ease(0,.15)-ease(.15,.32);
    const strike=ease(.1,.32)-ease(.42,1);
    const look=ease(0,.26)-ease(.52,.98);
    const lift=.395*strike+.16*ready;
    const wave=Math.sin(t*Math.PI)**2;
    motion.set(.32*look-.14*idle, .12*ready-.085*look+.14*idle,
      lift, .25*wave*Math.sin(t*6.28-1)-.25*idle);
    wand.position.set(-.105-.101*Math.cos(lift)-.003*Math.sin(lift),
      .345+.101*Math.sin(lift)-.003*Math.cos(lift),.185);
    wand.rotation.z=.49-.36*ready+.64*strike;
    book.rotation.x=.34+.17*idle-.12*wave;
    book.rotation.z=.06+.085*wave;
    orb.scale.setScalar(1+.36*ready+.15*strike);
    const brush=orb.getWorldPosition(new T.Vector3());
    brushLight.position.copy(brush);brushLight.position.z+=cat.scale.x*.18;
    brushLight.intensity=(.04+.085*ready+.13*strike)*cat.scale.x**2;
    origin[0]=brush.x*pixels;origin[1]=(1-brush.y)*pixels;
    halo.style.left=origin[0]+'px';halo.style.top=origin[1]+'px';
    renderer.render(scene,camera);
  }
  function fit(w,h,wide,head,bottom){
    const ratio=w/h;
    // Keep the 3D framebuffer confined to the actors' part of the window.
    const left=wide?Math.floor(w*.49):0,top=wide?Math.floor(.19*h):Math.floor(.63*h);
    renderer.domElement.style.cssText='position:absolute;left:'+left+'px;top:'+top+'px;width:'+(w-left)+'px;height:'+(h-top)+'px';
    camera.top=(h-top)/h;
    camera.left=left/h;camera.right=ratio;camera.updateProjectionMatrix();
    areaW=w-left;areaH=h-top;resolution();
    const scale=wide?Math.min(.58,ratio*.272):Math.min(.27,ratio*.31,bottom/h);
    const base=wide?.083:6/h;cat.rotation.y=-.18;
    const ch=Math.min(scale*.955,Math.max(.18,.809-head/h));
    const cx=ratio*(wide?.644:.425), ax=ratio*(wide?.848:.67);
    const floor=Math.max(.137,.184-Math.max(0,h-350)*.00022);
    cat.position.set(cx,base,1);
    cat.scale.setScalar(scale);
    faceLight.position.set(cx+.046*scale,base+.6*scale,1+.66*scale);
    faceLight.intensity=.22*scale*scale;
    if(wide){
      cab.position.set(ax,floor,0);
      cab.scale.setScalar(ch);cab.rotation.set(.105,-.5,0,'YXZ');
    }else{
      // Frame the actual rotated mesh, including icing and feet. Show more
      // of the monitor at small sizes, keeping its aspect close to the board.
      cab.rotation.set(.085,-.33,0,'YXZ');
      if(!compactBounds){
        cab.position.set(0,0,0);cab.scale.set(1.22,1,1);
        compactBounds=new T.Box3().setFromObject(cab,true);
      }
      const {min,max}=compactBounds;
      const k=Math.min(scale/(max.y-min.y),ratio*.215/(max.x-min.x));
      cab.scale.set(1.22*k,k,k);
      cab.position.set(ax-k*(min.x+max.x)/2,base-k*min.y,0);
    }
    pixels=h;origin=[0,0];
    halo.style.width=scale*h*.112+'px';
    pose(0);
    groundActors(w,h,left,top);
    return origin;
  }
  return {fit,pose,close,reflect,resolution};
}

// This layer stays behind the actors and never intercepts board gestures.
function makeBat(kind){
  const bat=document.createElement('div');
  bat.className='sw-bat '+kind;
  bat.setAttribute('aria-hidden','true');
  bat.append(document.createElement('b'));
  return bat;
}

function nightSky(mount){
  const sky=document.createElement('div');
  sky.className='sw-night';sky.setAttribute('aria-hidden','true');
  sky.innerHTML='<div class="sw-night-moon"></div>';
  for(const [x,y,size] of [[6,30,6],[23,11,4],[50,87,4],[61,12,7],[87,34,6],[95,60,4]]){
    const spark=document.createElement('i');
    spark.style.cssText='left:'+x+'%;top:'+y+'%;width:'+size+'px';
    sky.append(spark);
  }
  mount.append(sky);
}

export async function createWorkshop(mount,board,reduced,audio){
  nightSky(mount);
  // Same controller as the factory. Sample active rAF intervals only,
  // never idle pauses or the intentionally capped character frame rate.
  const quality=new QualityController();
  let elapsed=0,work=0,samples=0,previous=0;
  function sample(now,cost){
    const dt=now-previous;
    if(previous && dt>0){
      elapsed+=dt;work+=cost;samples++;
      if(elapsed>=1000){
        if(quality.adapt(work/samples,60,elapsed/samples)){
          view?.resolution();
          view?.pose(Math.min(1,(now-cast)/840));
        }
        elapsed=work=samples=0;
      }
    }
    previous=now;
  }
  const host=mount.parentElement, fx=document.createElement('canvas');
  fx.className='sw-spell';fx.setAttribute('aria-hidden','true');host.append(fx);
  const ctx=fx.getContext('2d');
  let view,w,h,tip,mirror,frame=0,lastPose=0,last=-Infinity,voice,cast=-Infinity,trails=[],ended=false;
  let clip,serial=0,idleTimer,idleFrame;
  function quiet(){
    serial++;
    if(voice){voice.stop();voice=null;}
  }
  async function speak(bus){
    const id=++serial;
    try{
      clip??=fetch(new URL('../../assets/club/voices/wizard_cat.wav',import.meta.url))
        .then(r=>r.arrayBuffer()).then(buf=>bus.ctx.decodeAudioData(buf));
      const buffer=await clip;
      if(id!==serial||ended||document.hidden||!audio())return;
      const src=voice=bus.ctx.createBufferSource();
      src.buffer=buffer;src.connect(bus.output);
      src.onended=()=>{src.disconnect();if(src===voice)voice=null;};
      src.start();
    }catch{clip=null;}
  }
  function stopIdle(){
    clearTimeout(idleTimer);cancelAnimationFrame(idleFrame);
  }
  // An occasional glance down at the book. No continuous idle render loop.
  function rest(){
    stopIdle();
    if(ended||reduced||!view||document.hidden||!quality.tier)return;
    idleTimer=setTimeout(()=>{
      if(document.hidden||host.querySelector('.sw-over:not(:has(.is-intro))')||!mount.offsetWidth){rest();return;}
      const start=performance.now();
      function read(now){
        const p=Math.min(1,(now-start)/1480);
        if(now-lastPose>=42||p===1){view.pose(0,Math.sin(p*Math.PI)**2);lastPose=now;}
        if(p<1)idleFrame=requestAnimationFrame(read);
        else rest();
      }
      idleFrame=requestAnimationFrame(read);
    },4700);
  }
  function reflect(){
    clearTimeout(mirror);
    if(!ended&&!document.hidden)mirror=setTimeout(()=>view?.reflect(board),150);
  }
  const flights=new Set();
  function clearFlights(){
    for(const a of flights){a.effect?.target?.remove();a.cancel();}
    flights.clear();
  }
  function releaseBat(x,y,cell,delay){
    if(flights.size>=2)return;
    const bat=makeBat('sw-flying');
    const size=Math.min(cell*1.35,84), dir=x<w*.5?1:-1;
    bat.style.cssText=`left:${x}px;top:${y}px;width:${size}px`;
    host.append(bat);
    const bend=dir*(.8+.28*(flights.size%3))*size;
    const pose=(offset,dx,dy,angle,scale,opacity=1)=>({
      offset,opacity,transform:`translate(-50%,-50%) translate(${dx}px,${dy}px) rotate(${angle*dir}deg) scale(${scale})`
    });
    const a=bat.animate([
      pose(0,0,0,0,.15,0),pose(.13,0,-cell*.24,-10,1.08),
      pose(.33,bend*.42,-cell,14,.93),pose(.55,bend,-cell*1.28,4,.83),
      pose(.78,bend*1.36,-cell*2.2,-17,.61,.94),
      pose(1,bend*1.15,-cell*3.65,-22,.23,0)
    ],{delay:delay+70,duration:910+flights.size%3*60,fill:'both'});
    flights.add(a);
    a.oncancel=a.onfinish=()=>{bat.remove();flights.delete(a);};
  }
  function reset(){
    if(ended)return;
    previous=0;
    clearFlights();
    clearTimeout(mirror);
    quiet();stopIdle();trails=[];last=cast=-Infinity;
    cancelAnimationFrame(frame);frame=0;
    w=mount.clientWidth;h=mount.clientHeight;
    if(!w||!h||document.hidden)return;
    const k=Math.min(devicePixelRatio,1.25,Math.sqrt(1500000/(w*h)));
    fx.width=w*k;fx.height=h*k;ctx.scale(k,k);
    const wide=host.classList.contains('has-room-side');
    const head=(host.querySelector('.sw-mapgo')?.getBoundingClientRect().bottom||0)-mount.getBoundingClientRect().top+8;
    const gap=mount.getBoundingClientRect().bottom-board.getBoundingClientRect().bottom;
    const bottom=gap-21;
    mount.style.setProperty('--stage-gap',Math.floor(gap)+'px');
    reflect();
    tip=view?.fit(w,h,wide,Math.max(head,h*.32),Math.max(.1*h,bottom)) || [w*(wide?.66:.43),h*(wide?.7:.84)];
    rest();
  }
  function draw(now){
    const start=performance.now();
    frame=0;ctx.clearRect(0,0,w,h);
    const t=Math.max(0,(now-cast)/840);
    if(view && t>=0 && t<1.1 && now-lastPose>=([49,40,32][quality.tier])){lastPose=now;view.pose(Math.min(t,1));}
    if(document.hidden){trails=[];view?.pose(0);rest();return;}
    trails=trails.filter(s=>now-s.time<780);
    for(const s of trails){
      const age=now-s.time,p=age/600;
      if(age>=0 && age<385){
        const power=1-age/385;
        ctx.save();
        ctx.beginPath();ctx.moveTo(...tip);
        const length=Math.hypot(s.x-tip[0],s.y-tip[1]);
        const steps=Math.max(9,Math.ceil(length/18));
        for(let i=1;i<=steps;i++){
          const u=i/steps,phase=i*731+Math.floor(age/48)*531;
          const jitter=Math.sin(Math.PI*u)*Math.min(16,length*.08);
          ctx.lineTo(tip[0]+u*(s.x-tip[0])+Math.sin(phase*7)*jitter,
            tip[1]+u*(s.y-tip[1])-Math.sin(Math.PI*u)*s.arc+Math.cos(phase)*jitter);
        }
        ctx.lineJoin='round';ctx.lineCap='round';
        for(const [ink,width,a] of [['#806aff',9,.26],['#8ce8ff',3,.9],['#fff',1.45,1]]){
          ctx.globalAlpha=power*a;ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.stroke();
        }
        ctx.beginPath();ctx.arc(s.x,s.y,4+24*(1-power),0,Math.PI*2);ctx.stroke();
        ctx.restore();
      }
      for(let j=0;j<6;j++){
        const u=p-j*.021;if(u<=0||u>=1)continue;
        const x=s.x+(tip[0]-s.x)*u,y=s.y+(tip[1]-s.y)*u-4*s.arc*u*(1-u);
        const size=(j===0?8:3)*(1-j/16);
        ctx.save();ctx.translate(x,y+Math.sin(j*5+u*9)*j*.5);ctx.rotate(u*3+j);
        ctx.globalAlpha=Math.min(1,(1-u)*7);
        ctx.fillStyle=j%2?'#ffcd68':'#fffeed';
        ctx.beginPath();ctx.moveTo(size,0);
        for(let i=0;i<4;i++){ctx.quadraticCurveTo(0,0,0,size);ctx.rotate(Math.PI/2);}
        ctx.fill();ctx.restore();
      }
    }
    if(t>0 && t<1.6){
      ctx.save();ctx.translate(...tip);
      for(let j=0;j<9;j++){
        const a=j*2.4+t*1.7,u=(t-.017*j)/1.23;
        if(u<=0||u>=1)continue;
        const rad=Math.min(h,w)*(.038+.012*(j%5))*Math.sqrt(u);
        ctx.save();ctx.translate(rad*Math.cos(a),rad*Math.sin(a)-u*25);
        ctx.globalAlpha=Math.sin(Math.PI*u);ctx.rotate(a);
        ctx.fillStyle=['#fff5be','#ffd46b','#96f6ff','#fface9'][j%4];
        const size=2+j%5;
        ctx.beginPath();ctx.moveTo(size,0);
        for(let i=0;i<4;i++){ctx.quadraticCurveTo(0,0,0,size);ctx.rotate(Math.PI/2);}
        ctx.fill();ctx.restore();
      }
      ctx.restore();
    }
    sample(now,performance.now()-start);
    if(trails.length||t<1.6)frame=requestAnimationFrame(draw);
    else {previous=0;view?.pose(0);rest();}
  }
  const resize=new ResizeObserver(reset);resize.observe(mount);resize.observe(board);reset();
  document.addEventListener('visibilitychange',reset);
  fx.addEventListener('contextrestored',reset);
  actors(mount,quality,reset).then(scene=>{if(!scene)return;if(ended)scene.close();else {view=scene;mount.classList.add('is-ready');reset();}})
    .catch(e=>console.warn('Burves 3D aina',e));
  return {reset,quiet,reflect,send(hits,chain,art,nx,ny){
    if(!tip||document.hidden)return;
    const moons=hits.filter(a=>a.t===17&&!a.born);
    if(!hits.length)return;
    const now=performance.now();
    if((moons.length||chain>=3)&&now-last>6500){
      const bus=audio();
      if(bus){quiet();speak(bus);last=now;}
    }
    if(reduced)return;
    const b=board.getBoundingClientRect(),r=mount.getBoundingClientRect();
    const bat=chain>=3 && quality.tier && hits.find(hit=>!hit.born);
    if(bat)releaseBat(b.left-r.left+(bat.x+.5)*b.width/nx,
      b.top-r.top+(bat.y+.5)*b.height/ny,b.width/nx,bat.delay||0);
    stopIdle();
    // A cascade can add more targets in mid-sweep without resetting the arm.
    if(now-cast>=740)cast=now;
    const targets=moons.length?moons:[hits[Math.floor(hits.length/2)]];
    targets.slice(0,3).forEach(({x,y},i)=>{
      trails.push({x:b.left-r.left+(x+.5)*b.width/nx,y:b.top-r.top+(y+.5)*b.height/ny,
        time:Math.max(now,cast+165)+36*i,arc:(.08+i*.035)*h});
    });
    trails=trails.slice(quality.tier?-3:-1);
    if(!frame)frame=requestAnimationFrame(draw);
  },close(){
    document.removeEventListener('visibilitychange',reset);
    ended=true;clearFlights();stopIdle();clearTimeout(mirror);resize.disconnect();cancelAnimationFrame(frame);quiet();view?.close();fx.remove();}};
}
