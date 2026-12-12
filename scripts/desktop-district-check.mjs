import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

// Match the sorted instanced draw in the pinned Spark 2.4.0 vertex shader.
// This observes the installed WebGL2 client after Three has submitted real draws.
export function observeSplatDraws() {
  const api = WebGL2RenderingContext.prototype;
  const shaders = new WeakSet(), programs = new WeakSet(), active = new WeakMap();
  const draws = window.__districtDraws = {calls:0, maxInstances:0, queries:0, samplesPassed:false};
  let waiting = false;
  const source = api.shaderSource, attach = api.attachShader, use = api.useProgram;
  api.shaderSource = function(shader, code) {
    if (code.includes('gl_InstanceID') && code.includes('texelFetch(ordering,') && code.includes('splatIndex'))
      shaders.add(shader);
    return source.call(this, shader, code);
  };
  api.attachShader = function(program, shader) {
    if (shaders.has(shader)) programs.add(program);
    return attach.call(this, program, shader);
  };
  api.useProgram = function(program) {
    active.set(this, program);
    return use.call(this, program);
  };
  for (const method of ['drawArraysInstanced','drawElementsInstanced']) {
    const draw = api[method];
    api[method] = function(...args) {
      const instances = args.at(-1);
      if (!programs.has(active.get(this)) || this.canvas.id !== 'game-canvas' || !(instances > 0))
        return draw.apply(this,args);
      draws.calls++;
      draws.maxInstances = Math.max(draws.maxInstances,instances);
      if (!waiting && !draws.samplesPassed && draws.queries < 32 && !this.isContextLost() &&
        !this.getQuery(this.ANY_SAMPLES_PASSED,this.CURRENT_QUERY) &&
        !this.getQuery(this.ANY_SAMPLES_PASSED_CONSERVATIVE,this.CURRENT_QUERY)) {
        const query = this.createQuery();
        if (query) {
          this.beginQuery(this.ANY_SAMPLES_PASSED,query);
          const value = draw.apply(this,args);
          this.endQuery(this.ANY_SAMPLES_PASSED);
          waiting = true;
          draws.queries++;
          const read = () => {
            if (this.isContextLost()) { waiting = false; return; }
            if (!this.getQueryParameter(query,this.QUERY_RESULT_AVAILABLE)) { requestAnimationFrame(read); return; }
            draws.samplesPassed = Boolean(this.getQueryParameter(query,this.QUERY_RESULT));
            this.deleteQuery(query);
            waiting = false;
          };
          requestAnimationFrame(read);
          return value;
        }
      }
      return draw.apply(this,args);
    };
  }
}

export async function checkDesktopDistrict(page, output, runtime) {
  await page.addInitScript(observeSplatDraws);
  await checkInstalledWorld(page, output, runtime, 'metropolis', 'vertical-core');
  await checkInstalledWorld(page, output, runtime, 'verdant-abyss', 'verdant-abyss');
}

async function checkInstalledWorld(page, output, runtime, folder, key) {
  const manifestBytes = await readFile('public/worlds/' + folder + '/manifest.json');
  const id = createHash('sha256').update(manifestBytes).digest('hex');
  const manifest = JSON.parse(manifestBytes);
  const splats = manifest.assets.find(a => a.role === 'splat').byteLength / 32;
  const modes = {}, errors = [], external = [];
  const onError = error => errors.push(error.message);
  page.on('pageerror', onError);
  const offline = async route => {
    const url = new URL(route.request().url());
    if (['http:','https:'].includes(url.protocol) && !['tauri.localhost','ipc.localhost'].includes(url.hostname)) {
      external.push(url.origin);
      await route.abort();
    } else await route.continue();
  };
  await page.route('**/*', offline);
  try {
    for (const mode of ['mesh','hybrid']) {
      const started = Date.now();
      console.log('Opening installed world', folder, mode, runtime.renderer);
      await page.goto(runtime.origin + '/?district=' + key + '&visual=' + mode);
      await page.waitForFunction(id => window.__SKIMMER_SCRAPER__?.snapshot().localWorld?.manifest.id === id, id, {timeout:60000});
      const title = await page.evaluate(() => {
        const canvas = document.getElementById('game-canvas');
        const button = document.getElementById('start-button');
        return {buffer:[canvas.width,canvas.height], viewport:[innerWidth,innerHeight],
          lost:canvas.getContext('webgl2').isContextLost(), hidden:document.hidden,
          phase:window.__SKIMMER_SCRAPER__.snapshot().mode, buttonWidth:button.getBoundingClientRect().width};
      });
      const loaded = Date.now();
      console.log('Title ready', folder, mode, loaded-started, title);
      assert(!title.lost && !title.hidden && title.phase === 'title' && title.buttonWidth > 0);
      await page.locator('#start-button').click();
      const clickMs = Date.now() - loaded;
      console.log('Start clicked', folder, mode, clickMs);
      await page.waitForFunction(() => window.__SKIMMER_SCRAPER__.snapshot().runTime > 0.5);
      if (mode === 'hybrid') await page.waitForFunction(() => window.__districtDraws.samplesPassed, null, {timeout:60000});
      const result = await page.evaluate(() => {
        const s = window.__SKIMMER_SCRAPER__.snapshot();
        return { manifestSha256:s.localWorld.manifest.id, spawn:s.localWorld.spawn,
          collisionTriangles:s.localWorld.manifest.collisionTriangles, engine:s.motion.engine,
          skyline:s.render.skyline, draws:{...window.__districtDraws}, seconds:s.runTime,
          companions:s.companions.filter(a => a.deployed).length, shieldImpacts:s.shieldImpacts };
      });
      modes[mode] = {...result, title, clickMs, loadMs:loaded-started};
      assert.equal(result.engine, 'jielliuq/0.6.0-alpha.1');
      assert.equal(result.companions, 3);
      assert.equal(result.shieldImpacts, 0);
      assert(result.collisionTriangles > 0);
      assert.deepEqual([result.spawn.x, result.spawn.y, result.spawn.z], manifest.spawn.position);
      assert.equal(result.skyline.state, mode === 'mesh' ? 'off' : 'visible');
      assert.equal(result.skyline.count, mode === 'mesh' ? 0 : splats);
      if (mode === 'mesh') assert.equal(result.draws.calls, 0);
      await page.screenshot({path:path.join(output,folder+'-'+mode+'-webview2.png')});
    }
    assert.deepEqual(modes.mesh.spawn, modes.hybrid.spawn);
    assert.equal(modes.mesh.collisionTriangles, modes.hybrid.collisionTriangles);
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    await writeFile(path.join(output,folder+'-webview2.json'), JSON.stringify({
      runtime, modes, external, errors, qualification:'installed WebView2 automated runtime',
    },null,2) + '\n');
  } finally {
    page.off('pageerror', onError);
    await page.unroute('**/*',offline);
  }
}
