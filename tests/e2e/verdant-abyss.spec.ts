import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import canyon from '../../src/world/hybrid/verdant-pin.json' with {type: 'json'};
import city from '../../src/world/hybrid/pin.json' with {type: 'json'};
import manifest from '../../public/worlds/verdant-abyss/manifest.json' with {type: 'json'};
import inputs from '../fixtures/verdant-schedules.json' with {type: 'json'};

const motion = manifest.assets.find(asset => asset.role === 'motion')!;
const routes: {id: string; points: number[][]}[] =
  JSON.parse(readFileSync('public/worlds/verdant-abyss/' + motion.uri, 'utf8')).routes;
const ready = (page: Page, hash: string) => page.waitForFunction(id =>
  window.__SKIMMER_SCRAPER__?.snapshot().localWorld?.manifest.id === id, hash, {timeout: 60_000});
const snapshot = (page: Page) => page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot());

async function offline(page: Page, count: number) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, route => {
    errors.push(route.request().url());
    return route.abort();
  });
  await page.addInitScript(n => {
    localStorage.setItem('skimmer-scraper.rules.v3', JSON.stringify({mode: 'free'}));
    localStorage.setItem('skimmer-scraper.companions.v3', JSON.stringify({count: n, formation: 'wedge'}));
  }, count);
  return errors;
}

for (const [route, visual, count] of [['riftline','mesh',0], ['waterfall-veil','hybrid',3]] as const) {
  test('flies ' + route + ' from spawn to free flight on stock input in ' + visual, async ({page}, info) => {
    test.setTimeout(180_000);
    const errors = await offline(page, count);
    await page.setViewportSize({width: 960, height: 540});
    await page.goto('/?district=verdant-abyss&debug=1&visual=' + visual);
    await ready(page, canyon.manifestSha256);
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().mode === 'running');
    await page.evaluate(() => window.__SKIMMER_SCRAPER__!.pause());
    const sky = visual === 'hybrid' ? 'visible' : 'off';
    await page.waitForFunction(state => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline?.state === state, sky);
    const report = await page.evaluate(async commands => {
      const game = window.__SKIMMER_SCRAPER__!;
      const gl = document.querySelector('canvas')!.getContext('webgl2')!;
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      const sample = (s: ReturnType<typeof game.snapshot>) => ({
        tick: Math.round(s.runTime * 120), p: s.position, phase: s.glide.phase,
        id: s.glide.logicalSurfaceId ?? s.glide.surfaceId, distance: s.surfaceDistance,
        shield: s.shieldImpacts, buffering: s.buffering, wings: s.companions.length,
        covered: s.companions.every(w => w.deployed && !w.uncovered),
      });
      // Reset from the package's own spawn. No pose, camera or velocity overrides.
      await game.start();
      const origin = game.snapshot(), trace = [sample(origin)];
      for (const {ticks,input} of commands) {
        const step = await game.advance(ticks / 120, {input});
        trace.push(sample(step));
        if (step.mode !== 'running') throw Error('Flight interrupted at ' + step.runTime);
      }
      const final = game.snapshot();
      game.pause();
      return {renderer, browser: navigator.userAgent, engine: final.motion.engine, seed: final.seed,
        hash: origin.localWorld!.manifest.id, geometry: final.world, sky: final.render.skyline,
        wings: final.companions.map(w => ({decisions: w.decisions, impacts: w.impacts})), trace};
    }, inputs[route]);
    const {trace} = report;
    await writeFile(info.outputPath(route + '.json'), JSON.stringify(report));
    expect(report).toMatchObject({engine: 'jielliuq/0.6.0-alpha.1', seed: 630317, hash: canyon.manifestSha256,
      sky: {state: sky, count: visual === 'hybrid' ? manifest.assets.find(a => a.role === 'splat')!.byteLength / 32 : 0}});
    expect(trace[0]).toMatchObject({tick: 0, phase: 'FLIGHT', p: {x: 0, y: 152, z: 480}});
    expect(trace.at(-1)).toMatchObject({phase: 'FLIGHT', tick: inputs[route].reduce((n,c) => n + c.ticks, 0)});
    expect(trace.every(s => s.shield === 0 && !s.buffering && s.wings === count && s.covered)).toBe(true);
    expect(report.wings.every(w => w.decisions > 0)).toBe(true);
    const support = trace.filter(s => s.phase === 'GLIDING');
    expect(support.length).toBeGreaterThan(100);
    expect(support.every(s => s.id === 'rift-shelf')).toBe(true);
    const points = routes.find(r => r.id === route)!.points;
    let segment = 1, error = 0;
    for (const [x,y,z] of points) {
      while (segment < trace.length && trace[segment].p.z > z) segment++;
      expect(segment).toBeLessThan(trace.length);
      const a = trace[segment-1].p, b = trace[segment].p, t = (z-a.z)/(b.z-a.z);
      error = Math.max(error, Math.hypot(x-a.x-t*(b.x-a.x), y-a.y-t*(b.y-a.y)));
    }
    expect(error).toBeLessThanOrEqual(6);
    expect(errors).toEqual([]);
    await page.screenshot({path: info.outputPath(route + '-egress.png')});
  });
}

