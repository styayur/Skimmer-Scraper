// Compact, manifest-addressed browser evidence. Source logs remain external,
// including runs where the script wrote its trace and then rejected a flight.
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const [out,...files]=process.argv.slice(2);
assert(out && files.length,'Usage: node scripts/lab-results.mjs NEW_REPORT.json FLIGHT_JSON ...');
const evidence={scope:'Chromium WebGL Legacy input smoke',human:null,hardwarePerformance:null,
  motionQualified:false,logs:[],packages:{},flights:0,playerChecks:0,wingImpacts:0,releases:0};
for (const file of files) {
  const raw=await readFile(file), {browser,renderer,human,errors,runs}=JSON.parse(raw);
  assert.equal(human,null);
  assert.deepEqual(errors,[]);
  assert.equal(runs[0].hash,runs.at(-1).hash);
  const log=evidence.logs.length;
  evidence.logs.push({browser,renderer,sha256:createHash('sha256').update(raw).digest('hex')});
  for(const [i,r] of runs.entries()) {
    const {hash,worldId,seed,engine,loadMs,release}=r;
    assert.equal(engine,'legacy');
    if (i) {
      assert(release.bvhBefore>0 && release.bvhAfter===0 && release.dynamicBvhAfter===0 &&
        release.rootChildrenAfter===0 && release.disposedGeometryCount>0);
      evidence.releases++;
    }
    const pack=evidence.packages[hash]??={worldId,seed,engine,flights:[],loads:[]};
    pack.loads.push({log,ms:loadMs,bvh:release.bvhBefore,after:release.bvhAfter,disposed:release.disposedGeometryCount});
    for(const {trace,wings,inputs,kind,target} of r.flights) {
      const tail=trace.at(-1);
      const contact=trace.filter(t=>t.id===target && t.phase==='GLIDING');
      const covered=trace.every((t,i)=>t.tick===i*12 && !t.buffering && t.covered && t.wings===3);
      const free=kind!=='excursion' || (tail.phase==='GLIDING' && trace.some(t=>t.phase==='FLIGHT' && t.d>20));
      const detour=kind!=='return' || (trace.filter(t=>t.id==='mesa-8' && t.phase==='GLIDING').length>=5 &&
        trace.some(t=>t.id==='span-e1' && t.phase==='GLIDING') && tail.phase==='FLIGHT');
      const player=contact.length>=5 && covered && free && detour && trace.every(t=>!t.shield);
      const wingHits=wings.map(w=>w.impacts);
      const capture=inputs.findIndex(t=>t.surface==='capture')*12;
      assert(wings.length===3 && wings.every(w=>w.decisions>0));
      pack.flights.push({log,kind,target,ticks:tail.tick,capture,covered,player,shield:tail.shield,wingHits,
        firstSample:contact[0]?.tick??null,glidingSamples:contact.length,
        peakDistanceM:Math.round(100*Math.max(...trace.map(t=>t.d)))/100,
        speedMps:['min','max'].map(k=>Math.round(100*Math[k](...trace.map(t=>t.speed)))/100)});
      evidence.flights++;
      evidence.playerChecks+=Number(player);
      evidence.wingImpacts+=wingHits.reduce((a,b)=>a+b,0);
    }
  }
}
await writeFile(out,JSON.stringify(evidence,null,2)+'\n',{flag:'wx'});
console.log(Object.keys(evidence.packages).length,'packages',evidence.flights,'flights',evidence.playerChecks,
  'passed player checks',evidence.wingImpacts,'wing hits',evidence.releases,'verified releases');
