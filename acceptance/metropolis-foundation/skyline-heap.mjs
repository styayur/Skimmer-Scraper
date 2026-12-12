// After measured flight: node skyline-heap.mjs --cdp http://127.0.0.1:9222 --url http://127.0.0.1:4173 --out sample.json
// Inside an existing Playwright session: const result = await sampleSkylineHeap(page);
// For cheap repeated samples, add observeRawPrototype as a page init script before navigation.
import assert from 'node:assert/strict';
import {appendFileSync} from 'node:fs';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const checkout = process.env.SKIMMER_HEAP_REPO ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const {observeRawPrototype, sampleMaterials} = await import(pathToFileURL(path.resolve(checkout,'scripts/qualification/skyline-materials.mjs')));
export {observeRawPrototype};

function witnessId({snapshot:{meta}, nodes, edges, strings}) {
  const node = Object.fromEntries(meta.node_fields.map((name,i) => [name,i]));
  const edge = Object.fromEntries(meta.edge_fields.map((name,i) => [name,i]));
  const nodeKind = meta.node_types[node.type], edgeKind = meta.edge_types[edge.type];
  const ns = meta.node_fields.length, es = meta.edge_fields.length;
  let edgeOffset = 0;
  for (let index=0; index<nodes.length; index+=ns) {
    const end = edgeOffset + nodes[index + node.edge_count] * es;
    if (nodeKind[nodes[index + node.type]] === 'object') {
      let flag = false, type = false, shader = false, uniforms = false;
      for (let e=edgeOffset; e<end; e+=es) {
        if (edgeKind[edges[e + edge.type]] !== 'property') continue;
        const key = strings[edges[e + edge.name_or_index]];
        if (key === 'isRawShaderMaterial') flag = true;
        else if (key === 'vertexShader') shader = true;
        else if (key === 'uniforms') uniforms = true;
        else if (key === 'type') {
          const target = edges[e + edge.to_node];
          type = nodeKind[nodes[target + node.type]] === 'string' && strings[nodes[target + node.name]] === 'RawShaderMaterial';
        }
      }
      if (flag && type && shader && uniforms) return String(nodes[index + node.id]);
    }
    edgeOffset = end;
  }
  throw Error('No actual RawShaderMaterial witness in snapshot. Acquire a prototype while the district skyline is active.');
}

// A late attachment cannot subscribe retrospectively to Three's renderer observation.
// Stream the snapshot to a private temp directory, recover one live instance and release it.
// Only the actual class prototype is kept in the JS realm for subsequent cheap queries.
export async function recoverPrototype(cdp, objectGroup) {
  const temp = await mkdtemp(path.join(os.tmpdir(),'skimmer-heap-'));
  const file = path.join(temp,'snapshot.json');
  const writeChunk = ({chunk}) => appendFileSync(file,chunk);
  try {
    await cdp.send('HeapProfiler.enable');
    cdp.on('HeapProfiler.addHeapSnapshotChunk',writeChunk);
    try { await cdp.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false}); }
    finally { cdp.off('HeapProfiler.addHeapSnapshotChunk',writeChunk); }
    const id = witnessId(JSON.parse(await readFile(file,'utf8')));
    const {result:witness} = await cdp.send('HeapProfiler.getObjectByHeapObjectId',{objectId:id,objectGroup});
    assert(witness.objectId,'RawShaderMaterial witness expired');
    try {
      const {result,exceptionDetails} = await cdp.send('Runtime.callFunctionOn',{
        objectId:witness.objectId, objectGroup,
        functionDeclaration:`function() {
          if (this.isRawShaderMaterial !== true || this.type !== 'RawShaderMaterial') throw Error('Witness type changed');
          return globalThis[Symbol.for('skimmer.qa.rawShaderPrototype')] = Object.getPrototypeOf(this);
        }`,
      });
      assert(!exceptionDetails && result.objectId,'Could not recover a live RawShaderMaterial prototype');
      return result;
    } finally { await cdp.send('Runtime.releaseObject',{objectId:witness.objectId}); }
  } finally { await rm(temp,{recursive:true,force:true}); }
}

export function sampleSkylineHeap(page) { return sampleMaterials(page,{recoverPrototype}); }

async function main() {
  const {values} = parseArgs({options:{cdp:{type:'string'},url:{type:'string'},out:{type:'string'}}});
  assert(values.cdp && values.url && values.out,'Supply --cdp, --url (exact page origin) and --out');
  const endpoint = new URL(values.cdp);
  assert(['127.0.0.1','[::1]','localhost'].includes(endpoint.hostname),'Use the local device CDP endpoint');
  const playwrightCheckout = process.env.SKIMMER_PLAYWRIGHT_REPO ?? 'D:/data/codex/worktrees/metropolis/Skimmer-Scraper';
  const require = createRequire(path.resolve(playwrightCheckout,'package.json'));
  const {chromium} = require('@playwright/test');
  const browser = await chromium.connectOverCDP(values.cdp);
  try {
    const pages = browser.contexts().flatMap(c => c.pages()).filter(p => {
      try { return new URL(p.url()).origin === new URL(values.url).origin; } catch { return false; }
    });
    assert.equal(pages.length,1,'Expected exactly one attached page with this origin');
    const page = pages[0];
    const game = await page.evaluate(() => {
      const s = window.__SKIMMER_SCRAPER__.snapshot();
      return {manifest:s.localWorld?.manifest.id ?? null, skyline:s.render.skyline, documentId:performance.timeOrigin};
    });
    const result = {...await sampleSkylineHeap(page), game, browser:browser.version(),
      scope:'Main realm of this document. Two explicit garbage collections; snapshot discovery only on cold late attachment. JavaScript object counts do not measure GPU/native bytes or identify the retaining path.'};
    await writeFile(values.out,JSON.stringify(result,null,2)+'\n');
  } finally { await browser.close(); } // Playwright disconnects an externally connected CDP session.
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
