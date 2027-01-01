// Recompile the saved calibration runs in the producer's own dependencies.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [checkout,dir]=process.argv.slice(2);
assert(checkout&&dir,'Provide a trusted V2Wpro 0.15 checkout and the Tidal evidence folder');
const load=path=>import(pathToFileURL(resolve(checkout,path)));
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const commit=execFileSync('git',['rev-parse','HEAD'],{cwd:checkout,encoding:'utf8'}).trim();
execFileSync('git',['diff','--quiet','HEAD','--'],{cwd:checkout});
assert.equal(read(join(checkout,'package.json')).version,'0.15.0');
assert.equal(read(join(checkout,'node_modules/jielliuq/package.json')).version,'0.10.0');
const {repairTidalFlights}=await load('sdk.js');
const {ChunkedWorldAdapter}=await load('node_modules/jielliuq/dist/three.js');
const files=join(dir,'calibration');
const results=new Map();
for(const name of ['report.json','controls.json']){
  for(const row of read(join(files,name)).rows){
    const {theme,seed,margin,runout,edits}=row;
    assert(['snowmelt','estuary'].includes(theme));
    if(!edits.length){assert.equal(margin,0);continue}
    const bytes=readFileSync(join(dir,theme+'-original-flight.json'));
    assert.equal(sha(bytes),row.input);
    const logs=[JSON.parse(bytes)];
    for(const {file,sha256} of row.calibration){
      assert([theme+'-left-simulated-flight.json',theme+'-right-simulated-flight.json'].includes(file));
      const sample=readFileSync(join(files,file));
      assert.equal(sha(sample),sha256);
      logs.push(JSON.parse(sample));
    }
    const key=[theme,logs.length,runout,margin].join('/');
    if(!results.has(key))results.set(key,repairTidalFlights(logs,ChunkedWorldAdapter,{margin,runout}));
    const result=results.get(key);
    assert.equal(result.status,'REPAIRED');
    assert.equal(result.checked,row.observed);
    assert.equal(result.forecast.checked,row.projected);
    assert.equal(result.objective,row.costM2);
    assert.deepEqual(result.repair,{format:'v2w-tidal-repair/2',theme,seed,opening:0,edits});
  }
}
assert(results.size>0);
const plans=[...results].map(([key,r])=>({key,sha256:sha(JSON.stringify(r.repair))}));
console.log(JSON.stringify({commit,compiler:'V2Wpro/0.15.0',engine:'jielliuq/0.10.0',plans},null,2));
