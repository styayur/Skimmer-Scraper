import * as T from 'three';
import type { FlightState } from '../flight/flightModel';
import { climbHeight, figureLength, type Migration } from '../game/migration';
import { palette } from './journeyGate';

// Translucent, non-solid wind spirits. Fold each wing from its leading
// spar outwards. Tail stations follow the same wave a little later.
export class WindFlock {
  private readonly geo=new T.BufferGeometry();
  private readonly uniforms={
    clock:{value:0}, gather:{value:0}, rise:{value:0}, bank:{value:0},
    motion:{value:1}, a:{value:new T.Color()}, b:{value:new T.Color()}
  };
  private readonly material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:this.uniforms,
    vertexShader:`
      uniform float clock,gather,rise,bank,motion;
      uniform vec3 a,b;
      attribute vec3 flock;
      varying vec4 tint;
      void main(){
        float i=flock.x;
        float side=flock.y;
        float delay=flock.z;
        float spread=i/6.;
        float t=clock*motion-delay*.18+i*1.73+side*.4;
        float beat=sin(4.2*t-abs(position.x)*.56);
        vec3 p=position;
        p.y+=abs(p.x)*(.18+beat*.51*motion);
        p.x*=.9+.1*beat;
        p.x+=delay*(sin(t*2.1)*.35+side*.27);
        p.y+=delay*.39*cos(t*1.36);
        p*=1.2+spread*.86;
        float open=smoothstep(0.,1.,gather);
        float x=side*(5.5+3.3*i+6.*(1.-open));
        float y=2.2+spread*8.+cos(t)*1.55;
        float z=-23.-6.4*i+sin(t*.82)*3.;
        p+=vec3(x+bank*spread*9.+sin(1.42*t)*2.,y+rise*spread*9.,z+20.*(1.-open));
        tint=vec4(mix(side<0.?a:b,vec3(1.,.97,.84),.19+min(1.,abs(position.x)*.31)),
          open*mix(.95,.39,min(delay,1.))*max(0.,1.-delay/6.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        gl_FragColor=tint;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  readonly mesh=new T.Mesh(this.geo,this.material);
  constructor(){
    const p:number[]=[],data:number[]=[];
    for(const side of [-1,1])for(let i=0;i<7;i++){
      const vertex=(x:number,y:number,z:number,delay=0)=>{
        p.push(x,y,z);data.push(i,side,delay);
      };
      for(const sign of [-1,1]){
        vertex(0,.09,-.95);vertex(sign*.72,.21,-.32);vertex(0,.08,.74);
        vertex(sign*.72,.21,-.32);vertex(sign*2.36,.03,.52);vertex(sign*.61,-.03,.32);
        vertex(0,.08,.74);vertex(sign*.72,.21,-.32);vertex(sign*.61,-.03,.32);
        vertex(0,.09,-.95);vertex(0,.08,.74);vertex(sign*.24,-.19,.19);
        vertex(sign*.24,-.19,.19);vertex(0,.08,.74);vertex(sign*.52,.09,1.46);
      }
      for(let j=0;j<12;j++){
        const tail=(k:number,s:number)=>vertex(s*(.098-k*.007),.08,.42+k*.54,k*.5);
        tail(j,-1);tail(j,1);tail(j+1,1);
        tail(j,-1);tail(j+1,1);tail(j+1,-1);
      }
    }
    this.geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    this.geo.setAttribute('flock',new T.Float32BufferAttribute(data,3));
    this.material.forceSinglePass=true;
    this.mesh.frustumCulled=false;
    this.mesh.visible=false;
    this.mesh.name='migration';
  }
  update(state:FlightState,view:ReturnType<Migration['snapshot']>,scale:number){
    const u=this.uniforms,f=view.flock;
    this.mesh.visible=!!f;
    if(!f)return;
    this.mesh.position.copy(state.position);
    this.mesh.rotation.set(state.attitude.pitch,state.attitude.yaw,state.attitude.roll*.63,'YXZ');
    u.clock.value=state.elapsed;
    u.motion.value=scale;
    u.a.value.setHex(palette[view.destination??f.climb]);
    u.b.value.setHex(palette[view.destination??f.turn]);
    u.gather.value=Math.min(view.remaining/60,view.branch?1:(figureLength-view.remaining)/70);
    u.rise.value=Math.min(view.height/climbHeight,1);
    u.bank.value=-Math.sin(state.attitude.roll);
  }
  dispose(){this.mesh.removeFromParent();this.material.dispose();this.geo.dispose();}
}
