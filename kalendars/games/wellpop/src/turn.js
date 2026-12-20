import { INGREDIENTS, tileArt } from './flavors.js';
import { Soda } from './soda.js';
import * as THREE from 'three';
import { COLS, ROWS } from './constants.js';
import { Match3Engine } from './match3-engine.js';
import { faceSeed } from './recipe.js';


// Two playable sides share a rigid pivot. Previewing a side never consumes live RNG.
export class QuarterTurn {
  constructor(field) {
    this.field = field;
    this.pivot = new THREE.Group();
    field.rootGroup.add(this.pivot);
    this.pivot.visible = false;
    this.next = new THREE.Group();
    this.juice=new Soda(field,this.next);
    this.next.rotation.y = Math.PI/2;
    this.channel=field.hero.canal.clone();
    this.batches = new Map();
    const w=COLS*field.step, h=ROWS*field.step;
    this.radius=w/2;
    const shell=new THREE.Mesh(new THREE.BoxGeometry(w-.45,h-.32,w-.45),
      new THREE.MeshStandardMaterial({color:0x264083, roughness:.38}));
    this.pivot.add(shell,this.next);
    // The top spans the full depth. Reuse the board's five materials and textures.
    this.top=[];
    for(let i=0;i<5;i++){
      const body=new THREE.InstancedMesh(field.cubieGeo,field.cubieMat.get('apple'),COLS*COLS);
      const fruit=new THREE.InstancedMesh(field.stickerGeo,field.stickerMat.get('apple'),COLS*COLS);
      body.frustumCulled=fruit.frustumCulled=false;
      this.pivot.add(body,fruit);
      this.top.push({body,fruit});
    }
  }

  fillTop(level,fruits){
    const field=this.field;
    const m=new THREE.Matrix4();
    const h=ROWS*field.step/2;
    this.top.forEach(({body,fruit},i)=>{
      body.material=field.cubieMat.get(fruits[i]);
      fruit.material=field.stickerMat.get(fruits[i]);
      fruit.geometry=INGREDIENTS[fruits[i]] ? field.menuGeo : field.stickerGeo;
      body.count=fruit.count=0;
    });
    let seed=faceSeed(level,0);
    for(let row=0;row<COLS;row++)for(let col=0;col<COLS;col++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const {body,fruit}=this.top[(seed>>>16)%fruits.length];
      const x=col*field.step-field.halfX, z=row*field.step-field.halfX;
      body.setMatrixAt(body.count++,m.makeScale(.98,.48,.98).setPosition(x,h-.25,z));
      fruit.setMatrixAt(fruit.count++,m.makeRotationX(-Math.PI/2).setPosition(x,h,z));
    }
    for(const {body,fruit} of this.top){
      body.instanceMatrix.needsUpdate=fruit.instanceMatrix.needsUpdate=true;
    }
  }

  prepare(level,index,config,carry) {
    const preview=new Match3Engine({seed:0});
    preview.initBoard(faceSeed(level,index),{...config,noDrop:true,carryoverCount:carry});
    const F=this.field;
    this.fillTop(level,config.fruits);
    this.next.clear();
    this.next.add(this.juice.mesh);
    this.juice.reset(preview.sodaHeight(),index);
    this.channel.visible=!!config.bottles;
    this.next.add(this.channel);
    for(const pair of this.batches.values()) for(const mesh of pair) mesh.count=0;
    const matrix=new THREE.Matrix4();
    for(const row of preview.board) for(const tile of row) {
      if(!tile) continue;
      const id=tileArt(tile,config.fruits[tile.t]);
      const marks=F._makeCubieGroup(tile,id,this.batches,this.next);
      const [body,fruit]=this.batches.get(id);
      const p=F._cellPos(tile.r,tile.c);
      body.setMatrixAt(body.count++,matrix.makeTranslation(p.x,p.y,0));
      matrix.makeTranslation(p.x,p.y,.505);
      if(tile.s==='w'||tile.s==='horn')matrix.scale(F.specialScale);
      fruit.setMatrixAt(fruit.count++,matrix);
      if(marks.children.length){marks.position.set(p.x,p.y,0);this.next.add(marks)}
    }
    for(const pair of this.batches.values()) for(const mesh of pair) {
      if(mesh.count){mesh.instanceMatrix.needsUpdate=true;this.next.add(mesh)}
    }
    this.pivot.add(F.frontLayer);
    this.pivot.visible=true;
    F.vfxGroup.visible=false;
  }

  pose(progress) {
    this.field.soda.u.strength.value=Math.max(0,1-progress*2.7);
    this.juice.u.strength.value=Math.max(0,1-(1-progress)*2.7);
    const angle=Math.PI/2*progress;
    const lift=Math.sin(Math.PI*progress);
    const tilt=.335*lift;
    const span=Math.cos(angle)+Math.sin(angle);
    const size=1/Math.max(span+lift*.12,Math.cos(tilt)+span*COLS/ROWS*Math.sin(tilt)+.07*lift);
    const depth=1-.82*Math.min(1,lift*6);
    const front=this.field.frontLayer;
    front.position.z=this.next.position.x=this.radius-depth*.5;
    front.scale.z=this.next.scale.z=depth;
    this.pivot.rotation.set(tilt,-angle,0,'XYZ');
    this.pivot.scale.setScalar(size);
  }

  finish() {
    const F=this.field;
    F.soda.u.strength.value=1;
    F.rootGroup.add(F.frontLayer);
    F.frontLayer.position.z=0;
    F.frontLayer.scale.z=1;
    this.pivot.visible=false;
    F.vfxGroup.visible=true;
  }
}
