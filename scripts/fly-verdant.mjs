// Live-clock smoke flight using the same gamepad and frame loop as the shipped game.
// Usage after npm run build: node scripts/fly-verdant.mjs NEW_OUTPUT_DIR [riftline|waterfall-veil]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const [, , destination, route = 'riftline'] = process.argv;
assert(destination && ['riftline','waterfall-veil'].includes(route));
await mkdir(destination);
const pkg = 'dist/worlds/verdant-abyss/';
const manifest = await readFile(pkg + 'manifest.json');
const hash = createHash('sha256').update(manifest).digest('hex');
const asset = JSON.parse(manifest).assets.find(a => a.role === 'motion');
const points = JSON.parse(await readFile(pkg + asset.uri)).routes.find(r => r.id === route).points;
const build = JSON.parse(await readFile('dist/build-info.json'));
const errors = [];
const report = { build, route, hash, errors, viewport: {width: 1280, height: 720},
  method: 'Playwright headless Chromium, virtual standard gamepad, stock controls, live game clock, all requestAnimationFrame intervals including long frames. Short smoke flight only.' };
const server = await preview({preview: {host: '127.0.0.1', port: Number(process.env.SKIMMER_TEST_PORT || 4519), strictPort: true}});
let browser;
try {
  browser = await chromium.launch({args: process.platform === 'win32' ? ['--use-angle=d3d11'] : []});
  report.browser = browser.version();
  const page = await browser.newPage({viewport:report.viewport, locale:'zh-CN'});
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, request => {
    errors.push(request.request().url());
    return request.abort();
  });
  await page.addInitScript(() => {
    const pad = {id:'Flight test',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:17}, () => ({value:0,pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{value:() => [pad]});
  });
  await page.goto(server.resolvedUrls.local[0] + '?district=verdant-abyss&visual=hybrid');
  await page.waitForFunction(id => {
    const s = window.__SKIMMER_SCRAPER__?.snapshot();
    return s?.localWorld?.manifest.id === id && s.render.skyline?.state === 'visible';
  }, hash, {timeout:60_000});
  await page.screenshot({path:join(destination,'title.png')});
  await page.locator('#start-button').click();
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__.snapshot().mode === 'running');
  Object.assign(report, await page.evaluate(async gates => {
    const game = window.__SKIMMER_SCRAPER__, pad = navigator.getGamepads()[0];
    const gl = document.getElementById('game-canvas').getContext('webgl2');
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const frames = [], phases = [], intervals = [];
    let previous, released = false, gate = 0, error = 0;
    const start = performance.now();
    while (performance.now() - start < 60_000) {
      const time = await new Promise(requestAnimationFrame);
      if (previous !== undefined) intervals.push(time - previous);
      previous = time;
      const s = game.snapshot(), p = s.position, v = s.velocity;
      const prev = frames.at(-1)?.position;
      if (s.glide.phase !== phases.at(-1)) phases.push(s.glide.phase);
      frames.push({time, elapsed:s.runTime, position:p, phase:s.glide.phase, distance:s.surfaceDistance,
        shieldImpacts:s.shieldImpacts, buffering:s.buffering, hidden:document.hidden});
      const last = gates.at(-1)[2];
      if (p.z < last-85 || s.shieldImpacts || s.mode !== 'running') break;
      while (gate < gates.length && p.z <= gates[gate][2]) {
        const [x,y,z] = gates[gate++];
        const a = prev ?? s.localWorld.spawn;
        const fraction = a.z === p.z ? 0 : (z-a.z)/(p.z-a.z);
        error = Math.max(error,Math.hypot(a.x+(p.x-a.x)*fraction-x,a.y+(p.y-a.y)*fraction-y));
      }
      // Track the next station with yaw, accounting for the stock gamepad response curve.
      const target = gates.find(g => g[2] <= p.z-25) ?? gates.at(-1);
      const dx = target[0]-p.x, dz = target[2]-p.z;
      const yaw = 2*(v.z*dx-v.x*dz)/(dx*dx+dz*dz)/1.25;
      const release = p.z < last+18 && !released;
      released ||= release;
      pad.buttons[4].pressed = frames.length === 1 || release;
      pad.axes[2] = released ? 0 : -Math.sign(yaw)*(.14+.86*Math.min(1,Math.abs(yaw))**(1/1.4));
    }
    const s = game.snapshot();
    game.pause();
    const sorted = [...intervals].sort((a,b) => a-b);
    const at = quantile => sorted[Math.ceil(quantile*sorted.length)-1];
    return {renderer,frames,phases,gateCount:gate,maxGateErrorM:error,engine:s.motion.engine,
      skyline:s.render.skyline,wingmates:s.companions.map(w => ({decisions:w.decisions,impacts:w.impacts})),
      elapsed:s.runTime, finalPhase:s.glide.phase, frameIntervalsMs:{count:intervals.length,
        p50:at(.5),p95:at(.95),p99:at(.99),max:at(1),over50:intervals.filter(t => t>50).length,
        over100:intervals.filter(t => t>100).length}};
  }, points));
  await page.screenshot({path:join(destination,'egress.png')});
  assert.deepEqual(errors, []);
  assert.equal(report.engine, 'jielliuq/0.6.0-alpha.1');
  assert.equal(report.gateCount, points.length);
  assert(report.maxGateErrorM <= 6);
  assert(report.phases.includes('GLIDING'));
  assert.equal(report.finalPhase,'FLIGHT');
  assert(report.frames.every(f => !f.shieldImpacts && !f.hidden && !f.buffering));
  assert(report.frames.at(-1).position.z < points.at(-1)[2]-85);
  assert.equal(report.wingmates.length, 3);
  report.passed = true;
} catch (error) {
  report.passed = false;
  errors.push(error.message);
  throw error;
} finally {
  const {frames, ...summary} = report;
  console.log(summary);
  await writeFile(join(destination,'flight.json'),JSON.stringify(report)+'\n');
  await writeFile(join(destination,'summary.json'),JSON.stringify(summary,null,2)+'\n');
  await browser?.close();
  await server.close();
}
