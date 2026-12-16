import * as T from 'three';
import type { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** Nozzle anchors are authored in airframe coordinates and survive GLB normalization. */
export class Propulsion {
  readonly group=new T.Group();
  private readonly charge={value:0};
  private readonly clock={value:0};
  private readonly heat={value:new T.Vector4()};
  private readonly shell=new T.CylinderGeometry(.025,1,1,24,22,true).rotateX(Math.PI/2).translate(0,0,.5);
  private readonly nozzle=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power:this.charge,time:this.clock},
    vertexShader:`uniform float power,time;
      varying vec2 v;
      void main(){
        float s=position.z;
        v=vec2(uv.x,s);
        vec3 p=position;
        float surge=sin(s*35.-time*28.)*.038+sin(s*16.-time*11.)*.055;
        p.xy*=.82+surge+.09*power;
        p.x+=s*s*.11*sin(time*23.+s*11.);
        p.z*=1.75+power*(15.+sin(time*21.)*.72);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float power,time;
      varying vec2 v;
      void main(){
        float s=v.y,core=1.-smoothstep(.02,.58,s);
        float ridges=pow(max(0.,cos(s*33.-time*4.)),5.);
        float f=sin(v.x*62.83+time*7.+s*5.)*.07;
        vec3 glow=mix(vec3(.16,.24,1.),vec3(.03,1.,.94),1.-s);
        vec3 hot=mix(glow,vec3(1.,.96,.8),core);
        gl_FragColor=vec4(hot*(1.1+core+power*ridges*.6),(.35+.53*power+f)*pow(1.-s,1.4));
      }`
  });
  private readonly dust=new T.BufferGeometry();
  private readonly sparks=new T.PointsMaterial({color:0xb5faff,transparent:true,depthWrite:false,size:.054,blending:T.AdditiveBlending});
  private readonly stream=new T.LineBasicMaterial({color:0x87e1fc,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  private readonly wake=new T.BufferGeometry();
  private readonly nozzleRoots:T.Vector3[]=[];
  private readonly tips:T.Vector3[]=[];
  private readonly glow=new T.PointLight(0x69faff,0,5);
  private readonly point=new T.Vector3();
  private level=0;
  constructor(output:OutputPass) {
    this.dust.setAttribute('position',new T.BufferAttribute(new Float32Array(48*3),3));
    this.wake.setAttribute('position',new T.BufferAttribute(new Float32Array(4*3),3));
    const sparks=new T.Points(this.dust,this.sparks),lines=new T.LineSegments(this.wake,this.stream);
    sparks.frustumCulled=lines.frustumCulled=false;
    this.glow.position.set(0,.48,2.95);
    this.group.add(sparks,lines,this.glow);
    // Distort only the small projected jet region in the existing output pass.
    output.material.uniforms.jet=this.heat;
    output.material.fragmentShader=output.material.fragmentShader
      .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform vec4 jet;')
      .replace('texture2D( tDiffuse, vUv )',`texture2D(tDiffuse,vUv+vec2(
        jet.z*(1.-smoothstep(.012,.094,length((vUv-jet.xy)*vec2(1.1,.78))))
        *sin(vUv.y*241.+jet.w)*sin(vUv.x*165.-jet.w*.7),0.))`);
  }
  mount(root:T.Object3D){
    for(const m of [...this.group.children])if(m instanceof T.Mesh)this.group.remove(m);
    this.nozzleRoots.length=this.tips.length=0;
    root.updateWorldMatrix(true,true);
    const inv=root.matrixWorld.clone().invert();
    root.traverse(node=>{
      if(!/^(Thruster[01]|Wake[LR])$/.test(node.name))return;
      const matrix=inv.clone().multiply(node.matrixWorld);
      const point=new T.Vector3().setFromMatrixPosition(matrix);
      if(node.name.startsWith('Wake'))this.tips.push(point);
      else {
        const jet=new T.Mesh(this.shell,this.nozzle);
        jet.frustumCulled=false;
        jet.position.copy(point);
        jet.scale.setFromMatrixScale(matrix);
        this.nozzleRoots.push(point);
        this.group.add(jet);
      }
    });
  }
  update(dt:number,now:number,boost:boolean,scale:number,camera:T.Camera,visible:boolean){
    this.group.visible=visible && this.nozzleRoots.length>0;
    this.heat.value.z=0;
    this.level=T.MathUtils.damp(this.level,boost?1:0,boost?9:4.5,Math.min(.1,dt));
    if(!this.group.visible)return;
    const t=this.clock.value=now*.001;
    const level=this.charge.value=this.level*(.5+.5*scale);
    this.glow.intensity=.34+level*3;
    this.sparks.opacity=level*scale*.7;
    this.stream.opacity=this.tips.length===2?level*scale*.16:0;
    const p=this.dust.attributes.position;
    for(let i=0;i<p.count;i++){
      const n=this.nozzleRoots[i%this.nozzleRoots.length],s=(i*.618+t*(1.55+i%5*.28))%1,a=i*2.4;
      const r=(.08+s*.47)*(1+.21*Math.cos(i));
      p.setXYZ(i,n.x+r*Math.cos(a),n.y+r*Math.sin(a),n.z+s*(1+level*6));
    }
    p.needsUpdate=true;
    const w=this.wake.attributes.position;
    this.tips.forEach((v,i)=>{
      w.setXYZ(i*2,v.x,v.y,v.z);
      w.setXYZ(i*2+1,v.x,v.y+.12,v.z+level*4);
    });
    w.needsUpdate=true;
    camera.updateMatrixWorld();
    this.point.set(0,0,4.9);
    this.group.localToWorld(this.point).project(camera);
    this.heat.value.set(.5+.5*this.point.x,.5+.5*this.point.y,level*scale*.0013,t*19);
  }
  dispose(){
    for(const item of [this.shell,this.nozzle,this.dust,this.sparks,this.stream,this.wake])item.dispose();
    this.glow.dispose();
  }
}