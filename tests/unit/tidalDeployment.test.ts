import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {checkEditor,checkGame} from '../../scripts/tidalDeployment';

const commit='a'.repeat(40),other='b'.repeat(40);
const bytes=(value:unknown)=>Buffer.from(JSON.stringify(value));
const hash=(value:Buffer)=>createHash('sha256').update(value).digest('hex');

it('binds Pages build-info to the clean client checkout and static ZIP bytes',()=>{
  const metadata={version:'0.23.0',sourceCommit:commit,dirty:false,
    sourceUrl:'https://github.com/styayur/Skimmer-Scraper/tree/'+commit};
  const file=bytes(metadata);
  expect(checkGame(commit,file,file).commit).toBe(commit);
  expect(()=>checkGame(other,file,file)).toThrow();
  expect(()=>checkGame(commit,file,Buffer.concat([file,Buffer.from('\n')]))).toThrow();
  for(const change of [{version:'0.22.0'},{sourceUrl:metadata.sourceUrl+'-fork'},{dirty:true}]){
    const wrong=bytes({...metadata,...change});
    expect(()=>checkGame(commit,wrong,wrong)).toThrow();
  }
});

it('requires matching editor identity, source disclosure, entry and terrain worker',()=>{
  const app='c'.repeat(64),worker='d'.repeat(64),index='e'.repeat(64);
  const info=bytes({repository:'styayur/V2Wpro',commit,indexSha256:index,
    source:'https://github.com/styayur/V2Wpro/tree/'+commit});
  const files={'source-info.json':hash(info),'app.js':app,'index.html':index,'terrain-worker.js':worker};
  const manifest=bytes({version:'0.15.0',commit,files});
  expect(checkEditor(commit,manifest,info,app,worker)).toMatchObject({commit,entry:'app.js?v=0.15.0'});
  expect(()=>checkEditor(other,manifest,info,app,worker)).toThrow();
  expect(()=>checkEditor(commit,manifest,info,worker,app)).toThrow();
  for(const name of Object.keys(files)){
    const wrong=bytes({version:'0.15.0',commit,files:{...files,[name]:'f'.repeat(64)}});
    expect(()=>checkEditor(commit,wrong,info,app,worker)).toThrow();
  }
});
