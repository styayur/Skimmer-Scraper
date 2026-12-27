import {expect,it} from 'vitest';
import {Mesh} from 'three';
import {tidalAir} from '../../src/render/tidalWeather';
import {MorphChunkGenerator} from '../../src/world/morphChunk';
import {worldSettingsFromSearch} from '../../src/world/worldConfig';

it('reconstructs the cloud field from an absolute tick and a world point',()=>{
  for(const seed of [8131,8207])for(const t of [0,10,121.9,28800]){
    const at=(s:number)=>tidalAir(seed,s,350,-9971);
    const d=.001,prev=at(t-d),now=at(t),next=at(t+d);
    expect(at(t)).toEqual(now);
    expect(now.cover).toBeGreaterThanOrEqual(0);
    expect(now.cover).toBeLessThanOrEqual(1);
    expect((next.driftX-prev.driftX)/(2*d)).toBeCloseTo(now.windX,5);
    expect((next.driftZ-prev.driftZ)/(2*d)).toBeCloseTo(now.windZ,5);
    expect(tidalAir(seed,t,0,0).cover).not.toBe(now.cover);
  }
});

function generator(theme:string,seed=8131){
  return new MorphChunkGenerator(worldSettingsFromSearch('?autostart=1&gen=4&theme='+theme+'&seed='+seed));
}
it.each([['snowmelt',8131],['estuary',8207]] as const)('draws clipped %s water outside the collision payload',(name,seed)=>{
  const gen=generator('v2w013-'+name,seed);
  const wet=gen.prepare(0,0,0),dry=gen.prepare(1,0,0);
  expect(wet.liquid?.length).toBeGreaterThan(0);
  expect(dry.liquid?.length).toBe(0);
  const chunk=gen.assemble(wet);
  const mesh=chunk.group.getObjectByName('tidal-water') as Mesh;
  expect(mesh.geometry.getAttribute('position').array).toBe(wet.liquid);
  expect(chunk.collisionGeometry.getAttribute('position').array).toBe((chunk.group.children[0] as Mesh).geometry.getAttribute('position').array);
  expect(chunk.fingerprint).toBe(wet.fingerprint);
  expect(chunk.stats.renderTriangles-chunk.stats.collisionTriangles).toBe(wet.liquid!.length/9);
  expect(wet.stats.renderTriangles).toBe(wet.stats.collisionTriangles);
  expect(gen.assemble(dry).group.children).toHaveLength(1);
  expect(()=>gen.assemble({...wet,liquidFingerprint:null})).toThrow(/water/);
  for(const v of [NaN,-1,221,Infinity,wet.liquid![0]+.5]){
    const liquid=wet.liquid!.slice();
    liquid[0]=v;
    expect(()=>gen.assemble({...wet,liquid})).toThrow(/water/);
  }
  gen.dispose();
});
it('keeps legacy tiles dry even when a worker incorrectly attaches a tidal packet',()=>{
  const gen=generator('v2w091-snowmelt'),packet=gen.prepare(0,0,0);
  expect(packet.liquid).toBeNull();
  expect(gen.assemble(packet).group.children).toHaveLength(1);
  expect(()=>gen.assemble({...packet,liquid:new Float32Array(9)})).toThrow(/water/);
  gen.dispose();
});
