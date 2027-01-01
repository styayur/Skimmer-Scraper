import { Color, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { atmosphereAt, type Atlas } from '#v2w-mnemosyne/memory';
import type { CoastView } from '../game/continuumRun';
import { clamp, type Vec3 } from '../core/math';
import type { TidalAir } from './tidalWeather';

const tones={
  shipyard:[0x153548,0x6c8f9b,0xffb480],
  strait:[0x12447d,0x6bb6bf,0xffe3b5],
  highport:[0x202655,0x966a85,0xff966c],
};
function marker(hex:number,outer:number,sides:number) {
  const mesh=new Mesh(new RingGeometry(outer*.79,outer,sides,1,Math.PI/2),
    new MeshBasicMaterial({color:hex,transparent:true,depthWrite:false,side:DoubleSide,fog:false}));
  mesh.visible=false;
  return mesh;
}

/** Depth-tested glints are bearings. They do not own collision geometry. */
export class ContinuumLight {
  readonly group=new Group();
  private readonly amber=marker(0xffcf71,4.8,4);
  private readonly aqua=marker(0x84fff3,1.25,6);
  private readonly night=[0x050b20,0x242e56,0x725377].map(c=>new Color(c));
  private readonly colors=this.night.map(c=>c.clone());
  private readonly dusk=new Color(0xff9752);
  private readonly moon=new Color(0xbadfff);
  readonly sun=new Color();
  readonly mist=new Color();
  view?:CoastView;

  constructor(){this.group.add(this.amber,this.aqua)}
  reset(){
    this.view=undefined;
    this.amber.visible=this.aqua.visible=false;
  }
  frame(map:Atlas,p:Vec3,origin:Vec3,air:TidalAir,scale:number) {
    const x=p.x+origin.x,z=p.z+origin.z;
    const weather=atmosphereAt(map,x,z);
    const reveal=(this.view?.reveal??0)*scale;
    const phase=air.t*Math.PI/200+(map.seed%13)*.041+.12;
    const elevation=Math.sin(phase);
    const day=clamp(.54+.84*elevation,0,1);
    const cover=clamp(air.cover*.56+weather.storm*.47-reveal*.22,0,1);
    const fog=clamp(weather.mist*(.84+.39*cover)-.25*reveal,.55,1.58);
    const rgb=tones[map.theme], c=this.colors;
    for(let i=0;i<3;i++)c[i].setHex(rgb[i]).lerp(this.night[i],1-day);
    c[2].lerp(this.dusk,day*clamp(.18+weather.warmth*.44-elevation*.19,0,.49));
    this.mist.lerpColors(c[1],c[2],.5+.19*cover);
    this.sun.copy(this.moon).lerp(this.dusk,day).lerp(c[2],.45);
    const show=(mesh:typeof this.amber,target?:Vec3,opacity=1)=>{
      mesh.visible=!!target;
      if(!target)return;
      mesh.position.set(target.x-origin.x,target.y-origin.y,target.z-origin.z);
      const d=Math.hypot(mesh.position.x-p.x,mesh.position.y-p.y,mesh.position.z-p.z);
      mesh.lookAt(p.x,p.y,p.z);
      mesh.material.opacity=opacity*clamp((d-20)/60,0,1);
    };
    show(this.amber,this.view?.focus?.position,.25+.68*(this.view?.emphasis??0));
    show(this.aqua,this.view?.cue??undefined,.93);
    return {day,cover,fog,phase,top:c[0].getHex(),mid:c[1].getHex(),horizon:c[2].getHex()};
  }
  dispose(){
    for(const mesh of [this.amber,this.aqua]){mesh.geometry.dispose();mesh.material.dispose()}
    this.group.clear();
  }
}