test('switches, saves and restores both packaged worlds without sharing assets or visual modes', async ({page}, info) => {
  test.setTimeout(180_000);
  const errors = await offline(page, 2);
  await page.goto('/?district=vertical-core');
  await ready(page, city.manifestSha256);
  const buffer = () => page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas')!;
    const gl = canvas.getContext('webgl2')!;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    return { width:canvas.width, height:canvas.height, cssWidth:canvas.clientWidth, cssHeight:canvas.clientHeight,
      software:/swiftshader|llvmpipe|software rasterizer|microsoft basic render driver/i.test(renderer) };
  });
  const original = await buffer();
  const library = page.locator('.title-worlds'), select = page.locator('#world-catalog-select');
  for (const [key, hash, hybrid] of [
    ['verdant-abyss', canyon.manifestSha256, false], ['vertical-core', city.manifestSha256, true],
  ] as const) {
    await library.click();
    await select.selectOption('district:' + key);
    await page.waitForFunction(() => (document.querySelector('#world-catalog-preview') as HTMLImageElement).naturalWidth > 0);
    await page.screenshot({path: info.outputPath(key + '-library.png')});
    await page.locator('#world-catalog-open').click();
    await ready(page, hash);
    const current = await buffer();
    if (current.software && key === 'verdant-abyss') {
      expect(current.cssWidth).toBe(original.cssWidth);
      expect(current.cssHeight).toBe(original.cssHeight);
      expect(current.width * current.height).toBeLessThanOrEqual(640 * 360);
      expect(current.width).toBeGreaterThan(0);
    } else expect(current).toEqual(original);
    expect((await snapshot(page)).worldReleases.at(-1)).toMatchObject({bvhAfter: 0, rootChildrenAfter: 0});
    await page.keyboard.press('g');
    await page.locator('#metropolis-skyline').setChecked(hybrid);
    await page.locator('#metropolis-save').click();
    await page.goto('/');
    await ready(page, hash);
    await page.waitForFunction(state => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline?.state === state,
      hybrid ? 'visible' : 'off');
    expect((await snapshot(page)).seed).toBe(hybrid ? 11 : 630317);
    if (!hybrid) {
      await page.locator('#start-button').click();
      await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().mode === 'running');
      await page.keyboard.press('Space');
      const state = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.advance(.75));
      expect(state.glide.phase).toBe('GLIDING');
      expect(state.companions).toHaveLength(2);
      expect(state.shieldImpacts).toBe(0);
      await page.evaluate(() => window.__SKIMMER_SCRAPER__!.title());
    }
  }
  expect(errors).toEqual([]);
});

test('cancels a superseded canyon import and retains Legacy collision with one wingmate', async ({page}) => {
  test.setTimeout(120_000);
  const errors = await offline(page, 1);
  await page.goto('/?district=vertical-core&visual=mesh');
  await ready(page, city.manifestSha256);
  const asset = manifest.assets.find(a => a.role === 'mesh')!;
  const pattern = '**/' + asset.uri;
  let unblock!: () => void;
  const held = new Promise<void>(resolve => {unblock = resolve;});
  await page.route(pattern, async route => {await held; await route.continue().catch(() => {});});
  try {
    await page.keyboard.press('g');
    const select = page.locator('#world-catalog-select');
    await select.selectOption('district:verdant-abyss');
    const pending = page.waitForRequest(pattern);
    await page.locator('#world-catalog-open').click();
    const request = await pending;
    const canceled = page.waitForEvent('requestfailed', req => req === request);
    await select.selectOption('district:vertical-core');
    await canceled;
    expect((await snapshot(page)).localWorld?.manifest.id).toBe(city.manifestSha256);
  } finally { unblock(); await page.unroute(pattern); }
  await page.goto('/?district=verdant-abyss&motion=legacy&visual=mesh&autostart=1');
  await ready(page, canyon.manifestSha256);
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().mode === 'running');
  const state = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.advance(.5));
  expect(state.motion.engine).toBe('legacy');
  expect(state.companions).toHaveLength(1);
  expect(state.world.collisionTriangles).toBeGreaterThan(0);
  expect(state.shieldImpacts).toBe(0);
  expect(errors).toEqual([]);
});
