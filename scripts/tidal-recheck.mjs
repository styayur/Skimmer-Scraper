// Use only a trusted local checkout for the compiler argument. No module name
// is ever taken from a flight recording.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
const [compiler,dir]=process.argv.slice(2);
const engine=resolve('vendor/jielliuq-frontier/runtime/dist/three.js');
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const rows=[];
let sourceCommit;
for(const run of ['cruise2','follow','boost'])for(const name of ['snowmelt','estuary']){
  const base=join(dir,run,name),meta=read(base+'.json'),file=base+'-flight.json';
  const log=read(file),expected=read(base+'-audit.json');
  sourceCommit??=meta.sourceCommit;
  assert.match(sourceCommit,/^[0-9a-f]{40}$/);
  assert.equal(sourceCommit,meta.sourceCommit);
  assert.equal(meta.dirty,false);
  assert.deepEqual(meta.errors,[]);
  assert.equal(meta.seed,log.seed);
  assert.equal(log.theme,name);
  assert.equal(meta.engine,log.engine);
  assert.deepEqual(log.events,meta.events);
  assert.deepEqual(log.impacts,meta.impacts);
  assert.equal(log.positions.length,meta.ticks+1);
  assert.equal(log.truncated,false);
  assert.equal(expected.input,createHash('sha256').update(readFileSync(file)).digest('hex'));
  const report=JSON.parse(execFileSync(process.execPath,[resolve(compiler),engine,file],{encoding:'utf8'}));
  assert.deepEqual(report,expected);
  const hits=log.events.filter(e=>e.passed).length;
  const controlled=run!=='cruise2';
  assert.equal(log.events.length,12);
  assert.equal(report.impactAudit.reproduced,log.impacts.length);
  assert.deepEqual(report.impactAudit.unresolved,[]);
  if(controlled){
    assert.equal(hits,12);
    assert.equal(log.impacts.length,0);
    assert.equal(report.trials[0].status,'NO_CONTACT');
    assert.equal(report.trials[0].ticks,meta.ticks);
    assert.equal(meta.keyEvents.some(([,code,pressed])=>code==='ShiftLeft'&&pressed),run==='boost');
  }else{
    assert.equal(log.impacts.length,1);
    assert.equal(report.trials[0].tick,log.impacts[0]);
    assert.equal(report.trials[0].chord,'attempted');
    assert.equal(report.trials[0].editable,false);
    assert.equal(report.revision,null);
  }
  const offsets=log.events.map(e=>e.offset);
  const last=meta.samples.at(-1);
  rows.push({run,theme:name,seed:meta.seed,ticks:meta.ticks,hits,impacts:log.impacts,
    worstOffsetM:Math.max(...offsets),lastGateSeconds:log.events.at(-1).tick/120,
    bufferedEntries:last.stops.entries,visibleCoverageSamples:meta.samples.filter(s=>s.covered&&s.chunks===s.bvh).length,
    samples:meta.samples.length,witness:report.trials[0].status});
}
console.log(JSON.stringify({sourceCommit,scope:'two seeds, no steering vs scripted keyboard, headless Chromium',rows},null,2));
