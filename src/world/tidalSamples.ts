import {repairTidalFlights,type TidalRepair} from '#v2w-mnemosyne/repair';
import {ChunkedWorldAdapter} from '#jielliuq-frontier/three';
import type {RecordedFlight} from '../game/tidalRevision';
import {checkTidalContacts} from './tidalContacts';

export type SampleReview='invalid'|'unresolved'|'structure'|{
  repair:TidalRepair;
  margin:number;
  observed:number;
  projected:number;
  sensitive:boolean;
  vegetation:boolean;
};

// The caller supplies independent original K files. Never generate or offset
// positions here. The compiler reproduces contacts and checks every chord.
export function fitTidalSamples(records:readonly unknown[],choice:number|'preserve'):SampleReview {
  if(!Array.isArray(records)||records.length<2||records.length>6||
     choice!=='preserve'&&![.12,.35,.5].includes(choice))return 'invalid';
  const seen=new Set<string>();
  try{
    for(const value of records){
      const row=value as RecordedFlight;
      if(!row||row.format!=='v2w-tidal-flight/1'||'repair' in row||
         row.generator!=='v2w-stream/0.13.0'||row.engine!=='jielliuq/0.10.0'||
         row.opening===undefined||row.truncated!==false||
         !Array.isArray(row.positions)||row.positions.length>7201||
         !Array.isArray(row.impacts)||!Array.isArray(row.attempts)||row.attempts.length>256||
         row.impacts.length!==row.attempts.length)return 'invalid';
      // Ignore formatting, key order and scoring annotations when comparing logs.
      const key=JSON.stringify([row.positions.map(p=>[p.x,p.y,p.z]),
        row.attempts.map(a=>[a.tick,a.envelope,a.target.x,a.target.y,a.target.z])]);
      if(seen.has(key))return 'invalid';
      seen.add(key);
    }
    // Use the compiler's 5 cm challenge increment. Check every larger choice
    // before accepting one because contact sets need not change monotonically.
    const margins=choice==='preserve'?[.5,.45,.4,.35,.3,.25,.2,.15,.12]:[choice];
    let changed=false;
    for(const margin of margins){
      const result=repairTidalFlights(records,ChunkedWorldAdapter,{runout:48,steering:0,margin});
      if(result.status!=='REPAIRED'||result.repair?.format!=='v2w-tidal-repair/2'||!result.forecast)continue;
      const contacts=checkTidalContacts(result.repair);
      if(contacts==='changed'||choice==='preserve'&&contacts!=='unchanged'){
        changed=true;
        continue;
      }
      return {repair:result.repair,margin,observed:result.checked,projected:result.forecast.checked,
        vegetation:contacts==='vegetation',
        sensitive:!!(result.tube.challenge.witness||result.forecast.challenge.witness)};
    }
    return changed?'structure':'unresolved';
  }catch{return 'invalid'}
}
