// Run the fixed Chromium series without losing rejected trials.
import { spawnSync } from 'node:child_process';
import { mkdir,writeFile,stat } from 'node:fs/promises';
import { join,resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const [root,out]=process.argv.slice(2);
assert(root && out,'Usage: node scripts/lab-suite.mjs ORDERED_EXPAND NEW_OUTPUT');
const silk=n=>'silk-expanse-grammar-'+n;
const island=n=>'celestial-archipelago-ridge-'+n;
const cave=n=>'luminous-subterra-lsystem-'+n;
const search=n=>'silk-expanse-search-'+n;
const runs=[
  ['instant',{LAB_CAPTURE_TICK:'0'},silk(72271)],
  ['web-final',{},silk(1000),silk(16838),silk(72271),cave(16838),island(16838)],
  ['web-5',{},island(642439),cave(32676),search(721629),'silk-expanse-adaptive-206894'],
  ['web-timing',{LAB_BRANCH_TICK:'240'},search(721629)],
  ['web-check',{LAB_CROSSING:'1'},island(80190),'silk-expanse-lsystem-32676',island(642439)],
  ['return-final',{LAB_DETOUR:'1'},island(16838)],
  ['web-ranked',{LAB_CROSSING:'1'},silk(278165),'silk-expanse-ridge-507816',search(650358),island(507816),island(72271)],
];
const dir=id=>resolve(root,id,'package');
for(const [,,...ids] of runs) for(const id of ids) await stat(join(dir(id),'manifest.json'));
await mkdir(out);
const logs=[],statuses=[];
const tool=name=>fileURLToPath(new URL('./lab-'+name+'.mjs',import.meta.url));
for(const [name,options,...ids] of runs) {
  const env={...process.env,LAB_CAPTURE_TICK:'60',LAB_CROSSING:'0',LAB_DETOUR:'0'};
  delete env.LAB_BRANCH_TICK;
  const folder=join(out,name);
  const result=spawnSync(process.execPath,[tool('flight'),folder,...ids.map(dir)],{
    env:{...env,...options},stdio:'inherit'});
  statuses.push({name,options,ids,status:result.status});
  logs.push(join(folder,'flight.json'));
}
await writeFile(join(out,'statuses.json'),JSON.stringify(statuses,null,2)+'\n');
const compact=spawnSync(process.execPath,[tool('results'),join(out,'summary.json'),...logs],{stdio:'inherit'});
if(compact.status!==0 || statuses.some(s=>s.status!==0)) process.exitCode=1;
