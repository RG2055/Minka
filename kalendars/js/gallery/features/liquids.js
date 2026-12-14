// The tray texture only changes on progress. Moving surfaces, foam and sparks
// share the existing effects canvas, including on devices without the relief layer.
export class Liquids {
  constructor(board,mode) {
    this.mode=mode;
    this.water=mode==='soda';
    this.hot=mode==='lava'||mode==='ember';
    this.surface=null;
    this.bursts=[];
    this.reduced=board.reduced;
  }

  update(b,t) {
    const cells=b.ice(), C=b.cell, P=b.pad;
    if(this.last?.size===cells.size)return;
    const goal=b.order().goal;
    const now=new Set(cells.keys());
    if(this.last && !this.reduced){
      for(const k of this.last)if(!now.has(k)){
        this.bursts.push({x:P+(k%7+.5)*C,y:P+(Math.floor(k/7)+.5)*C,t});
      }
    }
    this.last=now;
    this.bottom=Math.floor(Math.max(...now)/7);
    this.from=this.surface;
    this.target=P+C*7*(.04+.72*cells.size/goal);
    this.changed=t;
    if(this.from==null||this.reduced)this.surface=this.from=this.target;
    b._paintWell();
    const g=b.well.getContext('2d');
    for(const k of now){
      const row=Math.floor(k/7),x=P+k%7*C,y=P+row*C;
      const active=row===this.bottom;
      const ramp=this.water?['#ffd3ff','#e446b5','#83199a','#ff91fb']:
        this.hot?(active?['#fff538','#ff7400','#b40824','#ffae00']:['#ff9654','#da3809','#700a32','#ed4820']):
        ['#fff783','#ffb900','#ab4c02','#ffe039'];
      const grad=g.createLinearGradient(x,y,x,y+C);
      ramp.forEach((v,i)=>grad.addColorStop([0,.27,.76,1][i],v));
      g.fillStyle=grad;
      g.beginPath();
      if(this.water)g.arc(x+C/2,y+C/2,C*.435,0,Math.PI*2);
      else g.roundRect(x,y,C,C,5);
      g.fill();
    }
  }

