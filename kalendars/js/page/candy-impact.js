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
function sugar(ink) {
  return stamp('chip'+ink,48,48,g=>{
    g.beginPath(); g.moveTo(8,15);g.lineTo(25,2);g.lineTo(41,13);g.lineTo(32,43);g.lineTo(14,32);g.closePath();
    g.fillStyle=ink;g.fill();g.strokeStyle='#fffded';g.lineWidth=2;g.stroke();
    g.fillStyle='#fff';g.beginPath();g.moveTo(8,15);g.lineTo(25,2);g.lineTo(41,13);g.lineTo(22,18);g.fill();
    g.fillStyle='#ffffff83';g.beginPath();g.moveTo(8,15);g.lineTo(22,18);g.lineTo(32,43);g.fill();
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
  g.restore();
}
export class CandyImpact {
  current=null;
  start({x,y,pic,tint=0,power=1,row=false,col=false,syrup=false,cols=10,rows=7}){
    if(!pic?.width || !Number.isFinite(x+y))return;
    if(this.current && this.current.power>power && this.current.age<.25)return;
    const ink=inks[tint%inks.length] || inks[0];
    const duration=[0,.31,.46,.56][power];
    this.current={x:x+.5,y:y+.5,pic,ink,power,row,col,syrup,cols,rows,age:0,duration};
  }
  reset(){this.current=null}
  advance(dt){
    if(this.current && (this.current.age+=dt)>=this.current.duration)this.reset();
  }
  paint(g,cell,quality=1){
    const m=this.current;
    if(!m)return;
    const {age,duration,ink,power,pic}=m, u=age/duration;
    const big=power===3, small=power===1, wave=1-(1-u)**3;
    const alpha=clamp(u*14)*clamp((1-u)*3.2);
    const peak=1-(1-clamp(u*4))**3;
    const lift=small ? .14:big ? .35:.26;
    const y=-Math.min(m.y*.38,lift)*Math.sin(Math.PI*u);
    g.save();g.scale(cell,cell);g.translate(m.x,m.y);
    if(m.row)lane(g,m,false,age,alpha);
    if(m.col)lane(g,m,true,age,alpha);
    g.globalAlpha=alpha*clamp((1-u)*1.6);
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
