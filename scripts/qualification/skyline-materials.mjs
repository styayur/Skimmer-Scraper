// node scripts/qualification/skyline-materials.mjs --url http://localhost:4173 --output materials.json
// REQUIRE_PLATEAU=false records a diagnostic baseline. The default requires a plateau.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {observeSplatDraws} from '../desktop-district-check.mjs';

// Installed only by the evidence client. Observe the bundled class at an actual render.
// The only retained reference is its prototype. Restore the renderer method immediately.
export function observeRawPrototype() {
  const key = Symbol.for('skimmer.qa.rawShaderPrototype');
  const events = globalThis.__THREE_DEVTOOLS__ ??= new EventTarget();
  function observe({detail: renderer}) {
    if (!renderer?.isWebGLRenderer || renderer.domElement?.id !== 'game-canvas') return;
    events.removeEventListener('observe', observe);
    const original = renderer.renderBufferDirect;
    renderer.renderBufferDirect = function (...args) {
      const material = args[3];
      if (material?.isRawShaderMaterial && material.type === 'RawShaderMaterial' &&
          material.fragmentShader?.includes('void produceSplat(int _index)')) {
        globalThis[key] = Object.getPrototypeOf(material);
        this.renderBufferDirect = original;
      }
      return original.apply(this, args);
    };
  }
  events.addEventListener('observe', observe);
}

// Executed by CDP on a transient array. Return only primitive identities and counts.
function listMaterials() {
  const raw = this.filter(material => material.isRawShaderMaterial === true && material.type === 'RawShaderMaterial');
  const accumulator = raw.filter(material => {
    const shader = material.fragmentShader;
    return material.glslVersion === '300 es' &&
      shader.includes('void produceSplat(int _index)') && shader.includes('out vec4 target3;') &&
      ['targetLayer','targetBase','targetCount'].every(key => Object.hasOwn(material.uniforms, key));
  });
  return {rawCount:raw.length, accumulatorCount:accumulator.length,
    accumulatorMaterialIds:accumulator.map(material => material.id).sort((a,b) => a-b)};
}

export async function sampleMaterials(page, {recoverPrototype} = {}) {
  const cdp = await page.context().newCDPSession(page);
  const objectGroup = 'material-sample-' + randomUUID();
  try {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await cdp.send('HeapProfiler.collectGarbage');
    await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)));
    await cdp.send('HeapProfiler.collectGarbage');
    let {result:proto} = await cdp.send('Runtime.evaluate', {
      expression:"globalThis[Symbol.for('skimmer.qa.rawShaderPrototype')]", objectGroup,
    });
    let source = 'observed-bundled-prototype';
    if (!proto.objectId && recoverPrototype) {
      proto = await recoverPrototype(cdp, objectGroup);
      source = 'heap-snapshot-bundled-prototype';
    }
    assert(proto?.objectId, 'No actual bundled RawShaderMaterial prototype observed');
    const {objects} = await cdp.send('Runtime.queryObjects',{prototypeObjectId:proto.objectId, objectGroup});
    const counted = await cdp.send('Runtime.callFunctionOn', {
      objectId:objects.objectId, functionDeclaration:listMaterials.toString(), returnByValue:true, objectGroup,
    });
    assert(!counted.exceptionDetails, counted.exceptionDetails?.exception?.description ?? 'material classification failed');
    return {sampledUtc:new Date().toISOString(), source, ...counted.result.value};
  } finally {
    try { await cdp.send('Runtime.releaseObjectGroup',{objectGroup}); }
    finally { await cdp.detach(); }
  }
}

