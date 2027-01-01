import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {it,expect} from 'vitest';
import {ChunkedWorldAdapter} from '#jielliuq-frontier/three';
import {repairTidalFlights} from '#v2w-mnemosyne/repair';
import {studyTidalFlight} from '#v2w-mnemosyne/study';
import {patchFromFile} from '../../src/world/tidalPatch';
import type {RecordedFlight} from '../../src/game/tidalRevision';

const file=(name:string)=>readFileSync(new URL('../../acceptance/continuum/tidal/'+name+'.json',import.meta.url));
const record=JSON.parse(file('reflight').toString());
function read(name:string,hash:string):RecordedFlight {
  const bytes=file(name+'-flight');
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(hash);
  return JSON.parse(bytes.toString());
}
for(const theme of ['snowmelt','estuary']){
  it('replays the original and edited '+theme+' browser downloads with identical pre-impact positions',()=>{
    const {before,after,plan,restored,originalSpawn,revisedSpawn}=record.rows.find((row:{theme:string})=>row.theme===theme);
    const original=read(theme+'-original',before.sha256);
    const revised=read(theme+'-revised',after.sha256);
    expect(patchFromFile(JSON.parse(file(theme+'-original-repair').toString()))).toEqual(plan);
    expect(original).not.toHaveProperty('repair');
    expect(revised).toMatchObject({repair:plan,opening:0,impacts:[]});
    const tick=original.impacts[0];
    const controls=(run:string)=>JSON.parse(file(theme+'-'+run+'-controls').toString());
    const oldInput=controls('original'),newInput=controls('revised');
    for(const field of ['events','samples']){
      const prefix=(row:[number,...unknown[]])=>row[0]<tick;
      expect(oldInput[field].length).toBeGreaterThan(10);
      expect(newInput[field].filter(prefix)).toEqual(oldInput[field].filter(prefix));
    }
    for(const [index,position,speed] of newInput.samples){
      expect(position).toEqual(revised.positions[index]);
      expect(speed).toBeGreaterThan(60);
    }
    expect(revised.positions.slice(0,tick)).toEqual(original.positions.slice(0,tick));
    expect(revised.positions[tick]).toEqual(original.attempts[0].target);
    expect(revised.positions.at(-1)!.z).toBeLessThan(-232);
    expect(restored).toBe(before.fingerprint);
    expect(after.fingerprint).not.toBe(restored);
    for(const spawn of [originalSpawn,revisedSpawn])
      expect(spawn).toMatchObject({mode:'title',fatal:false,coverage:true});
    const result=repairTidalFlights([original],ChunkedWorldAdapter,{runout:48,margin:.35});
    expect(result).toMatchObject({repair:plan,status:'REPAIRED',forecast:{checked:48}});
    const study=studyTidalFlight(revised,ChunkedWorldAdapter,{revise:true});
    expect(study.trials).toEqual([{status:'NO_CONTACT',ticks:revised.positions.length-1,opening:0}]);
    expect(study.revision).toBeNull();
    expect(()=>repairTidalFlights([revised],ChunkedWorldAdapter)).toThrow();
  },30000);
}
it('reports a second impact only one tick later on the original Snowmelt proposal',()=>{
  const row=JSON.parse(file('counterexample').toString()).rows[0];
  const revised=read('snowmelt-short',row.after.sha256);
  const original=read('snowmelt-original',row.before.sha256);
  expect(revised.positions[589]).toEqual(original.attempts[0].target);
  const study=studyTidalFlight(revised,ChunkedWorldAdapter,{revise:true});
  expect(study.trials).toHaveLength(1);
  expect(study.trials[0]).toMatchObject({status:'HIT',tick:590,feature:row.before.status.feature,chord:'attempted'});
  expect(study.impactAudit).toEqual({reported:1,reproduced:1,unresolved:[]});
  expect(study.revision).toBeNull();
},30000);
