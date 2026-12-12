// Exercise the extracted ZIP through a static HTTP server using the actual title menu and flight controls.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  repo: { type: 'string' },
  sha: { type: 'string', default: 'eee5c1aad687e174492a7d265807f48c5ee2ee2b' },
  output: { type: 'string' },
  url: { type: 'string', default: 'http://127.0.0.1:8765/' },
  chrome: { type: 'string', default: 'C:/Program Files/Google/Chrome/Application/chrome.exe' },
} });
assert(values.repo && values.output, 'Supply --repo and a new --output JSON path');
const url = new URL(values.url);
assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
const require = createRequire(path.resolve(values.repo, 'package.json'));
const { chromium } = require('@playwright/test');
const manifest = '5358638989276ef3665b444c9abd0c48c44d645fd4a09769e9c81365056c28ae';
const source = values.sha;
const browser = await chromium.launch({ executablePath: values.chrome, headless: false });
const report = { source, manifest, browser: browser.version(), cases: [] };

async function readState(page) {
  return page.evaluate(() => {
    const game = window.__SKIMMER_SCRAPER__;
    const state = game.snapshot();
    const deck = game.glideSurface({x:0,y:50,z:158},22);
    return {
      physical: { world: state.localWorld?.manifest.id, fingerprint: state.worldFingerprint,
        seed: state.seed, spawn: state.localWorld?.spawn, triangles: state.world.collisionTriangles,
        deck: deck?.contact?.logicalSurfaceId, point: deck?.point, engine: state.motion.engine },
      stored: localStorage.getItem('skimmer-scraper.metropolis.v1'),
      mode: state.mode, runTime: state.runTime, flight: state.glide.phase,
      impacts: state.shieldImpacts, skyline: state.render.skyline?.state,
      splats: state.render.skyline?.count, deployed: state.companions.filter(x => x.deployed).length,
    };
  });
}

async function exercise(count, visual) {
  const context = await browser.newContext({ viewport: { width:1920, height:1080 }, deviceScaleFactor:1,
    serviceWorkers:'block', locale:'en-US' });
  const page = await context.newPage();
  const item = {count, visual, errors:[], external:[]};
  report.cases.push(item);
  page.on('pageerror', error => item.errors.push(error.message));
  await context.route(/^https?:/, route => {
    const request = new URL(route.request().url());
    if (request.origin === url.origin) return route.continue();
    item.external.push(request.origin);
    return route.abort();
  });
  const waitForSky = async enabled => {
    await page.waitForFunction(expected => {
      const s = window.__SKIMMER_SCRAPER__?.snapshot();
      return s?.ready && s.localWorld && s.render.skyline?.state === expected;
    }, enabled ? 'visible' : 'off', { timeout:45000 });
  };
  const hybrid = visual === 'hybrid';
  try {
    await page.goto(new URL('?district=vertical-core&visual=' + visual, url).href);
    await waitForSky(hybrid);
    const build = await page.evaluate(async () => (await fetch('./build-info.json')).json());
    assert.equal(build.sourceCommit,source);
    assert.equal(build.dirty,false);
    await page.keyboard.press('f');
    await page.locator('#run-mode').selectOption('free');
    await page.locator('#companion-count').selectOption(String(count));
    await page.locator('#rules-close').click();
    await page.locator('#start-button').click();
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__.snapshot().runTime > .2);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__.snapshot().glide.phase === 'GLIDING', null, { timeout:5000 });
    item.capture = await readState(page);
    assert.equal(item.capture.flight,'GLIDING');
    assert.equal(item.capture.physical.fingerprint,227248598);
    assert.equal(item.capture.physical.triangles,9772);
    assert.equal(item.capture.physical.world,manifest);
    assert.equal(item.capture.physical.deck,'arrival-deck');
    assert.equal(item.capture.physical.engine,'jielliuq/0.6.0-dev.1');
    assert.equal(item.capture.deployed,count);
    assert.equal(item.capture.splats,hybrid ? 7030 : 0);
    await page.keyboard.press('g');
    await page.locator('#metropolis-save').click();
    await page.locator('#metropolis-skyline').setChecked(!hybrid);
    await waitForSky(!hybrid);
    item.switched = await readState(page);
    assert.deepEqual(item.switched.physical,item.capture.physical);
    assert.equal(item.switched.flight,'GLIDING');
    assert.equal(item.switched.stored,manifest);
    assert.equal(item.switched.splats,hybrid ? 0 : 7030);
    await page.locator('#world-close').click();
    item.afterClose = await page.evaluate(() => ({
      mode:window.__SKIMMER_SCRAPER__.snapshot().mode, focus:document.hasFocus(),
      active:document.activeElement.id, menu:!!document.querySelector('#pause-resume').getClientRects().length,
    }));
    assert.equal(item.afterClose.menu,false);
    assert.equal(item.afterClose.mode,'running');
    assert.notEqual(item.afterClose.active,'world-close');
    await page.keyboard.press('Space');
    await page.waitForFunction(t => {
      const s = window.__SKIMMER_SCRAPER__.snapshot();
      return s.mode === 'running' && s.runTime > t + .025;
    }, item.switched.runTime, {timeout:5000});
    item.resumed = await readState(page);
    assert.deepEqual(item.resumed.physical,item.capture.physical);
    assert.ok(['DETACHING','FLIGHT'].includes(item.resumed.flight));
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__.snapshot().glide.phase === 'FLIGHT', null, {timeout:5000});
    item.release = await readState(page);
    assert.deepEqual(item.release.physical,item.capture.physical);
    assert.equal(item.release.impacts,0);
    await page.goto(url.href);
    await waitForSky(true);
    item.restored = await readState(page);
    assert.equal(item.restored.stored,manifest);
    assert.deepEqual(item.restored.physical,item.capture.physical);
    assert.deepEqual(item.errors,[]);
    assert.deepEqual(item.external,[]);
    item.status='PASS';
  } catch (error) {
    item.status='FAILED';
    item.failure=error.message;
    item.last=await readState(page).catch(() => null);
    throw error;
  } finally {
    await context.close();
  }
}

try {
  for (const count of [0,1,2,3]) {
    for (const visual of ['mesh','hybrid']) {
      await exercise(count,visual);
      console.log(count,visual,'PASS');
    }
  }
} finally {
  await browser.close();
  await writeFile(values.output, JSON.stringify(report,null,2)+'\n', {flag:'wx'});
}
