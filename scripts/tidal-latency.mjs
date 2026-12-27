// Pool raw observations across paired rounds of a single build and load context.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const inputs=process.argv.slice(2);
assert.ok(inputs.length && new Set(inputs).size===inputs.length);
const rounds=inputs.map(p=>JSON.parse(readFileSync(p,'utf8')));
const A='v2w091-snowmelt',B='v2w013-snowmelt';
const {sourceCommit}=rounds[0].cases[0];
assert.match(sourceCommit,/^[0-9a-f]{40}$/);
const beforeFix=new Set([
  '890f0d8e77daa18704d92eca5cb579cb7acf63ea','bb6e29f0920a433f67af8606401cd8faa7f24065',
  'e94e6cb1fc9f632b52432b902aaa49887c8e5420','09b65a8f249b0f5fd6b3961ddc9f861163db8bee',
  'ed676793785aff594924e4f00eeeb4e8f5b845f4'
]);
const expected=beforeFix.has(sourceCommit)?'jielliuq/0.10.0-dev.1':sourceCommit==='1dcc42c2edfd39477d162cac4d49cb54c82db50e'?'jielliuq/0.10.0-dev.2':'jielliuq/0.10.0';
const percentile=(a,p)=>[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
const describe=a=>({n:a.length,p50:percentile(a,.5),p95:percentile(a,.95),max:percentile(a,1),
  above33:a.filter(x=>x>33.33).length,above50:a.filter(x=>x>50).length});
for(const r of rounds){
  assert.equal(r.browser,rounds[0].browser);
  assert.equal(r.parallel,rounds[0].parallel);
  assert.deepEqual(r.cases.map(c=>c.theme),[A,B,B,A,B,A,A,B]);
  for(const {theme,dirty,sourceCommit:commit,seed,engine,samples,errors} of r.cases){
    assert.equal(commit,sourceCommit);
    assert.equal(dirty,false);
    assert.equal(engine,theme===A?'jielliuq/0.7.0':expected);
    assert.equal(seed,8131);
    assert.deepEqual(errors,[]);
    assert.equal(samples.events,32);
    assert.equal(samples.unexpected,0);
    assert.equal(samples.latency.length,32);
    assert.ok(samples.frames.length>0);
    for(const v of [...samples.latency,...samples.frames])assert.ok(Number.isFinite(v)&&v>=0);
  }
}
const rows=[A,B].map(theme=>{
  const runs=rounds.map(r=>r.cases.filter(c=>c.theme===theme));
  const all=runs.flat();
  const worst=all.reduce((a,b)=>Math.max(...a.samples.latency)>=Math.max(...b.samples.latency)?a:b);
  return {theme,latencyMs:describe(all.flatMap(c=>c.samples.latency)),framesMs:describe(all.flatMap(c=>c.samples.frames)),
    longFrameOverlap:all.every(c=>c.samples.supported)?all.reduce((n,{samples:s})=>n+
      s.edgeTimes.filter(([a,b])=>b-a>33.33&&s.longFrames.some(e=>a<e.startTime+e.duration&&b>e.startTime)).length,0):null,
    roundP95:runs.map(cs=>percentile(cs.flatMap(c=>c.samples.latency),.95)),
    worstCase:{number:all.indexOf(worst)+1,frameMs:describe(worst.samples.frames),stats:worst.stats}};
});
console.log(JSON.stringify({sourceCommit,browser:rounds[0].browser,load:rounds[0].parallel,rows},null,2));
