import { expect, test } from 'vitest';
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';
import { surveyNormals } from '../../src/world/realmHorizon';
import { tideway } from '#v2w-stream';
import { survey } from '../../src/world/survey';
import { Migration } from '../../src/game/migration';
import { geography } from '../../src/world/spatialTopology';
import { skies, roostAt } from '../../src/world/migration';
import { landscape, terrainGrid } from '../../src/world/landscape';
import { ChunkedWorldAdapter } from '../../src/world/chunkedWorldAdapter';
import { MorphChunkGenerator } from '../../src/world/morphChunk';
import { resolveWorldSettings } from '../../src/world/worldConfig';
import { createFlightState, NEUTRAL_INPUT, stepFlight } from '../../src/flight/flightModel';
import { DEFAULT_CONTROLS } from '../../src/flight/controlSettings';
import { mulberry32 } from '../../src/world/rng';
import { flightWouldCollide } from '../../src/game/shield';

test('flat survey caps with zero area never submit a zero normal to WebGL',()=>{
  const positions=new Float32BufferAttribute([
    0,0,0, 1,0,0, 0,1,0,
    0,0,0, 1,1,1, 2,2,2,
    0,2,0, 0,2,0, 1,2,3,
    0,0,0, 0,1,0, 0,0,1,
  ],3);
  const g=new BufferGeometry().setAttribute('position',positions);
  surveyNormals(g);
  expect([...g.index!.array]).toEqual([0,1,2,9,10,11]);
  expect(g.getAttribute('position')).toBe(positions);
  const good=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(positions.array.slice(0,9),3));
  surveyNormals(good);
  expect(good.index).toBeNull();
  g.dispose();
  good.dispose();
});

const random=mulberry32(0x1700);
const seeds=[0,334458,4294967295,...Array.from({length:32},()=>Math.floor(random()*2**32))];
const base={x:0,y:20,z:120};
test('the pilot chart samples an absolute landmark and finite ground after a rebase in all skies',()=>{
  for(const world of skies)for(const seed of [0,334458,0xffffffff]){
    const settings=resolveWorldSettings({seed:String(seed)});
    const position={x:12200,y:190,z:-16250};
    const chart=survey({world,settings,position,yaw:0,revision:()=>0});
    const {x,y,z}=chart.mark;
    expect([x,y,z,chart.height(x,z)].every(Number.isFinite)).toBe(true);
    if(world==='silk-expanse'||world==='celestial-archipelago'){
      expect(y).toBeLessThan(-325);
      expect(y-chart.height(x,z)).toBeGreaterThan(23);
    }
    if(world==='luminous-subterra')expect(y).toBeGreaterThan(290);
  }
},15000);
for(const world of skies){
  test(world+' uses six distinct local exits outside the launch sails across seeded catchments',()=>{
    const seen=new Set();
    for(const seed of seeds)for(const sign of [-1,1]){
      const p={x:sign*13320,y:8,z:-sign*15000};
      const r=roostAt(world,seed,p);
      expect(roostAt(world,seed,{...p})).toEqual(r);
      expect(new Set([world,...geography[world].routes,r.climb,r.turn]).size).toBe(5);
      seen.add(r.turn);seen.add(r.climb);
      expect(roostAt(world,seed,{...p,x:p.x+3000}).east).not.toBe(r.east);
    }
    expect(seen.size).toBe(6);
  });
}
test('all six branches of the same island region span the other six skies',()=>{
  const all=[-400,-30,120].flatMap(y=>{
    const r=roostAt('celestial-archipelago',334458,{...base,y});
    return [r.turn,r.climb];
  });
  expect(new Set(all).size).toBe(6);
});

