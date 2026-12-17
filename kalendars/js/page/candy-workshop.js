// The workshop is scenery for a Konfektes level. It owns no score or player state.
import { createCandyDioramaRuntime } from '../gallery/engine/diorama-3d.js?v=20261214e2';
import { QualityController } from '../gallery/engine/quality.js';

const beltTypes={20:0,21:0,14:1,23:1,17:2,15:3,19:4,18:5};
const actors={green_jelly:'pet_pufs',orange_cat:'feed_cat',wizard_cat:'wizard_click',
  red_devil:'pet_devil',cafe:'hamster_click',portal:'portal_click'};

export async function createWorkshop(mount,board,reduced,audio){
  const host=mount.parentElement;
  const quality=new QualityController();
  quality.setTier(2);
  // A 1x card still needs supersampling for thin whiskers and crown tips.
  const nativeSize=quality.computeSize.bind(quality);
  quality.computeSize=(w,h)=>nativeSize(w*Math.max(1,1.5/devicePixelRatio),h*Math.max(1,1.5/devicePixelRatio));
  let frame=0,last=0,ended=false,voice=null,serial=0,lastVoice=-Infinity,token=1,charge=0;
  let inView=true,fitFrame=0,activeUntil=0;
  const clips=new Map();
  function quiet(){
    serial++;
    if(voice){voice.stop();voice=null;}
  }
  async function speak(kind,direct=false){
    if(kind==='green_jelly')return; // Pufs still waves and feeds the aquarium silently.
    if(ended || document.hidden || !direct && performance.now()-lastVoice<5500)return;
    const bus=audio();
    if(!bus)return;
    quiet();
    const id=serial;
    lastVoice=performance.now();
    try{
      if(!clips.has(kind)){
        const url=new URL('../../assets/club/voices/'+kind+'.wav',import.meta.url);
        clips.set(kind,fetch(url).then(r=>r.arrayBuffer()).then(buf=>bus.ctx.decodeAudioData(buf)));
      }
      const clip=await clips.get(kind);
      if(id!==serial || ended || document.hidden || !audio())return;
      const src=voice=bus.ctx.createBufferSource();
      src.buffer=clip;
      src.playbackRate.value=.965+Math.random()*.07;
      src.connect(bus.output);
      src.onended=()=>{src.disconnect();if(src===voice)voice=null;};
      src.start();
    }catch{clips.delete(kind);}
  }

  const rt=await createCandyDioramaRuntime(mount,480,270,quality,{
    onClick(kind){
      activeUntil=performance.now()+2400;
      if(kind==='aquarium'){rt.dropAquariumFood(3);return;}
      if(kind==='boss_valve'||kind==='boss_chamber'){
        rt.nudgeValve(true);press.feed();speak('boss_chamber',true);return;
      }
      if(!actors[kind])return;
      rt.triggerReaction(actors[kind],1);
      if(kind!=='portal')speak(kind,true);
    },
    onPortalAbsorb(type){
      press.feed(type);
      rt.state.portalPulse=.85;
      rt.setOrder('workshop',++charge);
      if(charge===15){
        charge=0;rt.triggerReaction('overtake',3);rt.dropAquariumFood(4);speak('green_jelly');
      }
    }
  });
  const press=installPress(rt);
  // The press and belt share a 3x2 atlas. Use the same art for the
  // whole journey, including honey jars on alternate workshop visits.
  const belt=rt.scene.children.find(m=>m.isInstancedMesh && m.geometry.attributes.aType && m.material.uniforms?.uAtlas);
  const texture=belt?.material.uniforms.uAtlas.value;
  const painted=[];
  function syncBelt(art){
    if(!texture?.image?.getContext)return;
    const ctx=texture.image.getContext('2d');
    [20,23,17,15,19,18].forEach((t,i)=>{
      const sprite=art(t);
      if(painted[i]===sprite)return;
      painted[i]=sprite;
      const x=i%3*128,y=Math.floor(i/3)*128;
      ctx.clearRect(x,y,128,128);
      ctx.drawImage(sprite,x,y,128,128);
      texture.needsUpdate=true;
    });
  }
  const drops=document.createElement('div');
  drops.className='sw-delivery';
  const spout=document.createElement('div');
  spout.className='sw-spout';
  drops.append(spout);
  host.append(drops);
  function outlet(){
    const b=board.getBoundingClientRect(),v=mount.getBoundingClientRect(),d=drops.getBoundingClientRect();
    const cx=b.left+b.width*(host.classList.contains('has-room-side') ? .5 : .23),cy=b.bottom+10;
    const p=rt.getBeltDropScreenPos((cx-v.left)/v.width,(cy-v.top)/v.height);
    return {b,v,d,cy,x:v.left+p.x*v.width,y:v.top+p.y*v.height,size:Math.max(9,p.size*v.width||16)};
  }
  rt.setBoardOpen(true);
  rt.setOrder('workshop',0);
  const covered=()=>!inView || document.hidden || host.querySelector('.sw-over,.cw-ov');
  function fit(){
    const w=mount.clientWidth,h=mount.clientHeight;
    if(!w||!h||ended)return;
    rt.clearPendingDrops();
    rt.resize(w,h,false);
    const wide=host.classList.contains('has-room-side');
    const cam=rt.camera;
    cam.clearViewOffset();
    const lens=wide?Math.max(.63,1.04*h/w):1.39;
    cam.fov=2*Math.atan(lens)*180/Math.PI;
    cam.updateProjectionMatrix();
    rt.renderFrame(performance.now(),.016,false);
    const eye=rt.getTargetScreenCoords().portal;
    // Keep the 3D arch next to the board in landscape and below it on compact cards.
    cam.setViewOffset(w,h,w*(eye.x-(wide ? .75 : .55)),h*(eye.y-(wide ? .54 : .827)),w,h);
    cam.updateProjectionMatrix();
    rt.renderFrame(performance.now(),.016,false);
    const {d,cy,x,y}=outlet();
    spout.hidden=!wide || y<cy+24;
    Object.assign(spout.style,{left:(x-d.left)+'px',top:(cy-2-d.top)+'px',
      width:Math.min(146,(y-cy)*1.6)+'px',height:Math.min(60,(y-cy)*.69)+'px'});
  }
  let sleepTimer=0;
  function tick(now){
    frame=0;
    if(ended)return;
    if(now-last>=1000/(reduced?12:now<activeUntil?30:20)-1){
      const dt=Math.min(.1,(now-last)/1000);
      press.step(dt);
      rt.renderFrame(now,dt,true);
      last=now;
    }
    // During a quiet scene skip the display callbacks between 3D paints.
    // Keep active drops on the display clock so the belt and DOM stay in sync.
    const interval=1000/(reduced?12:now<activeUntil?30:20);
    const wait=interval-(performance.now()-last)-15;
    if(wait>8 && (reduced || now>=activeUntil)){
      sleepTimer=setTimeout(()=>{sleepTimer=0;if(!ended)frame=requestAnimationFrame(tick);},wait);
    }else frame=requestAnimationFrame(tick);
  }
  function resume(){
    if(covered()){
      clearTimeout(sleepTimer);sleepTimer=0;
      cancelAnimationFrame(frame);frame=0;quiet();rt.clearPendingDrops();
    }else if(!frame&&!sleepTimer&&!ended)frame=requestAnimationFrame(tick);
  }
  const visibility=new IntersectionObserver(entries=>{
    inView=entries[entries.length-1].isIntersecting;
    resume();
  });
  visibility.observe(mount);
  const resize=new ResizeObserver(()=>{
    if(!fitFrame)fitFrame=requestAnimationFrame(()=>{fitFrame=0;fit();});
  });
  resize.observe(mount);resize.observe(board);
  const overlay=new MutationObserver(resume);
  overlay.observe(host,{childList:true});
  document.addEventListener('visibilitychange',resume);
  fit();resume();
  return {
    quiet,
    reset(){quiet();charge=0;rt.setOrder('workshop',0);rt.setLevelMission(1,10,5,0,0,++token);fit();},
    send(hits,chain,art,cols,rows){
      if(ended||covered())return;
      const list=hits.filter(h=>!h.born && beltTypes[h.t]!=null).slice(0,6);
      if(!list.length)return;
      activeUntil=performance.now()+3600;
      if(sleepTimer){clearTimeout(sleepTimer);sleepTimer=0;frame=requestAnimationFrame(tick);}
      syncBelt(art);
      if(chain>=2 || list.length>=4){
        const actor=chain>=3?'red_devil':list.length>=5?'green_jelly':'wizard_cat';
        rt.triggerReaction(actors[actor],chain);
        speak(actor);
      }
      const {b,v,d,cy,x,y,size}=outlet();
      if(!v.width || !b.width)return;
      const slots=rt.dropMatchedCandies(list.map(h=>({type:beltTypes[h.t]})),reduced?0:460,token);
      if(reduced)return;
      const cell=b.width/cols;
      slots.forEach((slot,i)=>{
        const h=list[i],img=document.createElement('canvas');
        img.width=img.height=96;
        img.getContext('2d').drawImage(art(h.t),0,0,96,96);
        slot.sprite=img;drops.append(img);
        const point=(u,v,s,r,opacity=1)=>({transform:'translate('+(u-d.left-48)+'px,'+(v-d.top-48)+'px) rotate('+r+'deg) scale('+s/96+')',opacity});
        const sx=b.left+(h.x+.5)*cell,sy=b.top+(h.y+.5)*b.height/rows;
        const motion=img.animate([point(sx,sy,cell*.55,0,0),
          {...point(sx,sy+6,cell*.76,12),offset:.14},
          {...point((sx+x)/2,sy+(cy-sy)*.55,cell*.55,35),offset:.48},
          {...point(x,Math.min(y-size,cy),size*1.18,12),offset:.76,easing:'ease-in'},
          point(x,y,size,0)],{duration:460,fill:'both'});
        motion.startTime=slot.atMs-460;
      });
    },
    close(){
      ended=true;clearTimeout(sleepTimer);visibility.disconnect();cancelAnimationFrame(fitFrame);cancelAnimationFrame(frame);resize.disconnect();overlay.disconnect();
      document.removeEventListener('visibilitychange',resume);
      quiet();rt.clearPendingDrops();drops.remove();rt.dispose();
    }
  };
}

