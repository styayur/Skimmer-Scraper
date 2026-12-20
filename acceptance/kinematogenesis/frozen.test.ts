import { describe,expect,it } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Mesh } from 'three';
import { advanceStreamMotion, createFlightState, freeGlide, requestSurface, SOURCE, VERSION } from '#jielliuq-rigid';
import { recipe, themes, type Theme } from '#v2w-stream-morph';
import { DEFAULT_CONTROLS } from '../../src/flight/controlSettings';
import { worldSettingsFromSearch,buildWorldShareUrl } from '../../src/world/worldConfig';
import { WorldStreamer } from '../../src/world/worldStreamer';
import { MorphChunkGenerator } from '../../src/world/morphChunk';
import { scoreContextFor } from '../../src/game/storage';

const settings = (theme:Theme,seed:number) => worldSettingsFromSearch('?theme='+theme+'&seed='+seed);
const output=process.env.MORPH_PROBES;
const spec = (seed:number,theme:Theme,world:WorldStreamer) => {
  return async (profile:'classic'|'precision',speed:number,side=0) => {
    const ctx={world,bodyRadius:3.2,settings:{...DEFAULT_CONTROLS,profile},worldUp:{x:0,y:1,z:0}};
    let flight=createFlightState({...world.getDefaultSpawn(),speed});
    let glide=requestSurface(freeGlide(),'capture');
    let margin=Infinity,first=0,recovery=0,released=0,blocked=0,distance=0,preRelease='';
    const changes:Array<[number,string]>=[];
    const path:number[][]=[];
    for(let i=0;i<(side ? 660:396);i++) {
      if(!world.isCollisionCovered(flight.position)) await world.prime(flight.position);
      const before=glide.phase;
      if(i===144 && !side) {preRelease=glide.phase;glide=requestSurface(glide,'release');}
      const input={yaw:i>=108 ? side : 0,pitch:!side&&i>=192&&i<228?.45:0,roll:0,boost:speed>=102};
      const step=advanceStreamMotion(flight,glide,input,ctx);
      if(step.status!=='ready') throw Error('Missing collision coverage');
      const a=flight.position,b=step.candidate.flight.position;
      const length=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
      const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2};
      margin=Math.min(margin,(world.queryNearest(mid,18)?.distance??18)-length/2-3.2);
      if(i%30===0 || !step.clear) path.push([i+1,b.x,b.y,b.z]);
      if(!step.clear) {blocked=i+1;break;}
      distance+=length;
      flight=step.candidate.flight;glide=step.candidate.state;
      if(before!==glide.phase) changes.push([i+1,glide.phase]);
      if(!first && glide.phase==='GLIDING')first=i+1;
      if(first && !recovery && glide.phase==='RECOVERY') recovery=i+1;
      if(first && !released && glide.phase==='FLIGHT') released=i+1;
    }
    const clear=!blocked && margin>0;
    const pass=clear && (side?!!recovery && released>recovery:
      first>0 && first<=144 && preRelease==='GLIDING' && released>144 && glide.phase==='FLIGHT');
    return {theme,seed,profile,speed,side,first,recovery,released,preRelease,blocked,margin,distance,changes,pass,path};
  };
};

