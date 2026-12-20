import { describe, expect, test } from 'vitest';
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { generateTile } from '#v2w-stream';
import { geography, topology, type RouteWorld } from '../../src/world/spatialTopology';
import { landscape, terrainGrid } from '../../src/world/landscape';
import { RealmHorizon } from '../../src/world/realmHorizon';
import { basinHeight, districtBasin } from '../../src/world/hybrid/basin';
import { resolveWorldSettings } from '../../src/world/worldConfig';
import { routedWorld, skyFork, enterFork } from '../../src/game/skyRoutes';
import { MorphChunkGenerator } from '../../src/world/morphChunk';
import { createFlightState, NEUTRAL_INPUT, stepFlight } from '../../src/flight/flightModel';
import { DEFAULT_CONTROLS } from '../../src/flight/controlSettings';
import { ChunkedWorldAdapter } from '../../src/world/chunkedWorldAdapter';

const seed=334458;
const worlds=Object.keys(geography) as RouteWorld[];
const base=resolveWorldSettings({seed:String(seed)});
const origin={x:0,y:120,z:120};

for(const id of worlds)describe(id,()=>{
  const district=id==='vertical-core'||id==='verdant-abyss'?id:undefined;
  const settings=id==='vertical-core'||id==='verdant-abyss'?base:routedWorld(base,id);
  test('low, middle and high layers blend continuously on all four approaches',()=>{
    const field=topology(id,seed);
    for(const sign of [-1,1])for(const axis of ['x','z'] as const){
      const p={...origin,[axis]:sign*220};
      const {low,high}=field(p);
      const samples=Array.from({length:43},(_,k)=>field({...p,y:low+(high-low)*(k-1)/40}));
      expect(new Set(samples.map(s=>s.layer))).toEqual(new Set(geography[id].layers));
      expect(samples[0].exposure).toBe(0);
      expect(samples.at(-1)!.exposure).toBe(1);
      for(let i=1;i<samples.length;i++){
        const delta=samples[i].exposure-samples[i-1].exposure;
        expect(delta>=0&&delta<.04).toBe(true);
      }
      const edge=field({...p,[axis]:p[axis]+.001});
      expect(Math.abs(edge.low-low)+Math.abs(edge.high-high)).toBeLessThan(.05);
    }
  });
  test('each signed crossing selects an exit, with no transfer outside the ellipse',()=>{
    const f=skyFork(origin,settings,district);
    for(const side of [-1,1]){
      const a={x:f.x+side*f.rx*.5,y:f.y,z:f.z+2};
      const b={...a,z:f.z-2};
      expect(enterFork(a,b,f)).toBe(geography[id].routes[side<0?0:1]);
      expect(enterFork(b,a,f)).toBeUndefined();
      expect(enterFork({...a,y:f.y+f.ry*2},b,f)).toBeUndefined();
    }
  });
  if(district){
    test('outer basin is solid and visible from below beyond the package boundary',()=>{
      const mesh=districtBasin(district,district==='vertical-core'?11:630317);
      for(const r of [750,1350,3400,6700])for(const a of [0,.94,1.57,2.8,3.14,4.72,5.85]){
        const x=r*Math.cos(a),z=r*Math.sin(a);
        const cast=(dir:number)=>new Raycaster(new Vector3(x,-dir*800,z),new Vector3(0,dir,0),0,1600).intersectObject(mesh)[0];
        expect(cast(1)?.point.y).toBeCloseTo(cast(-1).point.y,4);
      }
      if(district==='vertical-core'){
        expect(basinHeight(district,11,0,0)).toBeLessThan(-160);
        expect(basinHeight(district,11,110,0)).toBeGreaterThan(-77);
      }
      mesh.geometry.dispose();mesh.material.dispose();
    });
  }else test('survey edges coincide across both axes, including negative chunks and a rebase',()=>{
    const strata=landscape(settings);
    const border=(cx:number,cz:number,axis:0|2,k:number)=>{
      const p=terrainGrid(strata,cx,cz,16).positions,edge=new Set<string>();
      for(let i=0;i<p.length;i+=3)if(p[i+axis]===k)edge.add([p[i+2-axis],p[i+1]].join(','));
      return edge;
    };
    for(const axis of [0,2] as const)for(const [x,z] of [[-2,-1],[0,0],[104,-101]]){
      const a=border(x,z,axis,220);
      expect(a.size).toBe(17*strata.length);
      expect(a).toEqual(border(x+Number(axis===0),z+Number(axis===2),axis,0));
    }
    const horizon=new RealmHorizon(settings);
    horizon.cover(origin,k=>k==='0:0');
    const tile=horizon.group.getObjectByName('survey-0:0')!;
    expect(tile.visible).toBe(false);
    horizon.swap('0:0',false);
    expect(tile.visible).toBe(true);
    horizon.shiftOrigin({x:220,y:0,z:-220});
    expect(horizon.group.position.toArray()).toEqual([-220,-0,220]);
    horizon.dispose();
    expect(horizon.group.children).toHaveLength(0);
  });
});

test('well lips are solid on both sides, the launch and return shafts are open to the sky',()=>{
  for(const row of [0,-2]){
    const tile=generateTile('luminous-subterra',seed,0,row);
    const mesh=new Mesh(new BufferGeometry().setAttribute('position',new BufferAttribute(tile.positions,3)),
      new MeshBasicMaterial({side:DoubleSide}));
    const hits=(x:number,z:number)=>new Raycaster(new Vector3(x,650,z),new Vector3(0,-1,0),0,500).intersectObject(mesh);
    expect(hits(111,113)).toHaveLength(0);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      const rock=hits(110+92*Math.cos(a),110+92*Math.sin(a));
      expect(rock.length).toBeGreaterThanOrEqual(2);
      expect(rock[0].point.y).toBeGreaterThan(290);
    }
    mesh.geometry.dispose();mesh.material.dispose();
  }
});

test('the normal fixed-step climb and dive clear two different openings without a position override',async()=>{
  const {streamSpawn}=await import('#v2w-stream');
  const world=new MorphChunkGenerator(routedWorld(base,'luminous-subterra'));
  const adapter=new ChunkedWorldAdapter();
  for(let row=-4;row<=1;row++){
    const chunk=world.generate(0,row,0);
    adapter.addChunk({id:chunk.key,chunkX:0,chunkZ:row,origin:chunk.origin,bounds:chunk.bounds,geometry:chunk.collisionGeometry});
    chunk.group.traverse(n=>{if(n instanceof Mesh)n.geometry.dispose();});
  }
  let state=createFlightState(streamSpawn('luminous-subterra',seed)),stage=0;
  const crossings:number[]=[];
  let clearance=20;
  for(let i=0;i<2400;i++){
    const {y,z}=state.position;
    if(stage===0&&y>416)stage++;
    if(stage===1&&z< -240)stage++;
    if(stage===2&&y<225)stage++;
    const aim=stage===0?1.5:stage===2?-1.49:0;
    const pitch=(aim-state.attitude.pitch-.099*state.control.pitch*Math.abs(state.control.pitch))*5.8;
    state=stepFlight(state,{...NEUTRAL_INPUT,pitch},1/120,DEFAULT_CONTROLS);
    if((y<300)!==(state.position.y<300))crossings.push(Math.floor(z/220));
    clearance=Math.min(clearance,adapter.queryNearest(state.position,clearance)?.distance??clearance);
  }
  expect(crossings).toEqual([0,-2]);
  expect(clearance).toBeGreaterThan(4);
  expect(state.position.y).toBeLessThan(190);
  adapter.dispose();world.dispose();
});
