// Only the production run uses these receipts. Keep the two published paths
// fixed and check each navigation, including fragment-triggered reloads.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import type {Page} from '@playwright/test';

const gameURL='https://styayur.github.io/Skimmer-Scraper/';
const editorURL='https://styayur.github.io/V2Wpro/';
const gameVersion='0.23.0',editorVersion='0.15.0';
const digest=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex');
function cleanHead(cwd:string) {
  const git=(...args:string[])=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
  git('diff','--quiet','HEAD','--');
  const commit=git('rev-parse','HEAD');
  assert.match(commit,/^[a-f0-9]{40}$/);
  return commit;
}
async function published(base:string,name:string) {
  const url=new URL(name,base);
  const response=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(90_000)});
  assert.equal(response.status,200,url.href);
  assert.equal(response.url,url.href);
  return Buffer.from(await response.arrayBuffer());
}

export function checkGame(commit:string,artifact:Buffer,online:Buffer) {
  assert.equal(digest(online),digest(artifact),'Pages build-info.json differs from the static ZIP');
  const build=JSON.parse(online.toString());
  assert.equal(build.version,gameVersion);
  assert.equal(build.sourceCommit,commit);
  assert.equal(build.dirty,false);
  assert.equal(build.sourceUrl,'https://github.com/styayur/Skimmer-Scraper/tree/'+commit);
  return {url:gameURL,version:gameVersion,commit,source:build.sourceUrl,buildInfoSha256:digest(online)};
}
export function checkEditor(commit:string,manifest:Buffer,info:Buffer,appSha256:string,workerSha256:string) {
  const site=JSON.parse(manifest.toString()),source=JSON.parse(info.toString());
  assert.equal(site.version,editorVersion);
  assert.equal(site.commit,commit);
  assert.equal(site.files['source-info.json'],digest(info));
  assert.equal(source.repository,'styayur/V2Wpro');
  assert.equal(source.source,'https://github.com/styayur/V2Wpro/tree/'+commit);
  assert.equal(source.commit,commit);
  assert.match(source.indexSha256,/^[a-f0-9]{64}$/);
  assert.equal(site.files['index.html'],source.indexSha256);
  assert.equal(site.files['app.js'],appSha256);
  assert.equal(site.files['terrain-worker.js'],workerSha256);
  return {url:editorURL,version:editorVersion,commit,source:source.source,
    manifestSha256:digest(manifest),sourceInfoSha256:digest(info),indexSha256:source.indexSha256,
    entry:'app.js?v='+editorVersion,entrySha256:appSha256,workerSha256};
}

export async function productionSites(checkout:string,sitePath:string,appSha256:string) {
  const gameCommit=cleanHead('.'),editorCommit=cleanHead(checkout);
  assert.equal(JSON.parse(await readFile(join(checkout,'package.json'),'utf8')).version,editorVersion);
  const index=await readFile('dist/index.html');
  const entry=index.toString().match(/<script type="module"[^>]* src="\.\/(assets\/index-[\w-]+\.js)"/)?.[1];
  assert(entry,'Missing release entry module');
  const bundle=await readFile(join('dist',entry));
  const workerSha256=digest(await readFile(join(sitePath,'terrain-worker.js')));
  const game={...checkGame(gameCommit,await readFile('dist/build-info.json'),await published(gameURL,'build-info.json')),
    indexSha256:digest(index),entry,entrySha256:digest(bundle),visits:0};
  const site={...checkEditor(editorCommit,await published(editorURL,'build-manifest.json'),
    await published(editorURL,'source-info.json'),appSha256,workerSha256),visits:0};
  assert.equal(digest(await published(editorURL,'app.js')),appSha256);
  assert.equal(digest(await published(editorURL,'terrain-worker.js')),workerSha256);

  async function navigate(page:Page,url:string,action:()=>Promise<unknown>) {
    const target=new URL(url);
    target.hash='';
    const expected=target.href===site.url?site:game;
    assert.equal(target.origin+target.pathname,expected.url);
    const script=new URL(expected.entry,expected.url).href;
    // Match the actual loaded response, including V2Wpro's version query.
    const [documentResponse,moduleResponse]=await Promise.all([
      page.waitForResponse(r=>r.request().isNavigationRequest()&&r.url()===target.href),
      page.waitForResponse(r=>r.request().resourceType()==='script'&&r.url()===script),
      action(),
    ]);
    assert.equal(page.url(),url);
    for(const response of [documentResponse,moduleResponse]){
      assert.equal(response.status(),200,response.url());
      assert.equal(response.request().redirectedFrom(),null);
      assert.equal(response.fromServiceWorker(),false);
    }
    assert.equal(digest(await documentResponse.body()),expected.indexSha256,target.href);
    assert.equal(digest(await moduleResponse.body()),expected.entrySha256,script);
    if(expected===game){
      const meta=await page.locator('meta[name="skimmer-flight-build"]').getAttribute('content');
      assert(meta);
      assert.deepEqual(JSON.parse(meta),{version:game.version,sourceCommit:game.commit,dirty:false,
        binary:{url:entry,sha256:game.entrySha256,bytes:bundle.length}});
    }
    expected.visits++;
  }
  return {game,site,navigate};
}
