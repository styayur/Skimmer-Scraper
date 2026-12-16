import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface ProceduralAircraft {
  group: T.Group;
  dispose(): void;
}

type Station = [number, number, number, number];
type Rib = [number, number, number, number, number];

/** Closed elliptical sections along +Z. Width, height and spine can vary independently. */
function loft(stations:Station[], steps=20) {
  const positions:number[]=[], indices:number[]=[];
  for (const [z,w,h,y] of stations) {
    for(let i=0;i<steps;i++) {
      const a=i*2*Math.PI/steps;
      positions.push(Math.cos(a)*w,y+Math.sin(a)*h,z);
    }
  }
  for(let j=0;j<stations.length-1;j++)for(let i=0;i<steps;i++){
    const a=j*steps+i,b=j*steps+(i+1)%steps;
    indices.push(a,b,a+steps,b,b+steps,a+steps);
  }
  const end=(stations.length-1)*steps;
  for(let i=1;i<steps-1;i++)indices.push(0,i+1,i,end,end+i,end+i+1);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Each rib specifies span, dihedral, leading and trailing edge, half-thickness.
function foil(ribs:Rib[], side:number) {
  const p:number[]=[], idx:number[]=[];
  const section=[[0,0],[.055,.61],[.26,1],[.6,.68],[1,.08],[1,-.14],[.45,-.54],[.07,-.46]];
  for(const [span,y,front,back,h] of ribs) for(const [u,v] of section)
    p.push(side*span,y+v*h,front+u*(back-front));
  const n=section.length;
  for(let j=1;j<ribs.length;j++)for(let i=0;i<n;i++){
    const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n;
    idx.push(a,b,a+n,b,b+n,a+n);
  }
  const end=(ribs.length-1)*n;
  for(let i=1;i<n-1;i++)idx.push(0,i+1,i,end,end+i,end+i+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setIndex(side===1?idx:idx.reverse());
  geo.computeVertexNormals();
  return geo;
}

export function createProceduralAircraft(id='procedural'): ProceduralAircraft {
  const group=new T.Group();
  group.name='aircraft-'+id;
  const manta=id==='kite-w', swift=id==='kite-s';
  const mat=(name:string,color:number,roughness:number,metalness:number,emissive=0)=>{
    const m=new T.MeshStandardMaterial({color,roughness,metalness,emissive});
    m.name=name;
    return m;
  };
  const porcelain=mat('Ceramic',manta?0x255074:swift?0xf8ae48:0xf5eee3,.31,.34);
  const lacquer=mat('Lacquer',manta?0xe5ebef:swift?0x41466c:0x087979,.23,.46);
  const accent=mat('Racing silk',manta?0x39e6da:swift?0xff5a29:0xfa4461,.34,.22);
  const carbon=mat('Carbon',0x1b2638,.38,.45);
  const alloy=mat('Titanium',0x989eab,.31,.74);
  const glass=mat('Polarized canopy',0x162d54,.09,.48,0x072033);
  const light=mat('Ion',0xc1faff,.3,.1,0x5eefff);
  const batches=new Map<T.Material,T.BufferGeometry[]>();
  const add=(material:T.Material,geo:T.BufferGeometry,x=0,y=0,z=0)=>{
    const g=geo.index?geo.toNonIndexed():geo;
    if(g!==geo)geo.dispose();
    g.deleteAttribute('uv');
    g.translate(x,y,z);
    if(!batches.has(material))batches.set(material,[]);
    batches.get(material)!.push(g);
  };
  const box=(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>
    add(m,new T.BoxGeometry(w,h,d),x,y,z);
  const marker=(name:string,x:number,y:number,z:number,r:number)=>{
    const node=new T.Object3D();
    node.name=name;
    node.position.set(x,y,z);
    node.scale.setScalar(r);
    group.add(node);
  };
  const wing:Rib[]=manta?
    [[.1,0,-1.6,1.26,.21],[.85,.04,-1.17,1.1,.18],[1.7,.15,-.9,1.34,.12],[2.56,.32,-1.29,.41,.08],[2.9,.57,-1.52,-.91,.045]]:
    swift?[[.14,0,-1.72,1.7,.19],[1.14,.01,-.4,1.85,.13],[1.91,-.09,.54,1.49,.07],[2.12,-.18,1.05,1.41,.04]]:
    [[.16,.01,-1.74,1.83,.24],[1.05,.05,-.92,1.47,.19],[1.84,.04,-.2,1.36,.13],[3.65,.22,1.03,2.07,.063],[4.18,.6,1.65,2.24,.033]];
  const length=swift?2.8:manta?2.12:3.12;
  add(porcelain,loft([[-length,.03,.031,-.08],[-length*.82,.24,.16,-.02],[-1.1,.46,.32,.06],
    [-.32,.62,.45,.08],[.58,.55,.43,.04],[1.49,.38,.29,.02],[manta?1.73:2.18,.105,.12,.12]]));
  add(lacquer,loft([[-1.9,.07,.095,-.085],[-.94,.48,.24,-.07],[.57,.57,.31,-.13],[1.62,.29,.11,-.08]]));
  add(carbon,loft([[-1.72,.045,.08,.22],[-1.04,.38,.25,.3],[-.62,.42,.31,.36],[.2,.36,.23,.36],[.83,.25,.14,.3]]));
  add(glass,loft([[-1.56,.045,.072,.29],[-1.04,.363,.24,.36],[-.66,.397,.29,.42],[-.25,.39,.285,.4],[.27,.29,.19,.38]]));
  add(lacquer,loft([[.05,.33,.21,.39],[.34,.37,.26,.35],[.96,.28,.18,.35],[1.66,.119,.08,.25]]));
  for(let k=0;k<5;k++)box(alloy,0,.586-k*.032,.47+k*.129,.4-k*.027,.025,.045);
  for(const side of [-1,1]){
    add(porcelain,foil(wing,side));
    const trim=(start:number,end:number,rise:number):Rib[]=>wing.map(([x,y,a,b,h])=>
      [x,y+h*rise,a+(b-a)*start,a+(b-a)*end,h*.32]);
    add(lacquer,foil(trim(.03,.42,.78),side));
    add(accent,foil(trim(.46,.57,.79),side));
    add(carbon,foil(trim(.82,1.025,.29),side));
    add(light,foil(trim(.968,.997,.29).slice(-2),side));
    const [span,y,,back]=wing.at(-1)!;
    marker('Wake'+(side>0?'R':'L'),side*span,y,back,1);
    const fx=swift?1.48:manta?1.96:.93;
    const fy=manta?.24:.09;
    const fin:Rib[]=manta?[[fx,fy,-.5,1.02,.06],[fx+.38,.73,.11,.93,.05],[fx+.66,.88,.57,.9,.018]]:
      swift?[[fx,fy,.42,1.67,.09],[fx+.07,.96,1.34,1.97,.06],[fx+.17,1.2,1.63,1.98,.019]]:
      [[fx,fy,-.05,1.77,.105],[fx+.25,.65,.53,1.89,.08],[fx+.63,1.34,1.52,2.1,.043],[fx+.74,1.44,1.88,2.11,.018]];
    add(lacquer,foil(fin,side));
    add(accent,foil(fin.slice(-2).map(([x,y,a,b,h])=>[x,y+.014,a-.025,b+.028,h+.012]),side));
    if(swift) add(accent,foil([[.27,.04,-1.93,-1.08,.09],[1.01,.13,-1.21,-.98,.035]],side));
    if(!manta&&!swift)add(porcelain,foil([[.63,.16,1.11,2.07,.098],[1.99,.39,1.98,2.51,.051],[2.32,.49,2.35,2.5,.021]],side));
  }
  const jets=swift?[0]:manta?[-1.18,1.18]:[-.79,.79];
  jets.forEach((x,i)=>{
    const r=swift?.49:manta?.29:.37, y=manta?.14:0,z=swift?2.36:manta?1.56:2.07;
    const sleeve=(m:T.Material,rows:number[][])=>add(m,loft(rows.map(([offset,width])=>[offset,r*width,r*width,0]),24),x,y,z);
    sleeve(carbon,[[-3.1,.54],[-2.76,1],[-.48,1.07],[-.08,.97]]);
    sleeve(porcelain,[[-2.79,1.02],[-2.43,1.23],[-1.5,1.32],[-.65,1.14]]);
    sleeve(accent,[[-1.45,1.34],[-1.26,1.32]]);
    sleeve(alloy,[[-.72,1.18],[-.58,1.19],[-.5,1.08]]);
    sleeve(carbon,[[-.47,1.14],[-.15,1.03],[0,.96]]);
    for(let n=0;n<12;n++){
      const a=n*Math.PI/6;
      add(alloy,new T.BoxGeometry(r*.26,r*.135,.38).rotateZ(a),x-Math.sin(a)*r*1.07,y+Math.cos(a)*r*1.07,z-.27);
    }
    add(light,new T.TorusGeometry(r*.78,r*.078,6,30),x,y,z+.01);
    add(light,new T.CircleGeometry(r*.55,24),x,y,z+.016);
    marker('Thruster'+i,x,y,z+.024,r);
  });
  for(const [material,parts] of batches){
    const mesh=new T.Mesh(mergeGeometries(parts),material);
    mesh.name=material.name;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
    parts.forEach(p=>p.dispose());
  }
  return {group,dispose(){group.traverse(m=>{if(m instanceof T.Mesh){m.geometry.dispose();m.material.dispose();}});}};
}