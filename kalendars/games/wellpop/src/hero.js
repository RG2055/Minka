import * as THREE from 'three';
import { ROWS } from './constants.js';

// This lane replaces two columns of tiles. Its finish line is the final water height.
function makeCanal() {
  const c=document.createElement('canvas');
  c.width=256; c.height=896;
  const g=c.getContext('2d');
  const sky=g.createLinearGradient(0,0,0,c.height);
  sky.addColorStop(0,'#2a3888');
  sky.addColorStop(.4,'#2774bd');
  sky.addColorStop(1,'#0e397f');
  g.fillStyle=sky;
  g.beginPath();g.roundRect(2,1,252,894,31);g.fill();
  g.lineWidth=5;g.strokeStyle='#cffaff';g.stroke();
  const gloss=g.createLinearGradient(0,0,c.width,0);
  for(const [x,color] of [[0,'#10103fbb'],[.04,'#caffff66'],[.1,'#80eaff11'],
      [.5,'#15377d44'],[.88,'#12478633'],[.965,'#affaff77'],[1,'#14135988']]) gloss.addColorStop(x,color);
  g.fillStyle=gloss;g.fill();
  g.lineWidth=3;
  for(let i=0;i<28;i++){
    const x=24+(i*137)%210, y=54+(i*73)%810, radius=4+i%9;
    g.beginPath();g.arc(x,y,radius,0,Math.PI*2);
    g.strokeStyle='#8de9ff44';g.stroke();
    g.beginPath();g.arc(x,y,radius-2,3.8,4.7);
    g.strokeStyle='#fff9';g.stroke();
  }
  g.fillStyle='#beefff';
  for(let y=303;y<780;y+=133){
    g.beginPath();
    g.moveTo(98,y+25);g.lineTo(128,y);g.lineTo(158,y+25);
    g.strokeStyle='#aeefff99';g.lineCap='round';g.lineJoin='round';g.lineWidth=13;g.stroke();
  }
  g.fillStyle='#ffab32';g.fillRect(6,234,244,40);
  for(let i=0;i<14;i++)for(let j=0;j<2;j++){
    g.fillStyle=(i+j)%2?'#64275f':'#fff9ed';
    g.fillRect(9+i*17,237+j*17,17,17);
  }
  // Two pennants mark the landing, even when the cat covers the middle.
  for(let x of [19,237]){
    g.save();g.translate(x,232);if(x>128)g.scale(-1,1);
    g.fillStyle='#f9b743';g.fillRect(-5,-132,10,140);
    g.beginPath();g.arc(0,-136,10,0,Math.PI*2);g.fill();
    g.beginPath();g.moveTo(4,-127);g.lineTo(71,-99);g.lineTo(4,-69);g.closePath();
    const ribbon=g.createLinearGradient(0,-130,28,-65);
    ribbon.addColorStop(0,'#ffb537');ribbon.addColorStop(.38,'#ff2062');ribbon.addColorStop(1,'#a40037');
    g.fillStyle=ribbon;g.strokeStyle='#fffddd';g.lineWidth=4;g.fill();g.stroke();
    g.restore();
  }
  const texture=new THREE.CanvasTexture(c);
  texture.colorSpace=THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(2.04,ROWS*1.02),new THREE.MeshBasicMaterial({
    map:texture,transparent:true,alphaTest:.1,toneMapped:false
  }));
}

export class Hero {
  constructor(field,stage){
    this.stage=stage;
    this.field=field;
    this.canal=makeCanal();
    this.canal.position.z=.47;
    this.canal.visible=false;
    field.frontLayer.add(this.canal);
    this.group=new THREE.Group();
    field.frontLayer.add(this.group);
    const cat=new THREE.Mesh(stage.catMesh.geometry,stage.catMesh.material);
    cat.renderOrder=8;
    cat.scale.setScalar(.49);
    cat.position.y=.9;
    this.group.add(cat);
    // A real striped inflatable ring, with the back half behind the chair.
    const tube=new THREE.TorusGeometry(.78,.182,12,72);
    const colors=[];
    for(let i=0;i<tube.attributes.uv.count;i++){
      const red=Math.floor(tube.attributes.uv.getX(i)*12)%2;
      colors.push(1,red?.028:.96,red?.105:.78);
    }
    tube.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const ring=new THREE.Mesh(tube,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.24}));
    ring.rotation.x=Math.PI*.43;
    this.group.add(ring);
    this.reset(false);
  }

  reset(active){
    this.active=this.canal.visible=this.group.visible=active;
    this.stage.catMesh.visible=!active;
    this.update();
    this.field.invalidate();
  }

  update(){
    if(!this.active)return;
    const soda=this.field.soda;
    const bob=this.field.reduced.matches ? 0 : soda.displacement[32];
    const y=ROWS*this.field.step*(soda.height+bob-.5);
    this.group.position.set(0,Math.min(1.65,y),1.6);
    this.group.rotation.z=THREE.MathUtils.clamp(soda.speed*.105+bob,-.13,.13);
  }
}
