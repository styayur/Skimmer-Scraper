import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {ChunkedWorldAdapter} from '#jielliuq-frontier/three';
import {repairTidalFlights} from '#v2w-mnemosyne/repair';
import {fitTidalSamples} from '../../src/world/tidalSamples';
import {checkTidalContacts} from '../../src/world/tidalContacts';
import {patchFromFile} from '../../src/world/tidalPatch';

const read=(name:string)=>JSON.parse(readFileSync(
  new URL('../../acceptance/continuum/tidal/'+name+'-flight.json',import.meta.url),'utf8'));
const approaches=(name:string)=>[read(name+'-original'),read('calibration/'+name+'-left-simulated'),
  read('calibration/'+name+'-right-simulated')];

it('blocks a legal linked translation that changes the original surface contacts',()=>{
  const plan=patchFromFile({format:'v2w-tidal-repair/2',theme:'snowmelt',seed:8131,opening:0,
    edits:[{cell:0,side:-1,rib:0,shift:-6.5,lift:0},{cell:0,side:-1,rib:1,shift:-2.5,lift:0}]});
  expect(checkTidalContacts(plan)).toBe('changed');
});

it('requires two to six distinct original K records from one opening and seed',()=>{
  const [a,b]=approaches('snowmelt');
  for(const files of [[a],[a,a],[a,{...a,events:[]}],Array(7).fill(a),
    [a,read('snowmelt-revised')],[a,{...b,truncated:true}],[a,{...b,seed:a.seed+1}],
    [a,{...b,opening:8}],[a,{...b,opening:undefined}],[a,{...b,attempts:[]}],[a,{...b,hz:60}]])
    expect(fitTidalSamples(files,.35)).toBe('invalid');
  expect(fitTidalSamples([a,b],.51)).toBe('invalid');
});

for(const theme of ['snowmelt','estuary']){
  it('fits '+theme+' without adjusting the controls and can keep the original surface contacts',()=>{
    const records=approaches(theme);
    const before=JSON.stringify(records);
    const chosen=fitTidalSamples(records,'preserve');
    if(typeof chosen==='string')throw Error(chosen);
    const direct=repairTidalFlights(records,ChunkedWorldAdapter,{margin:chosen.margin,runout:48});
    expect(direct).toMatchObject({status:'REPAIRED',repair:chosen.repair,forecast:{checked:144},
      checked:chosen.observed,guidance:[{x:0,y:0},{x:0,y:0},{x:0,y:0}]});
    expect(chosen.projected).toBe(144);
    expect(chosen.vegetation).toBe(false);
    expect(checkTidalContacts(chosen.repair)).toBe('unchanged');
    expect(patchFromFile(chosen.repair)).toEqual(chosen.repair);
    expect(JSON.stringify(records)).toBe(before);
    if(theme==='snowmelt'){
      const wider=fitTidalSamples(records,.35);
      expect(wider).toMatchObject({margin:.35,vegetation:true,projected:144});
      expect(chosen.margin).toBeLessThan(.35);
    }
  },90_000);
}
