import * as THREE from 'three';
import { COLS, ROWS } from './constants.js';

// A damped one-dimensional spring chain sampled along the top of a transparent volume.
export class Soda {
  constructor(field,layer=field.frontLayer) {
    this.field=field;
    this.height=this.target=.146;
    this.speed=0;
    const N=64;
    this.displacement=new Float32Array(N+1);
    this.velocity=new Float32Array(N+1);
    const geo=new THREE.PlaneGeometry(COLS*field.step,ROWS*field.step,N,1);
    this.surface=new THREE.BufferAttribute(new Float32Array((N+1)*2),1);
    geo.setAttribute('water',this.surface);
    this.u={strength:{value:1},time:{value:0},tint:{value:new THREE.Color()},pressure:{value:0},power:{value:0}};
    this.mesh=new THREE.Mesh(geo,new THREE.ShaderMaterial({
      uniforms:this.u,transparent:true,depthTest:false,depthWrite:false,
      vertexShader:`
        attribute float water;
        varying vec2 coord;
        varying float edge;
        void main(){
          coord=vec2(uv.x,uv.y*water);
          edge=water;
          vec3 pos=position;
          pos.y=(coord.y-.5)*${(ROWS*field.step).toFixed(4)};
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        }`,
      fragmentShader:`
        varying vec2 coord;
        varying float edge;
        uniform vec3 tint;
        uniform float time,pressure,power,strength;
        void main(){
          float h=edge-coord.y;
          float d=min(coord.x,1.-coord.x)*1.43;
          float r=.032;
          if(length(max(vec2(r-d,r-coord.y),0.))>r)discard;
          vec3 col=mix(vec3(.12,.18,.77),tint,1.-smoothstep(.0,.68,h));
          float lane=1.-smoothstep(.096,.104,abs(coord.x-.5));
          float a=.13+.46*lane+.18*exp(-13.*h)+.16*exp(-95.*d);
          float crest=1.-smoothstep(.002,.011,h);
          float band=(1.-smoothstep(.01,.029,h))*.48;
          float wave=sin(coord.x*27.-time*2.)*.006;
          float second=1.-smoothstep(.001,.006,abs(h-.024-wave));
          vec2 b=coord*vec2(14.,9.);
          float seed=fract(sin(floor(b.x)*17.2)*231.59);
          b.y-=time*(.25+.41*seed)+seed*4.;
          vec2 p=fract(b)-.5;
          float id=fract(sin(dot(floor(b),vec2(37.1,43.2)))*725.21);
          p.x+=.26*sin(id*36.+time*.8);
          p.y+=.23*cos(id*49.);
          float size=.028+.106*id;
          float rad=length(p);
          float rim=1.-smoothstep(.008,.025,abs(rad-size));
          float sparkle=1.-smoothstep(.012,.036,length(p-vec2(-.42,.52)*size));
          float foam=(.36*rim+sparkle)*smoothstep(.0,.02,h);
          float gleam=max(foam,max(crest,max(.30*second,.44*exp(-200.*d))));
          col=mix(col,vec3(.83,1.,1.),gleam);
          col=mix(col,vec3(1.,.88,.35),pressure*crest);
          gl_FragColor=vec4(col,strength*clamp(a+band+gleam*.7+.09*power,0.,.94));
        }`
    }));
    this.mesh.renderOrder=5;
    this.mesh.position.z=.54;
    layer.add(this.mesh);
    this.reset(0,0);
  }
  reset(height,face){
    this.mesh.visible=height>0;
    this.height=this.target=height;
    this.u.tint.value.setHex([0x0beafb,0xfe46ab,0x966bff,0x23edb3][face%4]).convertLinearToSRGB();
    this.velocity.fill(0);this.displacement.fill(0);
    this.speed=this.u.power.value=this.u.pressure.value=0;
    this.update(0);
  }
  splash(height,c,burst=false){
    if(!this.mesh.visible)return;
    this.target=height;
    this.u.pressure.value=height>.72?1:0;
    this.u.power.value=burst?1:.5;
    const x=(c+.5)*64/COLS;
    for(let i=0;i<=64;i++)this.velocity[i]+=(burst?1.7:.75)*Math.exp(-((i-x)**2)/14);
    this.field.invalidate();
  }
  update(dt) {
    if (!this.mesh.visible) return;
    const v=this.velocity,y=this.displacement;
    this.u.time.value+=dt;
    this.u.power.value=Math.max(0,this.u.power.value-dt);
    // Small steps keep the surface stable even on slow devices.
    while(dt>0){
      const step=Math.min(1/120,dt);
      dt-=step;
      this.speed+=((this.target-this.height)*150-this.speed*21)*step;
      this.height+=step*this.speed;
      for(let i=0;i<=64;i++){
        const laplace=y[Math.max(i-1,0)]+y[Math.min(i+1,64)]-2*y[i];
        v[i]+=step*(laplace*1220-85*y[i]-6*v[i]);
      }
      for(let i=0;i<=64;i++)y[i]+=step*v[i];
    }
    const t=this.u.time.value;
    for(let i=0;i<=64;i++){
      const swell=.009*Math.sin(i*.22+t*3)+.005*Math.sin(i*.43-t*2);
      const h=THREE.MathUtils.clamp(this.height+y[i]+swell,.03,.996);
      this.surface.setX(i,h);
      this.surface.setX(i+65,h);
    }
    this.surface.needsUpdate=true;
  }
}
