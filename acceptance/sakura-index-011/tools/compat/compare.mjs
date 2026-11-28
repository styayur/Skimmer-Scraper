import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {spawn,execFileSync} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
const {chromium}=createRequire(path.resolve('candidate/package.json'))('@playwright/test');
const browser=await chromium.launch({headless:true});
let baseline;
try {
  for(const [name,port] of [['base',4183],['candidate',4184]]){
    const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--outDir','dist-contract','--port',String(port),'--strictPort'],{cwd:path.resolve(name),stdio:'inherit'});
    const page=await browser.newPage();
    page.on('pageerror',err=>console.error(name,'pageerror',err));
    try{
      const url='http://127.0.0.1:'+port+'/contract.html';
      for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break;}catch{}await wait(120);}
      await page.goto(url);await page.waitForFunction(()=>typeof window.runContracts==='function');
      const data=await page.evaluate(input=>window.runContracts(input),baseline??null);
      const source=execFileSync('git',['-C',name,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
      writeFileSync('out/'+name+'.json',JSON.stringify({source,browser:browser.version(),data},null,2));
      const projection=records=>records.map(({world,save,cases})=>({world,save,identities:cases.map(c=>c.identity)}));
      if(name==='base') {
        baseline=data;
        assert(data.every(world=>world.cases.every(c=>c.indexed.length===0)));
      }else {
        assert.deepEqual(projection(data),projection(baseline));
        assert(data.every(world=>world.cases.every(c=>c.indexed.length>0)));
        const transfers=data.flatMap(s=>s.cases.map(c=>c.transfer));
        const summary={worlds:data.map(s=>({world:s.world,fingerprint:s.save.fingerprint,pilotSha256:s.save.pilotSha256,
          journalSha256:s.save.journalSha256})),requests:transfers.length,
          renderIndexBuffers:transfers.reduce((n,a)=>n+a.renderIndices,0),bytes:transfers.reduce((n,a)=>n+a.renderIndexBytes,0),
          allBuffersDetached:transfers.reduce((n,a)=>n+a.detached,0),allComparisons:true};
        writeFileSync('out/verified.json',JSON.stringify(summary,null,2));console.log(summary);
      }
    }finally{await page.close();server.kill();}
  }
}finally{await browser.close();}
