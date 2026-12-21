// One short-lived focal point per clear. Coordinates and velocities are in cells.
// Both games supply their own clock and canvas. Nothing runs on an idle board.
const inks = ['#ff388e','#ffac19','#18ddff','#b573ff','#39f3ae','#ff5542'];
const cache = new Map();
const clamp = x => Math.max(0, Math.min(1,x));

function stamp(key, w, h, draw) {
  if (!cache.has(key)) {
    const c=document.createElement('canvas');
    c.width=w; c.height=h;
    draw(c.getContext('2d'));
    cache.set(key,c);
  }
  return cache.get(key);
}

function flare(ink) {
  return stamp('flare'+ink,256,256,g=>{
    g.translate(128,128);
    const a=g.createRadialGradient(0,0,6,0,0,126);
    a.addColorStop(0,'#fff'); a.addColorStop(.19,'#fffce7');
    a.addColorStop(.32,ink+'ec'); a.addColorStop(.61,ink+'65'); a.addColorStop(1,ink+'00');
    g.fillStyle=a;g.fillRect(-128,-128,256,256);
    for(let i=0;i<18;i++){
      const len=i%3===0?122:61+(i*29%48), w=i%3===0?9:4;
      g.rotate(.349066);
      const ray=g.createLinearGradient(0,0,len,0);
      ray.addColorStop(0,'#fff');ray.addColorStop(.42,'#fffddd');ray.addColorStop(1,ink+'00');
      g.fillStyle=ray;
      g.beginPath();g.moveTo(6,-w);g.lineTo(len,0);g.lineTo(6,w);g.fill();
    }
  });
}
function ribbon(ink) {
  return stamp('ray'+ink,256,96,g=>{
    const a=g.createLinearGradient(0,0,0,96);
    for(const [t,col] of [[0,ink+'00'],[.18,ink+'70'],[.31,ink],[.398,'#fff6b8'],[.44,'#ffffff'],[.56,'#ffffff'],[.63,'#fffbdc'],[.73,ink],[1,ink+'00']])a.addColorStop(t,col);
    g.fillStyle=a;g.fillRect(0,0,256,96);
    g.fillStyle='#fffbea';
    for (const [x,y,len] of [[2,25,142],[121,21,131],[58,72,178],[24,78,61]]){
      g.beginPath();g.moveTo(x,y);g.lineTo(x+len,y-1);g.lineTo(x+len*.6,y+2);g.fill();
    }
  });
}
// a cut crystal: four facets, the lit one white, the far one in shade
function sugar(ink) {
  return stamp('chip'+ink,48,64,g=>{
    const face=(col,...p)=>{g.fillStyle=col;g.beginPath();p.forEach(([x,y])=>g.lineTo(x,y));g.fill();};
    face(ink,[24,1],[43,20],[33,62],[14,55],[5,17]);
    face('#ffffffd8',[24,1],[5,17],[20,24]);
    face('#ffffff70',[5,17],[20,24],[14,55]);
    face('#ffffff30',[24,1],[43,20],[20,24]);
    face('#0a103a48',[43,20],[33,62],[20,24]);
    g.strokeStyle='#fffbe6';g.lineWidth=1.6;g.lineJoin='round';g.beginPath();g.moveTo(24,1);g.lineTo(20,24);g.lineTo(14,55);g.stroke();
  });
}
// light thrown on the board round the clear
function lamp(ink) {
  return stamp('lamp'+ink,128,128,g=>{
    const a=g.createRadialGradient(64,64,0,64,64,64);
    a.addColorStop(0,'#fff3c4b0');a.addColorStop(.3,ink+'70');a.addColorStop(1,ink+'00');
    g.fillStyle=a;g.fillRect(0,0,128,128);
  });
}
// a thin gold ring running outward
function hoop() {
  return stamp('hoop',256,256,g=>{
    const a=g.createRadialGradient(128,128,88,128,128,127);
    a.addColorStop(0,'#ffc24a00');a.addColorStop(.62,'#ffc24a70');a.addColorStop(.86,'#fffbe0');a.addColorStop(1,'#ffc24a00');
    g.fillStyle=a;g.fillRect(0,0,256,256);
  });
}
function glint(){
  return stamp('star',64,64,g=>{
    const a=g.createRadialGradient(32,32,1,32,32,32);
    a.addColorStop(0,'white');a.addColorStop(.32,'#fffaa5b0');a.addColorStop(1,'#ffb32a00');
    g.fillStyle=a;g.fillRect(0,0,64,64);
    g.translate(32,32);g.fillStyle='white';g.beginPath();g.moveTo(0,-32);
    for(let n=0;n<4;n++){g.quadraticCurveTo(2,-2,32,0);g.rotate(Math.PI/2)}
    g.fill();
  });
}
function pearl(ink) {
  return stamp('drop'+ink,48,48,g=>{
    const a=g.createRadialGradient(16,12,2,23,22,22);
    a.addColorStop(0,'#fff');a.addColorStop(.32,'#ffe7bc');a.addColorStop(.66,ink);a.addColorStop(1,'#fff5cd');
    g.fillStyle=a;g.beginPath();g.moveTo(23,1);g.bezierCurveTo(15,9,-9,41,23,46);g.bezierCurveTo(55,41,32,10,23,1);g.fill();
    g.fillStyle='white';g.beginPath();g.ellipse(17,21,3,7,.4,0,7);g.fill();
  });
}
// a spiral of stars: four arms winding out of a white core, in the piece's ink and gold
function spiral(ink) {
  return stamp('spiral'+ink,360,360,g=>{
    g.translate(180,180);g.globalCompositeOperation='lighter';
    const core=g.createRadialGradient(0,0,0,0,0,150);
    core.addColorStop(0,'#ffffff');core.addColorStop(.12,'#fff3c4c0');core.addColorStop(.4,ink+'60');core.addColorStop(1,ink+'00');
    g.fillStyle=core;g.fillRect(-180,-180,360,360);
    for(let i=0;i<520;i++){
      const t=(i*.618034)%1, spread=((i*37%101)/101-.5)*(.5+.5*t), a=(i%4)*Math.PI/2+t*4.4+spread, r=12+t*158;
      g.globalAlpha=(1-t)*.75+.2;
      g.fillStyle=t<.22?'#ffffff':i%3?ink:'#ffe08a';
      g.beginPath();g.arc(Math.cos(a)*r,Math.sin(a)*r,(i%11===0?4.2:1.9)*(1.25-t),0,7);g.fill();
    }
  });
}
// three crystals growing from one root, lit from the left
function cluster(ink) {
  return stamp('cluster'+ink,96,128,g=>{
    for(const [x,w,h,lean] of [[27,20,66,-9],[70,18,58,9],[48,28,118,1]]){
      const top=126-h, tip=x+lean, a=g.createLinearGradient(0,top,0,126);
      a.addColorStop(0,'#ffffff');a.addColorStop(.35,ink);a.addColorStop(1,ink+'30');
      g.fillStyle=a;g.beginPath();g.moveTo(tip,top);g.lineTo(x+w/2,top+h*.28);g.lineTo(x+w*.36,126);g.lineTo(x-w*.36,126);g.lineTo(x-w/2,top+h*.28);g.fill();
      g.fillStyle='#ffffff90';g.beginPath();g.moveTo(tip,top);g.lineTo(x-w/2,top+h*.28);g.lineTo(x-w*.36,126);g.lineTo(x-w*.1,126);g.lineTo(x-w*.06,top+h*.32);g.fill();
      g.fillStyle='#08103c38';g.beginPath();g.moveTo(tip,top);g.lineTo(x+w/2,top+h*.28);g.lineTo(x+w*.36,126);g.lineTo(x+w*.14,126);g.lineTo(x+w*.2,top+h*.32);g.fill();
    }
  });
}
// the tail of anything that flies: a point behind, full light at the head
function tail(ink) {
  return stamp('tail'+ink,256,48,g=>{
    for(const [w,c0,c1] of [[24,ink+'00',ink+'d0'],[10,'#fff3c400','#ffffff']]){
      const a=g.createLinearGradient(0,0,256,0);a.addColorStop(0,c0);a.addColorStop(1,c1);
      g.fillStyle=a;g.beginPath();g.moveTo(0,24);g.quadraticCurveTo(170,24-w*.7,238,24-w);g.arc(238,24,w*.72,-1.57,1.57);g.quadraticCurveTo(170,24+w*.7,0,24);g.fill();
    }
  });
}
function image(g,pic,x,y,size,angle=0) {
  if(size<.01 || !pic?.width)return;
  g.save();g.translate(x,y);g.rotate(angle);
  const ratio=size/Math.max(pic.width,pic.height);
  g.drawImage(pic,-pic.width*ratio/2,-pic.height*ratio/2,pic.width*ratio,pic.height*ratio);
  g.restore();
}

