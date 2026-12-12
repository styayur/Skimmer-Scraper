import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { measureFlight } from './measure-flight.mjs';

const { values: args } = parseArgs({options:{
  repo:{type:'string'}, stable:{type:'string'}, candidate:{type:'string'}, output:{type:'string'},
  series:{type:'string',default:'window'},
  chrome:{type:'string',default:'C:/Program Files/Google/Chrome/Application/chrome.exe'},
}});
const { chromium } = createRequire(path.resolve(args.repo,'package.json'))('@playwright/test');
assert(/^[a-z0-9-]+$/.test(args.series));
const browser = await chromium.launch({executablePath:args.chrome,headless:false,
  args:['--use-angle=d3d11','--disable-software-rasterizer','--no-first-run']});
const context = await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1,
  locale:'en-US',serviceWorkers:'block'});
const page = await context.newPage();
try {
  for (const [world,seconds,order] of [
    ['sakura',60,['stable','candidate','candidate','stable']],
    ['dragonspine',45,['stable','candidate']],['worldforge',45,['candidate','stable']],
  ]) {
    for (let index = 0; index < order.length; index++) {
      const tag = order[index];
      const dist = path.resolve(args[tag]);
      const {sourceCommit:sha} = JSON.parse(await readFile(path.join(dist,'build-info.json'),'utf8'));
      const query = 'seed=334458&gen=4' + (world === 'sakura' ? '' : '&theme='+world);
      const output = path.join(args.output,'final-'+args.series+'-'+world+'-'+(index+1)+'-'+tag);
      const report = await measureFlight({repo:args.repo,dist,sha,seconds,query,output},
        {browser,context,page});
      assert.equal(report.status,'MEASURED',report.error);
    }
  }
} finally { await browser.close(); }
