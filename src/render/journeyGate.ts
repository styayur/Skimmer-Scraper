import { integrated } from '../world/integration';
import * as T from 'three';
import { skyFork } from '../game/skyRoutes';
import type { RenderableWorld } from '../world/renderWorld';
import type { FlightState } from '../flight/flightModel';
import type { SkyPhase } from '../game/skyJourney';

export const palette={city:0xff87b7,'kinetic-city':0x63dfff,worldforge:0xffb769,dragonspine:0x75ffe0,
  'silk-expanse':0xff87e1,'luminous-subterra':0x7dbaff,'celestial-archipelago':0xffdd88,
  'vertical-core':0xff8b5d,'verdant-abyss':0x72ffd6};

/** Non-solid aurora curtains. Fixed in the source world until the aircraft
 * enters the crossing, where the slipstream is oriented along its approach. */
export class JourneyGate {
  readonly group=new T.Group();
  private readonly sails=new T.Group();
  private readonly slip=new T.Group();
  private readonly time={value:0};
  private readonly transit={value:0};
  private readonly colors=[new T.Color(),new T.Color()];
  private readonly materials:T.ShaderMaterial[]=[];
  private readonly previous=new T.Vector3();
  private travelling=false;
  private enabled=false;
  constructor(){
    this.group.name='sky-passage';
    this.group.add(this.sails,this.slip);
    for(const [index,sign] of [-1,1].entries()){
      for(const moving of [false,true]){
        const vertices:number[]=[],uv:number[]=[],indices:number[]=[];
        const lanes=moving?9:4;
        for(let j=0;j<lanes;j++)for(let i=0;i<=72;i++){
          const t=i/72;
          const a=j*2.4+sign*.36+t*2.6;
          const r=14+8*Math.sin(t*Math.PI*2+.3*j)+j*1.55;
          for(const side of [-1,1]){
            if(moving){
              const radius=r+side*(j%2?2:5);
              vertices.push(sign*radius*Math.cos(a),radius*Math.sin(a)*sign,32-315*t);
            }else{
              const rise=(1-t)**2;
              vertices.push(sign*(21+105*t+31*Math.sin(t*3.64)+j*8+side*(1.5+j*.4)),
                -116+280*t-50*Math.sin(t*4.4)+side*(3+j),
                152*rise-122*t+38*Math.sin(5*t+j*.2)+j*17);
            }
            uv.push(t,(side+1)/2);
          }
          if(i>0){const q=vertices.length/3-4; indices.push(q,q+2,q+1,q+1,q+2,q+3);}
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        geo.setIndex(indices);
        const material=new T.ShaderMaterial({
          side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
          uniforms:{color:{value:this.colors[index]},clock:this.time,power:moving?this.transit:{value:1}},
          vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`uniform vec3 color; uniform float clock,power; varying vec2 v;
            void main(){
              float pulse=pow(max(0.,cos(v.x*31.-clock*4.)),8.);
              float k=1.-abs(v.y*2.-1.);
              float ends=smoothstep(0.,.18,min(v.x,1.-v.x));
              gl_FragColor=vec4(color*(.85+.5*pulse),power*ends*(.32*k+.72*pow(k,7.)));
            }`
        });
        material.forceSinglePass=true;
        this.materials.push(material);
        (moving?this.slip:this.sails).add(new T.Mesh(geo,material));
      }
    }
    this.slip.visible=false;
  }
  configure(world:RenderableWorld,enabled:boolean){
    this.enabled=enabled;
    if (integrated(world.settings.theme)) { this.group.visible=false; return; }
    const fork=skyFork(world.getSpawn().position,world.settings,
      (world as RenderableWorld & {district?:{entry:{key:'vertical-core'|'verdant-abyss'}}}).district?.entry.key);
    this.sails.position.set(fork.x,fork.y,fork.z);
    this.sails.scale.set(fork.rx/109,fork.ry/80,fork.ry/80);
    fork.destinations.forEach((d,i)=>this.colors[i].setHex(palette[d]));
    this.group.visible=enabled;
    this.sails.visible=enabled;
  }
  rebase(delta:T.Vector3Like){
    this.sails.position.sub(delta);
    this.slip.position.sub(delta);
  }
  update(state:FlightState,phase:SkyPhase,p:number,time:number,scale:number){
    if(!this.enabled)return;
    this.time.value=time*.001*scale;
    this.sails.visible=phase==='ASCENT'||phase==='RECOVERY';
    this.slip.visible=!this.sails.visible;
    if(this.slip.visible){
      if(!this.travelling||this.previous.distanceToSquared(state.position)>10000){
        this.slip.position.copy(state.position);
        this.slip.rotation.set(state.attitude.pitch,state.attitude.yaw,state.attitude.roll,'YXZ');
      }
      this.transit.value=(phase==='THRESHOLD'?p:phase==='DIVE'?1-p:1)*scale;
      this.previous.copy(state.position);
    }
    this.travelling=this.slip.visible;
  }
  dispose(){
    this.group.traverse(m=>{if(m instanceof T.Mesh)m.geometry.dispose();});
    this.materials.forEach(m=>m.dispose());
    this.group.removeFromParent();
  }
}