// Lead the moving front by the same 18 ms per cell used for the clearing wave.
function lane(g,m,vertical,age,alpha) {
  const pos=vertical?m.y:m.x, length=vertical?m.rows:m.cols;
  const ink=m.syrup?(vertical?inks[1]:inks[0]):m.ink;
  g.save();
  if(vertical)g.rotate(Math.PI/2);
  const height=(m.power===3?1.08:.83)*(.75+.25*Math.sin(age*12));
  for (const side of [-1,1]){
    const end=side<0?pos:length-pos, d=Math.min(end,age/.018+.26);
    if(d<=0)continue;
    g.save();g.scale(side,1);
    g.globalAlpha=alpha*clamp((.36-age)*5.5);
    g.drawImage(ribbon(ink),0,-height*.5,d,height);
    if(d<end)image(g,flare(ink),d,0,1.35);
    g.restore();
  }
  // crystals shoot up behind the front and sink back
  const gem=cluster(ink);
  for(let d=0;d<length;d++){
    const c=d+.5-pos, t=(age-Math.abs(c)*.018-.03)/.36;
    if(t<=0||t>=1)continue;
    const h=Math.sin(Math.PI*Math.sqrt(t))*(1.02+.28*Math.sin(d*2.3+pos)), side=vertical&&d%2?-1:1;
    g.save();g.translate(c,vertical?0:.42);g.scale(1,side);
    g.globalAlpha=Math.min(1,(1-t)*2.6);g.drawImage(gem,-.42,-h,.84,h);g.restore();
  }
  g.restore();
}
// The board itself bends as the wave runs through it: the picture already painted, drawn again a little larger inside a ring.
function lens(g,r,w,power) {
  const cv=g.canvas, m=g.getTransform();
  if(r<w)return;
  g.save();g.beginPath();g.arc(0,0,r,0,7);g.arc(0,0,r-w,0,7,true);g.clip();
  g.scale(1+power,1+power);
  g.drawImage(cv,-m.e/m.a,-m.f/m.d,cv.width/m.a,cv.height/m.d);
  g.restore();
}
function galaxy(g,ink,size,u) {
  const a=clamp(u*6)*clamp((1-u)*2.4), s=size*(.25+.75*(1-(1-u)**3))*(u>.7?1-(u-.7)*1.6:1);
  g.save();g.globalCompositeOperation='lighter';g.scale(1,.74);
  g.globalAlpha=a;image(g,spiral(ink),0,0,s,u*3.4);
  g.globalAlpha=a*.6;image(g,spiral('#18ddff'),0,0,s*.66,1-u*5.2);
  g.restore();
}
// Things with a flight of their own. Ages below zero wait for their turn.
const acts={
  // from one cell to another along an arc, then a small burst where it lands
  comet(g,m,quality){
    const {ink,fly}=m, t=clamp(m.age/fly), e=t*t*(1.6-.6*t);
    const pos=k=>[m.x0+(m.x1-m.x0)*k,m.y0+(m.y1-m.y0)*k-Math.sin(Math.PI*k)*m.arc];
    const [x,y]=pos(e);
    if(t<1){
      const [bx,by]=pos(Math.max(0,e-.04)), len=m.size*(1.2+3.6*t);
      g.globalAlpha=clamp(t*8);
      g.save();g.translate(x,y);g.rotate(Math.atan2(y-by,x-bx));g.drawImage(tail(ink),-len,-m.size*.42,len*1.06,m.size*.84);g.restore();
      image(g,flare(ink),x,y,m.size*1.5,t*5);
      for(let i=1,n=quality*4+3;i<n;i++){
        const [sx,sy]=pos(Math.max(0,e-i*.055));
        g.globalAlpha=clamp(t*8)*(1-i/n);image(g,glint(),sx+Math.sin(i*2.4)*.3,sy+Math.cos(i*3.1)*.26+i*.03,.36*m.size,i+t*6);
      }
      return;
    }
    const u=(m.age-fly)/(m.duration-fly), w=1-(1-u)**3;
    g.globalAlpha=1-u;g.save();g.globalCompositeOperation='lighter';image(g,hoop(),m.x1,m.y1,m.size*3.4*(.2+.8*w));g.restore();
    image(g,flare(ink),m.x1,m.y1,m.size*2.6*(.5+.5*w),u);
    for(let i=0;i<8;i++)image(g,i%2?glint():sugar(ink),m.x1+Math.cos(i*.785)*w*m.size*1.3,m.y1+Math.sin(i*.785)*w*m.size*1.3+u*u*.5,.3*m.size*(1-u*.5),i+u*4);
  },
  // up with a tail, then a double crown of sparks falling
  rocket(g,m,quality){
    const rise=.32, ink=m.ink;
    if(m.age<rise){
      const t=m.age/rise, y=m.y1+(1-t)*(1-t)*4.5;
      g.globalAlpha=t;g.save();g.translate(m.x1,y);g.rotate(-Math.PI/2);g.drawImage(tail(ink),-1.8,-.16,1.85,.32);g.restore();
      return;
    }
    const u=(m.age-rise)/(m.duration-rise), w=1-(1-u)**4, n=quality===2?22:quality===1?14:9;
    g.globalAlpha=clamp((1-u)*2);
    if(u<.4){g.save();g.globalCompositeOperation='lighter';image(g,lamp(ink),m.x1,m.y1,6*(1-u));g.restore();image(g,flare(ink),m.x1,m.y1,2.8*(1-u));}
    for(let i=0;i<n;i++){
      const a=i*2.4, r=(i%2?2.1:1.35)*w*m.size, x=m.x1+Math.cos(a)*r, y=m.y1+Math.sin(a)*r+u*u*1.5, len=.75*(1-u)+.1;
      g.save();g.translate(x,y);g.rotate(Math.atan2(Math.sin(a)*(1-u)*2+u*2.4,Math.cos(a)*(1-u)*2));g.drawImage(tail(i%2?ink:'#ffd24a'),-len,-.09,len,.18);g.restore();
      if(i%3===0)image(g,glint(),x,y,.42*(1-u*.6),i+u*5);
    }
  },
  nova(g,m,quality){
    const u=m.age/m.duration;
    g.save();g.translate(m.x1,m.y1);
    if(quality===2)lens(g,m.size*.62*(1-(1-u)**2),.5,.06*(1-u));
    galaxy(g,m.ink,m.size,u);
    g.globalAlpha=clamp((1-u)*3);image(g,flare(m.ink),0,0,m.size*.5*(1-u),u);
    g.restore();
  }
};
export class CandyImpact {
  current=null;
  extras=[];
  get active(){return !!this.current || this.extras.length>0}
  add(kind,o){if(this.extras.length<14)this.extras.push({kind,ink:'#ffc72f',size:1,arc:0,fly:.46,duration:.9,...o,age:-(o.wait||0)})}
  start({x,y,pic,tint=0,power=1,row=false,col=false,syrup=false,cols=10,rows=7}){
    if(!pic?.width || !Number.isFinite(x+y))return;
    if(this.current && this.current.power>power && this.current.age<.25)return;
    const ink=inks[tint%inks.length] || inks[0];
    const duration=[0,.31,.46,.56][power];
    this.current={x:x+.5,y:y+.5,pic,ink,power,row,col,syrup,cols,rows,age:0,duration};
  }
  reset(){this.current=null;this.extras.length=0}
  advance(dt){
    if(this.current && (this.current.age+=dt)>=this.current.duration)this.current=null;
    if(this.extras.length)this.extras=this.extras.filter(m=>(m.age+=dt)<m.duration);
  }
  paint(g,cell,quality=1){
    for(const e of this.extras)if(e.age>=0){g.save();g.scale(cell,cell);acts[e.kind](g,e,quality);g.restore();}
    const m=this.current;
    if(!m)return;
    const {age,duration,ink,power,pic}=m, u=age/duration;
    const big=power===3, small=power===1, wave=1-(1-u)**3;
    const alpha=clamp(u*14)*clamp((1-u)*3.2);
    const peak=1-(1-clamp(u*4))**3;
    const lift=small ? .14:big ? .35:.26;
    const y=-Math.min(m.y*.38,lift)*Math.sin(Math.PI*u);
    g.save();g.scale(cell,cell);g.translate(m.x,m.y);
    if(quality===2 && !small)lens(g,(big?4.6:2.9)*wave,big?.62:.42,(big?.085:.06)*(1-u));
    if(m.row)lane(g,m,false,age,alpha);
    if(m.col)lane(g,m,true,age,alpha);
    g.globalAlpha=alpha*clamp((1-u)*1.6);
    g.globalCompositeOperation='lighter';
    image(g,lamp(ink),0,0,(small?3.4:big?7:5.2));
    if(!small)image(g,hoop(),0,0,(big?5.6:3.8)*(.2+.8*wave));
    g.globalCompositeOperation='source-over';
    if(big && !m.row && !m.col)galaxy(g,ink,7.4,u);
    const fire=flare(ink);
    image(g,fire,0,y,(small?1.85:big?4.7:3.3)*(.56+.44*wave),u*.83);
    const n=(small?4:big?15:9)+(quality===2?3:quality===0?-3:0);
    const spark=glint(),chip=m.syrup?pearl(ink):sugar(ink);
    for(let i=0;i<n;i++){
      const angle=i*2.4+.42, r=(.4+wave*(small ? .6:big?2.36:1.55))*(.63+(i*37%100)*.004);
      const px=r*Math.cos(angle), py=r*Math.sin(angle)+u*(u*1.7-1.08);
      const size=(small ? .18:.32)*(1-.59*u);
      image(g,i%2?spark:chip,px,py,i%2?size*1.62:size,angle+u*4);
    }
    const size=(small?1.05:big?1.72:1.42)*(.55+.48*peak-.48*u*u);
    const shine=clamp((.9-u)*3)*clamp(12*u);
    g.globalAlpha=shine;
    if(big && (m.row || m.col)){
      // Smaller echoes travel only along the line being cleared.
      for(const s of [-1,1]){
        const d=s*(.57+wave*.97);
        const dx=m.row?d:0, dy=m.row?y:d;
        if(m.x+dx<.25 || m.y+dy<.25 || m.x+dx>m.cols-.25 || m.y+dy>m.rows-.25)continue;
        image(g,pic,dx,dy,size*.58,s*u*.51);
      }
    }
    image(g,pic,0,y,size,Math.sin(u*6.28)*.10);
    image(g,spark,size*.28,y-size*.26,size*.43,u);
    g.restore();
  }
}