function replay(mode:'turn'|'climb',yaw=0){
  const m=new Migration();
  let flight=createFlightState({position:base,yaw});
  for(let step=0;step<300;step++){
    const old=flight;
    flight=stepFlight(old,NEUTRAL_INPUT,1/120,DEFAULT_CONTROLS);
    m.step('city',334458,old.position,flight,{point:{...flight.position,y:0},distance:20,surfaceId:'floor',chunkId:'a'},false);
  }
  expect(m.snapshot().flock?.habitat).toBe(0);
  expect(m.request()).toBe(false);
  const initial=m.snapshot().flock!;
  for(let step=0;step<320;step++){
    const old=flight;
    flight=stepFlight(old,{...NEUTRAL_INPUT,pitch:mode==='climb'&&step<96?1:0,yaw:mode==='turn'?1:0},1/120,DEFAULT_CONTROLS);
    const event=m.step('city',334458,old.position,flight,mode==='turn'
      ? {point:{...flight.position,y:0},distance:20,surfaceId:'floor',chunkId:'a'} : null,false);
    if(event?.discovery){
      expect(event.discovery.branch).toBe(mode);
      expect(m.snapshot().flock).toEqual(initial);
      return {flight,m};
    }
  }
  throw Error('No discovery');
}
test('climb and bank are reproducible, cross the yaw wrap, and require explicit consent',()=>{
  for(const branch of ['climb','turn'] as const){
    const {flight,m}=replay(branch,-.1);
    const view=m.snapshot();
    expect(view).toEqual(replay(branch,-.1).m.snapshot());
    expect(view.destination).toBe(view.flock?.[branch]);
    expect(m.request()).toBe(true);
    const next=stepFlight(flight,NEUTRAL_INPUT,1/120);
    expect(m.step('city',334458,flight.position,next,null,false)?.destination).toBe(view.destination);
    expect(m.request()).toBe(false);
  }
});
test('waiting, an impact, and ignoring a flock do not create a crossing',()=>{
  for(const impact of [true,false]){
    const {flight,m}=replay('turn');
    for(let i=0;i<150;i++)m.step('city',1,flight.position,flight,null,false);
    expect(m.snapshot().remaining).toBe(850);
    let current=flight;
    for(let i=0;i<1700;i++){
      const next=stepFlight(current,NEUTRAL_INPUT,1/120);
      expect(m.step('city',334458,current.position,next,null,impact&&i===0)?.destination).toBeUndefined();
      current=next;
    }
    expect(m.snapshot().flock).toBeUndefined();
  }
});

for(const theme of ['silk-expanse','celestial-archipelago'] as const){
  test(theme+' shares both edges and clears the lower arch through the real BVH',()=>{
    const silk=theme==='silk-expanse';
    for(const seed of seeds){
      const settings={...resolveWorldSettings({seed:String(seed)}),theme};
      const strata=landscape(settings);
      const x=seed%81-40,z=-Math.floor(seed%503);
      const edge=(x:number,z:number,axis:number,side:number)=>{
        const p=terrainGrid(strata,x,z,8).positions;
        const heights=new Set<number>();
        for(let i=0;i<p.length;i+=3)if(p[i+axis]===side)heights.add(p[i+1]);
        return heights;
      };
      for(const axis of [0,2])expect(edge(x,z,axis,220)).toEqual(edge(x+Number(axis===0),z+Number(axis===2),axis,0));
      const generator=new MorphChunkGenerator(settings);
      const chunk=generator.generate(silk?-3:0,silk?0:-3,0);
      const adapter=new ChunkedWorldAdapter();
      adapter.addChunk({id:chunk.key,chunkX:chunk.chunkX,chunkZ:chunk.chunkZ,origin:chunk.origin,
        bounds:chunk.bounds,geometry:chunk.collisionGeometry,surfaceSpans:chunk.surfaceSpans});
      const {axis}=tideway(theme,seed);
      const p=chunk.topology!.hints.find(h=>h.position.y<-325)!.position;
      const cross=axis(0,-550);
      const at=(along:number)=>({x:silk?along:cross,y:p.y,z:silk?cross:along});
      for(let v=-650;v<=-450;v+=3)expect(adapter.queryNearest(at(v),6)).toBeNull();
      const ship=createFlightState({position:at(-550),yaw:0});
      expect(flightWouldCollide(ship,{...ship,position:{...ship.position,y:p.y+170}},adapter)).toBe(true);
      expect(flightWouldCollide(ship,{...ship,position:{...ship.position,y:p.y-125}},adapter)).toBe(true);
      chunk.group.traverse(o=>{if(o instanceof Mesh)o.geometry.dispose();});
      adapter.dispose();generator.dispose();
    }
  },30000);
}