  draw(b,time) {
    const g=b.ctx,C=b.cell,P=b.pad,S=b.size-P,t=this.reduced?0:time;
    g.save();
    const dot=(x,y,r,color)=>{
      g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    };
    if(this.water){
      const a=Math.min(1,(time-this.changed)/.58);
      this.surface=this.target+(this.from-this.target)*(1-a)**3;
      const line=x=>this.surface+4*Math.sin(x*.042+t*3.4)+2.5*Math.sin(x*.086-t*4.3);
      const grad=g.createLinearGradient(0,this.surface-6,0,S);
      grad.addColorStop(0,'#83fffebf');grad.addColorStop(.14,'#00eeff66');
      grad.addColorStop(1,'#048aff59');
      g.beginPath();g.moveTo(P,line(P));
      for(let x=P+4;x<=S;x+=4)g.lineTo(x,line(x));
      g.lineTo(S,S);g.lineTo(P,S);g.closePath();g.fillStyle=grad;g.fill();
      g.beginPath();g.moveTo(P,line(P));
      for(let x=P+4;x<=S;x+=4)g.lineTo(x,line(x));
      g.lineWidth=8;g.strokeStyle='#08d6eb';g.stroke();
      g.lineWidth=3.8;g.strokeStyle='#e2ffff';g.stroke();
      for(let i=0;i<27;i++){
        const x=P+10+(i*79)%380+4*Math.sin(t*4+i),u=(i*.39+t*(.23+.065*(i%4)))%1;
        const y=S-6-(S-6-line(x))*u,r=1.6+i%5;
        dot(x,y,r,'#adffff6b');g.lineWidth=1.4;g.strokeStyle='#b9ffff';g.stroke();
        dot(x-r*.32,y-r*.38,r*.29,'white');
      }
    }
    for(const k of this.last){
      const row=Math.floor(k/7),x=P+k%7*C,y=P+row*C,phase=k*2.7+t*4;
      if(this.water){
        const r=C*.436;
        const cx=x+C/2,cy=y+C/2;
        g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);
        g.fillStyle='#ff53d326';g.fill();
        g.strokeStyle='#92178e';g.lineWidth=6;g.stroke();
        g.strokeStyle='#ffcbfc';g.lineWidth=3.4;g.stroke();
        g.beginPath();g.arc(cx,cy,r-4,3.54,4.35);g.lineWidth=5;g.strokeStyle='white';g.stroke();
        dot(cx+r*.59,cy+r*.57,3.5,'white');
        continue;
      }
      const active=!this.hot||row===this.bottom;
      // The bright, boiling edge marks the row that can actually be cooled.
      const crest=y+6+2*Math.sin(phase);
      g.beginPath();g.moveTo(x,y+C);
      g.lineTo(x,y+5);g.bezierCurveTo(x+C*.32,crest-11,x+C*.68,crest+10,x+C,y+5);
      g.lineTo(x+C,y+C);g.closePath();
      g.fillStyle=this.hot?'#f8340526':'#ffb00029';g.fill();
      g.strokeStyle=active?'#ffcd19':'#ff5622';g.lineWidth=3;g.stroke();
      g.beginPath();g.moveTo(x,y+5);g.bezierCurveTo(x+C*.32,crest-11,x+C*.68,crest+10,x+C,y+5);
      g.strokeStyle=active?'#fffbd0':'#ff9b37';g.lineWidth=active?4:2;g.stroke();
      if(b.ice().get(k)===2){
        g.fillStyle='#672415';g.beginPath();g.arc(x+C-10,y+11,10,0,Math.PI*2);g.fill();
        g.fillStyle='#fff9b2';g.font='bold 15px system-ui';g.fillText('2',x+C-14,y+16);
      }
      if(!active)continue;
      if(this.hot){
        const fx=x+C*.2,fy=y+C*.89;
        g.save();g.translate(fx,fy);g.scale(1,1+.12*Math.sin(phase*1.65));
        g.beginPath();g.moveTo(-10,-8);g.quadraticCurveTo(-11,-15,-6,-19);
        g.quadraticCurveTo(-6,-13,-4,-14);g.quadraticCurveTo(1,-19,-2,-27);
        g.quadraticCurveTo(10,-21,10,-8);g.bezierCurveTo(10,4,-10,5,-10,-8);
        g.fillStyle='#ff4d00';g.fill();g.strokeStyle='#fff89a';g.lineWidth=2;g.stroke();
        g.fillStyle='#fff660';g.beginPath();g.moveTo(-5,-5);g.lineTo(1,-15);g.lineTo(5,-5);g.quadraticCurveTo(0,3,-5,-5);g.fill();g.restore();
        for(let i=0;i<3;i++){
          const u=(t*.93+k*.73+i*.33)%1;
          dot(x+10+16*i+5*Math.sin(u*6+k),y+5-u*22,3*(1-u),i===1?'#ff861a':'#fff79d');
        }
      } else {
        const d=9+5*Math.sin(phase*.56);
        g.lineWidth=7;g.strokeStyle='#ffbb00';g.beginPath();g.moveTo(x+10,y+4);g.lineTo(x+10,y+d);g.stroke();
        dot(x+10,y+d,5,'#ffb600');dot(x+8,y+d-1,1.8,'#ffffce');
      }
    }
    for(let i=this.bursts.length-1;i>=0;i--){
      const {x,y,t:start}=this.bursts[i],u=(time-start)/.56;
      if(u>=1){this.bursts.splice(i,1);continue;}
      g.globalAlpha=1-u;
      g.beginPath();g.arc(x,y,C*(.21+u*.58),0,2*Math.PI);g.lineWidth=5*(1-u);g.strokeStyle='#fffee3';g.stroke();
      for(let n=0;n<9;n++){
        const dx=(n-4)*12*u,dy=65*u*u-u*(70+45*Math.abs(Math.cos(n*4)));
        dot(x+dx,y+dy,3+n%4,this.hot?'#fff6e2':this.water?'#80fffe':'#ffd93d');
      }
    }
    g.restore();
  }
}