async function exercise(page, options, report) {
  await page.addInitScript(observeRawPrototype);
  await page.addInitScript(observeSplatDraws);
  const url = new URL(options.url);
  url.searchParams.set('district','vertical-core');
  url.searchParams.set('visual','mesh');
  url.searchParams.set('autostart','1');
  await page.goto(url.href);
  const wait = (fn, arg) => page.waitForFunction(fn,arg,{timeout:90000});
  await wait(() => window.__SKIMMER_SCRAPER__?.snapshot().mode === 'running');
  const documentId = await page.evaluate(() => performance.timeOrigin);
  const manifest = await page.evaluate(() => window.__SKIMMER_SCRAPER__.snapshot().localWorld.manifest.id);
  report.build = await page.evaluate(async () => {
    const r = await fetch('build-info.json');
    return r.ok ? r.json() : null;
  });
  report.manifest = manifest;
  const faceSkyline = () => page.evaluate(async () => {
    const game = window.__SKIMMER_SCRAPER__;
    game.pause();
    await game.setPose({x:220,y:150,z:290},{yaw:.655,pitch:-.097});
  });
  await faceSkyline();
  await page.keyboard.press('g');
  const toggle = page.locator('#metropolis-skyline');
  const waitState = state => wait(s => window.__SKIMMER_SCRAPER__.snapshot().render.skyline?.state === s, state);
  async function setSkyline(enabled) {
    const calls = await page.evaluate(() => window.__districtDraws.calls);
    await toggle.setChecked(enabled);
    await waitState(enabled ? 'visible' : 'off');
    if (enabled) await wait(n => window.__districtDraws.samplesPassed && window.__districtDraws.calls > n, calls);
  }
  async function sample(phase, cycle) {
    const snapshot = await page.evaluate(() => {
      const s = window.__SKIMMER_SCRAPER__.snapshot();
      return {documentId:performance.timeOrigin, world:s.localWorld?.manifest.id ?? null,
        skyline:s.render.skyline?.state, draws:{...window.__districtDraws}};
    });
    assert.equal(snapshot.documentId, documentId);
    if (phase !== 'destroyed') assert.equal(snapshot.world, manifest);
    const row = {phase,cycle,...snapshot,...await sampleMaterials(page)};
    report.samples.push(row);
    if (row.skyline === 'visible') assert(row.accumulatorCount > 0, 'Rendered skyline lacked an identifiable compute material');
    return row;
  }
  for (let cycle=1; cycle<=options.cycles; cycle++) {
    await setSkyline(true);
    await sample('on',cycle);
    await setSkyline(false);
    await sample('off',cycle);
  }
  // Destroy the active skyline as part of a real world swap, in the same JS realm.
  await setSkyline(true);
  await sample('before-destroy',options.cycles + 1);
  await page.locator('#local-world-builtin').click();
  await wait(() => window.__SKIMMER_SCRAPER__.snapshot().localWorld === null);
  await sample('destroyed',options.cycles + 1);
  await page.locator('#world-open').click();
  const previousDraws = await page.evaluate(() => window.__districtDraws.calls);
  await page.locator('#world-catalog-select').selectOption('district:vertical-core');
  await page.locator('#world-catalog-open').click();
  await wait(id => window.__SKIMMER_SCRAPER__.snapshot().localWorld?.manifest.id === id, manifest);
  await page.locator('#start-button').click();
  await wait(() => window.__SKIMMER_SCRAPER__.snapshot().mode === 'running');
  await faceSkyline();
  await page.keyboard.press('g');
  await waitState('visible');
  await wait(n => window.__districtDraws.calls > n, previousDraws);
  await sample('reentered',options.cycles + 2);
  await setSkyline(false);
  const reenteredOff = await sample('reentered-off',options.cycles + 2);
  const off = report.samples.filter(row => row.phase === 'off');
  const warm = off[0];
  const cooled = [...off.slice(1), reenteredOff, report.samples.find(row => row.phase === 'destroyed')];
  report.retirement = {
    warmCount:warm.accumulatorCount,
    offCounts:off.map(row => row.accumulatorCount),
    lastOffGrowth:reenteredOff.accumulatorCount - warm.accumulatorCount,
    retainedFromFirstOn:report.samples[0].accumulatorMaterialIds.filter(id => reenteredOff.accumulatorMaterialIds.includes(id)),
    plateau:cooled.every(row => row.accumulatorCount <= warm.accumulatorCount),
  };
  if (options.requirePlateau) assert(report.retirement.plateau,'Spark compute materials exceeded first retired-cycle count');
}

async function main() {
  const {values} = parseArgs({options:{
    url:{type:'string'}, output:{type:'string'}, cycles:{type:'string',default:'5'}, chrome:{type:'string'},
  }});
  assert(values.url && values.output, 'Supply --url and --output');
  const options = {...values, cycles:Number(values.cycles), requirePlateau:process.env.REQUIRE_PLATEAU !== 'false'};
  assert(Number.isInteger(options.cycles) && options.cycles >= 3 && options.cycles <= 50);
  const {chromium} = await import('@playwright/test');
  const browser = await chromium.launch({executablePath:values.chrome, args:['--enable-unsafe-swiftshader']});
  const report = {options, browser:browser.version(), samples:[], errors:[],
    scope:'Live main-realm JavaScript objects of the bundled prototype at two explicit GCs. Counts omit native/GPU allocations; object retention alone does not identify a retaining owner.'};
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}});
    page.on('pageerror', error => report.errors.push(error.message));
    await exercise(page, options, report);
    assert.deepEqual(report.errors,[]);
    report.status = 'completed';
  } catch (error) {
    report.status = 'failed';
    report.failure = String(error.stack ?? error);
    throw error;
  } finally {
    await browser.close();
    await mkdir(path.dirname(values.output),{recursive:true});
    await writeFile(values.output,JSON.stringify(report,null,2)+'\n');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