describe('Morphogenesis static tile contract',()=>{
  it('verifies the exact separately packed stream and motion dependencies',()=>{
    const sha=(file:string)=>createHash('sha256').update(readFileSync('vendor/'+file)).digest('hex');
    expect(recipe).toBe('v2w-stream/1');
    expect(VERSION).toBe('0.7.0-dev.1');
    expect(SOURCE).toBe('5f32b0363cdddf898d0ae376e110c8c31d16c4f68fbf593405b29d77fd1d6ddd');
    expect(sha('jielliuq-0.7.0-dev.1.tgz')).toBe('cfab4152ff8ac5b260ddd578151352540aa6177925772d53bffbf5f71e58dc3d');
    expect(sha('v2w-stream-0.7.0-rc.7.tgz')).toBe('098751c2e68d53f88fb6266bdeccbd80b563ed31a041e7834ebceb878df60e20');
  });
  it('shares a vertex stream across rendering and collision, with distinct score and URL identities',()=>{
    const scores=new Set();
    for(const theme of themes) {
      const s=settings(theme,80190);
      expect(worldSettingsFromSearch(new URL(buildWorldShareUrl('https://example.org',s)).search)).toEqual(s);
      scores.add(scoreContextFor(s).worldAsset);
      const generator=new MorphChunkGenerator(s);
      const chunk=generator.generate(-164004,531104,0);
      const mesh=chunk.group.children[0] as Mesh;
      expect(mesh.geometry.getAttribute('position').array).toBe(chunk.collisionGeometry.getAttribute('position').array);
      expect(chunk.stats.collisionTriangles).toBe(chunk.stats.renderTriangles);
      mesh.geometry.dispose();chunk.collisionGeometry.dispose();generator.dispose();
    }
    expect(scores.size).toBe(themes.length);
  });
  it.each(themes)('retains a seam and a distant revisit in %s',async theme=>{
    const world=new WorldStreamer(settings(theme,507816));
    try {
      const home=world.getDefaultSpawn().position;
      await world.prime(home);
      const sample=()=>world.queryGlide(home,16);
      const hit=sample()!;
      expect(hit.distance).toBeGreaterThan(3.2);
      const near=world.semanticCandidates(home);
      expect(near.length).toBeGreaterThan(0);
      for(const pos of [{x:1e8,y:100,z:-1e8},{x:-22555,y:62,z:14500},home]) {
        await world.prime(pos);
        const s=world.getStreamerStats();
        expect(s.coverageComplete).toBe(true);
        expect(s.activeChunks).toBeLessThanOrEqual(41);
        expect(s.activeChunks).toBe(s.bvhCount);
      }
      expect(sample()!.point).toEqual(hit.point);
      expect(sample()!.contact!.logicalSurfaceId).toBe(hit.contact!.logicalSurfaceId);
      expect(world.getStreamerStats().rebaseCount).toBeGreaterThan(1);
      expect(world.getStreamerStats().disposedGeometryCount).toBeGreaterThan(0);
    } finally {world.dispose();}
    expect(world.getAdapterStats().bvhCount).toBe(0);
  });
  it('flies the paired speed, profile and lateral probes through the packaged stream kernel',async()=>{
    const seeds=output ? [...new Set([16838,80190,507816,721629,72271,278165,32676,642439,927523,1022551,1093822,1236364,
      ...Array.from({length:Number(process.env.MORPH_COUNT??10)},(_,i)=>1000+7919*i),
      ...Array.from({length:10},(_,i)=>290000047+105943*i)])] : [16838,927523,1022551,1093822,1236364];
    const rows=[];
    for(const theme of themes) for(const seed of seeds) {
      const world=new WorldStreamer(settings(theme,seed));
      try {
        const probe=spec(seed,theme,world);
        for(const profile of ['classic','precision'] as const)
          for(const speed of [34,66,102,116]) rows.push(await probe(profile,speed));
        for(const side of [-1,1]) rows.push(await probe('precision',66,side));
      } finally {world.dispose();}
    }
    if(output) writeFileSync(output,JSON.stringify({version:VERSION,source:SOURCE,
      commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),seeds,rows},null,2));
    for(const theme of themes) {
      const group=rows.filter(r=>r.theme===theme);
      console.log(theme,group.length,'blocked', group.filter(r=>r.blocked).length,'misses',group.filter(r=>!r.pass).length);
    }
    expect(rows.filter(r=>!r.pass).map(r=>[r.theme,r.seed,r.profile,r.speed,r.side,r.blocked])).toEqual([]);
  },output?1800000:360000);
});


