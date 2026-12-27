import {it,expect} from 'vitest';
import {tidalFleet,tidalRoute,tidalSpawn} from '#v2w-tidal/tidal';
import {TidalFleet} from '../../src/world/tidalFleet';
import {TidalRun} from '../../src/game/tidalRun';
import {DynamicColliderRegistry} from '../../src/world/dynamicColliderRegistry';
import {isTidal,integrated,generateTile,streamSpawn} from '../../src/world/integration';
import {buildWorldShareUrl,worldSettingsFromSearch} from '../../src/world/worldConfig';
import {frontierEngine} from '../../src/flight/packagedMotion';

it('keeps historic routes separate while preserving the seed and the new collision payload',()=>{
  for(const name of ['snowmelt','estuary'] as const){
    const key='v2w013-'+name;
    if(!isTidal(key))throw Error('missing route');
    const settings=worldSettingsFromSearch('?theme='+key+'&seed=8131');
    const search=new URL(buildWorldShareUrl('https://example.org',settings)).search;
    expect(worldSettingsFromSearch(search).theme).toBe(key);
    expect(streamSpawn(key,8131)).toEqual(tidalSpawn(name,8131));
    const old='v2w091-'+name;
    if(!integrated(old))throw Error('missing archive');
    const packet=generateTile(key,8131,0,-2);
    expect(packet.positions.length).toBeGreaterThan(generateTile(old,8131,0,-2).positions.length);
    expect(packet.spans.some(s=>s.id.includes('tidal.-2.'))).toBe(true);
  }
  expect(integrated('v2w013-test')).toBe(false);
  expect(isTidal('v2w013-estuary-o-8')).toBe(false);
  expect(isTidal('v2w013-estuary-o12')).toBe(false);
  const revised='v2w013-snowmelt-o16';
  const opts=worldSettingsFromSearch('?theme='+revised+'&seed=8131');
  expect(worldSettingsFromSearch(new URL(buildWorldShareUrl('https://example.org',opts)).search).theme).toBe(revised);
  expect(generateTile(revised,8131,0,0).fingerprint).not.toBe(generateTile('v2w013-snowmelt',8131,0,0).fingerprint);
  expect(generateTile(revised,8131,1,0).fingerprint).toBe(generateTile('v2w013-snowmelt',8131,1,0).fingerprint);
});

it('uses identical posed geometry for rider support, render, reset and swept collisions',()=>{
  const dynamic=new DynamicColliderRegistry();
  const fleet=new TidalFleet('estuary',8207,dynamic);
  const first=fleet.snapshot();
  expect(dynamic.count).toBe(3);
  const expected=tidalFleet('estuary',8207)[0];
  for(let i=0;i<120;i++)fleet.step(1/120);
  const p=expected.pose(120);
  expect(fleet.snapshot()[0].position).toEqual(p);
  expect(fleet.group.children[0].position).toMatchObject(p);
  expect(dynamic.sweep({...p,y:p.y+5},{...p,y:p.y-8},.8)).not.toBeNull();
  fleet.preview(37);
  expect(fleet.group.children[0].position).toMatchObject(expected.pose(37));
  expect(fleet.snapshot()[0].position).toEqual(p);
  expect(dynamic.sweep({...p,y:p.y+5},{...p,y:p.y-8},.8)).not.toBeNull();
  fleet.preview(null);
  expect(fleet.group.children[0].position).toMatchObject(p);
  fleet.shiftOrigin({x:220,y:0,z:-220});
  expect(fleet.snapshot()[0].position).toEqual(p);
  fleet.reset();
  expect(fleet.snapshot()).toEqual(first);
  fleet.dispose();
  expect(dynamic.count).toBe(0);
});

it('scores swept gate crossings once and bounds the in-memory trajectory',()=>{
  const spawn=tidalSpawn('snowmelt',8131).position;
  const challenge=new TidalRun('snowmelt',8131,frontierEngine,spawn);
  const gate=tidalRoute('snowmelt',8131)[0].position;
  const a={...gate,z:gate.z+2},b={...gate,z:gate.z-2};
  challenge.step(a,false);
  expect(challenge.step(b,false)).toMatchObject({passed:true,count:1,score:1,offset:0});
  challenge.step(a,false);
  expect(challenge.step(b,false)).toBeUndefined();
  for(let i=0;i<7300;i++)challenge.step(b,false);
  const log=challenge.diagnostic();
  expect(log.truncated).toBe(true);
  expect(log.positions.length).toBe(7201);
  expect(log.events).toHaveLength(1);
  log.positions[0].x=0;
  expect(challenge.diagnostic().positions[0]).toEqual(spawn);
});

it('retains shield targets separately from resolved poses and bounds the payload',()=>{
  const spawn=tidalSpawn('snowmelt',8131).position;
  const run=new TidalRun('snowmelt',8131,frontierEngine,spawn);
  const target={...spawn,y:spawn.y-1};
  for(let i=0;i<7201;i++)run.step(spawn,true,undefined,{target,envelope:'shield'});
  target.x=999;
  const log=run.diagnostic();
  expect(log.impacts).toHaveLength(7200);
  expect(log.attempts).toHaveLength(256);
  expect(log.attempts[0]).toEqual({tick:1,target:{...spawn,y:spawn.y-1},envelope:'shield'});
  expect(log.positions[1]).toEqual(spawn);
  expect(JSON.stringify(log).length).toBeLessThan(1500000);
  log.attempts[0].target.x=0;
  expect(run.diagnostic().attempts[0].target.x).toEqual(spawn.x);
});

it('keeps only four seconds of photographic poses and never shares mutable snapshots',()=>{
  const spawn=tidalSpawn('snowmelt',8131).position;
  const run=new TidalRun('snowmelt',8131,frontierEngine,spawn);
  for(let i=1;i<=502;i++)run.step({...spawn,x:i},false,{yaw:i,pitch:0,roll:0});
  expect(run.frame(21)).toBeNull();
  expect(run.frame(22)?.position.x).toBe(22);
  const frame=run.frame(502)!;
  frame.position.x=0;
  expect(run.frame(502)?.position.x).toBe(502);
  expect(run.frame(502)?.attitude.yaw).toBe(502);
  expect(run.frame(503)).toBeNull();
});