// Match the *opening* of the peppermint arch, including its straight feet.
// The existing vortex shader samples a circular texture. Map the arch's
// boundary inside that circle so rotation never exposes the wall behind it.
function fillArch(T,disc){
  const vertices=[0,.87,0],uv=[.5,.5],indices=[];
  const point=(x,y)=>{
    vertices.push(x,y,0);
    uv.push(.5+x/1.1,.5+(y-.87)/1.8);
  };
  for(let i=0;i<=32;i++)point(.55*Math.cos(i*Math.PI/32),1.22+.55*Math.sin(i*Math.PI/32));
  for(let i=1;i<=16;i++)point(-.55,1.22-i*1.25/16);
  for(let i=1;i<=16;i++)point(-.55+i*1.1/16,-.03);
  for(let i=1;i<16;i++)point(.55,-.03+i*1.25/16);
  const count=vertices.length/3-1;
  for(let i=1;i<=count;i++)indices.push(0,i,i%count+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  // Remap the corners per fragment, so no triangle edge crosses the swirl.
  disc.material.fragmentShader=disc.material.fragmentShader.replace(
    'float r = length(p);',
    'p *= .955*sqrt(1.0-.5*p.yx*p.yx); float r = length(p);'
  );
  disc.material.needsUpdate=true;
  disc.geometry.dispose();disc.geometry=geo;
  disc.scale.setScalar(1);disc.position.set(0,0,.014);
}

// Reuse the room's glass, brass fittings, valve and lights. Only this
// Konfektes instance has the three candy moulds inside the chamber.
function installPress(rt){
  const T=rt.THREE;
  let tank;
  rt.scene.traverse(obj=>{
    if(obj.material?.uniforms?.uNebula)fillArch(T,obj);
    if(obj.userData.rgKind==='boss_chamber' && obj.geometry?.type==='CylinderGeometry')tank=obj.parent;
  });
  if(!tank)return {feed(){},step(){}};
  for(const group of tank.children){
    if(group.children.some(m=>m.material?.map && m.material.map===m.material.emissiveMap))group.visible=false;
  }
  const syrup=[0xff1649,0x04c8ff,0xffc900,0xff349b,0xff6713,0x43f63e];
  const pending=[];
  const mesh=(geometry,material,x,y,z)=>{
    const m=new T.Mesh(geometry,material);
    m.position.set(x,y,z);tank.add(m);return m;
  };
  const glaze=color=>new T.MeshPhongMaterial({color,specular:0xffffff,shininess:27,emissive:color,emissiveIntensity:.32,toneMapped:false});
  const gold=glaze(0xffaf32);
  const pipe=new T.CylinderGeometry(.095,.064,.125,20);
  const band=new T.CylinderGeometry(.087,.087,.038,20);
  const ball=new T.SphereGeometry(1,20,14);
  const heart=new T.Shape();
  heart.moveTo(0,-.113);
  heart.bezierCurveTo(-.25,.04,-.076,.175,0,.069);
  heart.bezierCurveTo(.076,.175,.25,.04,0,-.113);
  const star=new T.Shape();
  for(let i=0;i<10;i++){
    const r=i%2 ? .077 : .132,a=Math.PI*(.5+i/5);
    star[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);
  }
  star.closePath();
  const mould=s=>new T.ExtrudeGeometry(s,{depth:.038,bevelSize:.02,bevelThickness:.036,bevelSegments:5}).translate(0,0,-.019);
  const shapes=[mould(heart),mould(star),new T.TorusGeometry(.098,.047,12,32)];
  const jelly=new T.ShaderMaterial({
    uniforms:{time:{value:0},tint:{value:new T.Color(0xff3293)}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 v;uniform float time;uniform vec3 tint;
      void main(){
        float wave=.7+.07*sin(10.*v.x+time*3.)+.035*cos(17.*v.x-time*4.);
        float d=wave-v.y;
        if(d<0.) discard;
        vec3 c=mix(tint*.55,tint+vec3(.16,.07,.07),v.y)+vec3(.82,.66,.55)*exp(-d*29.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  mesh(new T.PlaneGeometry(1.11,.47),jelly,0,.366,-.055);
  const shine=new T.MeshBasicMaterial({color:0xfff5cc});
  const bubbles=new T.InstancedMesh(ball,shine,16);
  tank.add(bubbles);
  const dummy=new T.Object3D();
  const heads=[-.34,0,.34].map((x,i)=>{
    const material=glaze(syrup[i]);
    mesh(pipe,gold,x,1.33,.03);
    mesh(band,material,x,1.27,.03);
    const stream=mesh(ball,material,x,1.16,.04);
    const candy=mesh(shapes[i],material,x,.72,.045);
    return {stream,candy,material,phase:i/3,shape:i};
  });
  let time=0,speed=1,batch=0;
  function step(dt){
    speed=Math.max(1,speed-dt*.72);
    time+=dt*speed;
    jelly.uniforms.time.value=time;
    heads.forEach(h=>{
      h.phase+=dt*speed*.56;
      if(h.phase>=1){
        h.phase-=1;
        const id=pending.shift()??(++batch+2)%syrup.length;
        h.shape=(h.shape+1)%shapes.length;
        h.candy.geometry=shapes[h.shape];
        h.material.color.setHex(syrup[id]);h.material.emissive.copy(h.material.color);
        jelly.uniforms.tint.value.copy(h.material.color);
      }
      const p=h.phase;
      const length=.46*Math.min(1,p*6)*Math.max(0,Math.min(1,(.47-p)*8));
      h.stream.visible=length>.001;
      h.stream.position.y=1.27-length*.5;
      h.stream.scale.set(.041,length*.5+.016,.041);
      const fall=Math.max(0,(p-.52)/.48);
      const size=Math.min(1,.05+p*3.1)*(1-.98*Math.pow(fall,6));
      h.candy.scale.set(size,size*(1+.1*Math.sin(p*15)),size);
      h.candy.position.y=.81-.49*fall*fall;
      h.candy.rotation.set(-.16,.42*Math.sin(time*2+h.shape),.14*Math.sin(time*3)+fall*.45);
    });
    for(let i=0;i<16;i++){
      const p=(time*(.47+i%4*.08)+i*.382)%1;
      dummy.position.set(.49*Math.sin(i*31.7+Math.sin(time+i)*.15),.17+.38*p,.091);
      dummy.scale.setScalar((.009+.016*(i%3)/2)*Math.sin(Math.PI*p));
      dummy.updateMatrix();bubbles.setMatrixAt(i,dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate=true;
  }
  step(0);
  return {step,feed(id){if(id!=null && !pending.includes(id) && pending.length<6)pending.push(id);speed=2.1;}};
}
