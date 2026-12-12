// Run from the joint workspace. --repo supplies the game's locked Playwright and Vite.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';

function commandLineOptions() {
  return parseArgs({ options: {
  repo: { type: 'string' }, dist: { type: 'string' }, sha: { type: 'string' },
  output: { type: 'string' }, query: { type: 'string', default: 'seed=334458&gen=4' },
  city: { type: 'boolean' }, seconds: { type: 'string', default: '60' },
  cycles: { type: 'string', default: '0' },
  exe: { type: 'string' }, exeSha: { type: 'string' }, materials: { type: 'boolean' },
  cadence: { type: 'boolean' },
  plainChrome: { type: 'boolean' },
  chrome: { type: 'string', default: 'C:/Program Files/Google/Chrome/Application/chrome.exe' },
  } }).values;
}

// A paired panel can keep one browser, context and foreground tab for all builds.
export async function measureFlight(values, sharedWindow) {
  const { repo, dist, sha, output } = values;
  const seconds = Number(values.seconds);
  assert(repo && dist && sha?.match(/^[a-f0-9]{40}$/) && output);
  assert(Number.isInteger(seconds) && seconds >= 30 && seconds <= 1800);
  await mkdir(output);
  const report = { status: 'STARTED', sha, query: values.query, seconds, consoleErrors: [], externalRequests: [] };
  const save = (name, data) => writeFile(path.join(output, name), JSON.stringify(data, null, 2) + '\n');
  const require = createRequire(path.resolve(repo, 'package.json'));
  const { chromium } = require('@playwright/test');
  const { preview } = await import(pathToFileURL(require.resolve('vite')));
  const { prepareFlight } = await import(pathToFileURL(path.resolve(repo, 'scripts/qualification/flight.mjs')));
  const exec = promisify(execFile);
  let browser, server, app, origin, context, page, pageErrorHandler, heapProbe;
  let metricsSession, displaySession;
  async function cadenceControl() {
    await page.goto('about:blank');
    await page.bringToFront();
    return page.evaluate(() => new Promise((resolve,reject) => {
      const frames=[];
      let first, last;
      const tick = now => {
        if (document.hidden || !document.hasFocus()) { reject(new Error('Cadence control lost focus')); return; }
        document.body.style.backgroundColor = frames.length % 2 ? '#333' : '#444';
        first ??= now;
        if (last !== undefined) frames.push(now-last);
        last=now;
        if (now-first >= 8000) resolve({frames,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio});
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));
  }
  try {
    const build = JSON.parse(await readFile(path.join(dist, 'build-info.json'), 'utf8'));
    assert.equal(build.sourceCommit, sha);
    assert.equal(build.dirty, false);
    if (values.exe) {
      report.binarySha256 = createHash('sha256').update(await readFile(values.exe)).digest('hex');
      assert.equal(report.binarySha256, values.exeSha);
      const profile = await mkdtemp(path.join(os.tmpdir(), 'metropolis-qa-'));
      const env = { ...process.env, USERPROFILE: profile, APPDATA: path.join(profile,'AppData','Roaming'),
        LOCALAPPDATA: path.join(profile,'AppData','Local'), WEBVIEW2_USER_DATA_FOLDER: path.join(profile,'WebView2'),
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=0 --remote-debugging-address=127.0.0.1 --use-angle=d3d11 --disable-software-rasterizer' };
      await Promise.all([env.APPDATA,env.LOCALAPPDATA,env.WEBVIEW2_USER_DATA_FOLDER].map(p => mkdir(p,{recursive:true})));
      await exec('pwsh.exe',['-NoProfile','-File',path.resolve(repo,'scripts/qualification/verify-native-profile.ps1')],{env,windowsHide:true});
      app = spawn(path.resolve(values.exe),[],{env,stdio:'ignore'});
      let port;
      for (let i=0; i<200 && !port; i++) {
        assert.equal(app.exitCode,null);
        for (const file of ['EBWebView/DevToolsActivePort','DevToolsActivePort']) {
          const data = await readFile(path.join(env.WEBVIEW2_USER_DATA_FOLDER,file),'utf8').catch(()=>'');
          port = Number(data.split('\n')[0]); if (port) break;
        }
        if (!port) await delay(200);
      }
      assert(port > 0 && port <= 65535);
      browser = await chromium.connectOverCDP('http://127.0.0.1:'+port);
      context = browser.contexts()[0]; page = context.pages()[0] ?? await context.waitForEvent('page');
      await page.waitForURL(/^https?:\/\/tauri\.localhost\//);
      origin = new URL(page.url()).origin;
      const desktop = await page.evaluate(() => window.__TAURI__.core.invoke('desktop_environment'));
      assert.equal(path.resolve(desktop.directory).toLowerCase(),path.resolve(env.LOCALAPPDATA,'io.github.styayur.skimmer-scraper','world-library-v1').toLowerCase());
      report.webview2 = desktop.webview2;
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    } else {
      server = await preview({ configFile: false, root: path.resolve(repo), build: { outDir: path.resolve(dist) },
        preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
      origin = 'http://127.0.0.1:' + server.httpServer.address().port;
      if (sharedWindow) {
        ({ browser, context, page } = sharedWindow);
      } else if (values.plainChrome) {
        const profile=await mkdtemp(path.join(os.tmpdir(),'metropolis-chrome-'));
        app=spawn(path.resolve(values.chrome),[
          '--user-data-dir='+profile,'--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',
          '--no-first-run','--no-default-browser-check','--window-size=1920,1080','about:blank',
        ],{stdio:'ignore'});
        let port;
        for(let i=0;i<200 && !port;i++){
          assert.equal(app.exitCode,null);
          const portFile=await readFile(path.join(profile,'DevToolsActivePort'),'utf8').catch(()=>'');
          port=Number(portFile.split('\n')[0]);
          if(!port) await delay(200);
        }
        assert(port>0 && port<=65535);
        browser=await chromium.connectOverCDP('http://127.0.0.1:'+port);
        context=browser.contexts()[0];
        page=context.pages()[0] ?? await context.waitForEvent('page');
        displaySession=await context.newCDPSession(page);
        await displaySession.send('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
        report.launch='installed Chrome with a fresh profile and loopback debugging';
      } else {
        browser = await chromium.launch({ executablePath: values.chrome, headless: false,
          args: ['--use-angle=d3d11', '--disable-software-rasterizer', '--no-first-run'] });
        context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1,
          locale: 'en-US', serviceWorkers: 'block' });
        page = await context.newPage();
      }
    }
    await context.route(/^https?:/, route => {
      const requestOrigin = new URL(route.request().url()).origin;
      if (requestOrigin === origin || (values.exe && /^https?:\/\/ipc\.localhost$/.test(requestOrigin))) return route.continue();
      report.externalRequests.push(route.request().url());
      return route.abort();
    });
    pageErrorHandler = err => report.consoleErrors.push(String(err));
    page.on('pageerror', pageErrorHandler);
    if (values.cadence) {
      await save('cadence-before.json',await cadenceControl());
      metricsSession=await context.newCDPSession(page);
      await metricsSession.send('Performance.enable');
    }
    if (values.materials) {
      heapProbe = await import('./skyline-heap.mjs');
      await page.addInitScript(heapProbe.observeRawPrototype);
    }
    await page.goto(origin + '/?' + values.query);
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready, null, { timeout: 90000 });
    await page.bringToFront();
    report.identity = await page.evaluate(async () => {
      const canvas = document.querySelector('#game-canvas'), gl = canvas.getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const entry = document.querySelector('script[type=module][src]').src;
      const bytes = await (await fetch(entry)).arrayBuffer();
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      return { build: await (await fetch('./build-info.json')).json(), entry: new URL(entry).pathname.slice(1),
        entrySha256: Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2,'0')).join(''),
        gpu: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), viewport: [innerWidth,innerHeight],
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight], dpr: devicePixelRatio, ua: navigator.userAgent };
    });
    for (const field of ['sourceCommit','dirty','version','sourceUrl']) assert.equal(report.identity.build[field],build[field]);
    if (!values.exe) assert.equal(report.identity.entrySha256, createHash('sha256').update(await readFile(path.join(dist, report.identity.entry))).digest('hex'));
    assert.match(report.identity.gpu, /Radeon.*780M/i);
    assert.doesNotMatch(report.identity.gpu, /swiftshader|warp|software|basic render/i);
    assert.deepEqual(report.identity.viewport, [1920,1080]);
    assert.deepEqual(report.identity.buffer, [1920,1080]);
    assert.equal(report.identity.dpr, 1);
    report.browserVersion = browser.version();
    await save('identity.json', report.identity);
    if (values.city) {
      await page.waitForFunction(() => !!window.__SKIMMER_SCRAPER__.snapshot().localWorld, null, { timeout: 60000 });
      const mode = new URLSearchParams(values.query).get('visual') ?? 'hybrid';
      await page.waitForFunction(m => window.__SKIMMER_SCRAPER__.snapshot().render.skyline?.state === (m === 'mesh' ? 'off' : 'visible'),mode,{timeout:60000});
      report.admission = await page.evaluate(()=>({
        elapsedSinceNavigationMs:performance.now(),
        fetchedAssets:performance.getEntriesByType('resource').filter(e=>e.name.includes('/worlds/metropolis/'))
          .map(e=>({path:new URL(e.name).pathname,durationMs:e.duration,transferBytes:e.transferSize}))
      }));
    }
    async function memory() {
      const cdp = await browser.newBrowserCDPSession();
      try {
        const {processInfo} = await cdp.send('SystemInfo.getProcessInfo');
        const gpu = processInfo.find(p=>p.type.toLowerCase()==='gpu');
        assert(gpu);
        const script = fileURLToPath(new URL('process-memory.py',import.meta.url));
        const {stdout} = await exec(process.env.METROPOLIS_PYTHON || 'python.exe',
          ['-S',script,'--gpu-pid',String(gpu.id),'--pids',processInfo.map(p=>p.id).join(',')],
          {windowsHide:true,timeout:30000});
        return JSON.parse(stdout);
      } catch (error) { return {unavailable:String(error)}; } finally {await cdp.detach();}
    }
    report.memoryBefore = await memory();
    const theme = new URLSearchParams(values.query).get('theme');
    if (theme) {
      await page.keyboard.press('g');
      assert.equal(await page.locator('#world-theme').inputValue(),theme);
      await page.keyboard.press('Escape');
    }
    await prepareFlight(page, output, values.city ? 'metropolis' : (theme ?? 'city'));
    report.start = await page.evaluate(() => window.__SKIMMER_SCRAPER__.snapshot());
    assert.equal(report.start.mode, 'running');
    assert.equal(report.start.companions.filter(c => c.deployed).length, 3);
    if (values.city) {
      const manifestSha = createHash('sha256').update(await readFile(path.join(dist,'worlds','metropolis','manifest.json'))).digest('hex');
      assert.equal(report.start.localWorld?.manifest?.id,manifestSha);
      assert(report.start.render.skyline);
    }
    await page.waitForTimeout(3000);
    if (metricsSession) report.performanceCountersBefore=await metricsSession.send('Performance.getMetrics');
    const run = await page.evaluate(async ({ms, district}) => {
      const game = window.__SKIMMER_SCRAPER__, frames = [], samples = [], callbacks = [];
      const begin = performance.now();
      let previous, nextSample = begin, nextLeg = begin, leg = 0;
      const legs = [{x:0,y:54,z:215}, {x:68,y:98,z:100}];
      const placements = [];
      return new Promise((resolve, reject) => {
        const tick = async now => {
          if (document.hidden || !document.hasFocus()) { reject(new Error('Lost foreground focus')); return; }
          // Preserve the full sequence even when a placement spans multiple slow callbacks.
          callbacks.push(now - begin);
          if (district && now >= nextLeg) {
            try {
              const start = legs[leg++ % legs.length];
              if (!game.pause()) throw Error('Cannot position district circuit');
              await game.setPose(start,{pitch:0,roll:0,yaw:0});
              if (!game.resume()) throw Error('Cannot resume circuit');
              placements.push({elapsedMs: now - begin,completedMs: performance.now() - begin,start});
              previous = undefined;
              nextLeg = now + 2200;
              requestAnimationFrame(tick);
            } catch (error) { reject(error); }
            return;
          }
          if (previous !== undefined) frames.push(now - previous);
          previous = now;
          if (now >= nextSample) {
            const s = game.snapshot();
            if (s.mode !== 'running') { reject(new Error('Flight stopped during measurement')); return; }
            const gl = document.querySelector('#game-canvas').getContext('webgl2');
            samples.push({ elapsedMs: now - begin, simulationTime: s.runTime, position: s.position,
              worldFingerprint: s.worldFingerprint, render: s.render, hybrid: s.render.skyline ?? null,
              streaming: s.streaming, glBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
              shieldImpacts: s.shieldImpacts, jsHeapBytes: performance.memory?.usedJSHeapSize ?? null,
              collisionTriangles: s.localWorld?.manifest?.collisionTriangles ?? null });
            nextSample = now + 1000;
          }
          if (now - begin >= ms) resolve({ frames, samples, placements, callbacks }); else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, {ms:seconds * 1000,district:!!values.city});
    if (metricsSession) report.performanceCountersAfter=await metricsSession.send('Performance.getMetrics');
    await save('samples.json', run);
    const sorted = [...run.frames].sort((a,b) => a-b);
    const quantile = p => sorted[Math.ceil(p * sorted.length) - 1];
    report.performance = { frames: sorted.length, meanFps: sorted.length * 1000/run.frames.reduce((a,b) => a+b,0),
      p50Ms: quantile(.50), p95Ms: quantile(.95), p99Ms: quantile(.99) };
    report.end = await page.evaluate(() => window.__SKIMMER_SCRAPER__.snapshot());
    await page.screenshot({ path: path.join(output,'flight.png') });
    report.memoryAfter = await memory();
    if (values.city) {
      await page.evaluate(async () => {
        const game = window.__SKIMMER_SCRAPER__;
        if (!game.pause()) throw Error('Cannot place overview camera');
        await game.setPose({x:190,y:207,z:205},{pitch:-0.29,yaw:0.74,roll:0});
        if (!game.resume()) throw Error('Cannot resume overview');
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await page.screenshot({path:path.join(output,'district-overview.png')});
    }
    if (Number(values.cycles)) {
      const cycles = Number(values.cycles);
      assert(values.city && Number.isInteger(cycles) && cycles >= 3 && cycles <= 50);
      const lifecycle = [];
      const materialSamples = [];
      const checkpoints = cycles > 24 ? [2,12,24,36,cycles] : [2,Math.ceil(cycles/2),cycles];
      async function diagnostics() {
        const session = await context.newCDPSession(page);
        try {
          const heap = await session.send('Runtime.getHeapUsage');
          const dom = await session.send('Memory.getDOMCounters');
          const { targetInfos } = await session.send('Target.getTargets');
          return {heap,dom,workerCount:targetInfos.filter(t=>t.type.includes('worker')).length,
            processMemory:await memory()};
        } finally { await session.detach(); }
      }
      await page.keyboard.press('g');
      const toggle = page.locator('#metropolis-skyline');
      for (let i=0; i<cycles; i++) {
        for (const enabled of [true,false]) {
          await toggle.setChecked(enabled);
          await page.waitForFunction(state=>window.__SKIMMER_SCRAPER__.snapshot().render.skyline.state === state,
            enabled ? 'visible' : 'off',{timeout:30000});
          const row = await page.evaluate(async () => {
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
            const s = window.__SKIMMER_SCRAPER__.snapshot();
            return {fingerprint:s.worldFingerprint,skyline:s.render.skyline,geometries:s.render.geometries,textures:s.render.textures,
              collisionTriangles:s.world.collisionTriangles,world:s.localWorld.manifest.id};
          });
          assert.equal(row.world,report.start.localWorld.manifest.id);
          assert.equal(row.fingerprint,report.start.worldFingerprint);
          assert.equal(row.collisionTriangles,report.start.world.collisionTriangles);
          assert.equal(row.skyline.count > 0,enabled);
          const sampleMemory = !enabled && checkpoints.includes(i+1);
          lifecycle.push({cycle:i+1,enabled,...row,...(sampleMemory ? await diagnostics() : {})});
          if (heapProbe && (!enabled || i === 0)) {
            materialSamples.push({cycle:i+1,enabled,...await heapProbe.sampleSkylineHeap(page)});
            await save('material-counts.json',materialSamples);
          }
          if (sampleMemory && cycles > 24) await save('skyline-cycles.json',lifecycle);
        }
      }
      if (cycles > 24) {
        const idle = [];
        const start = Date.now();
        for (const targetSeconds of [2,10,30,60]) {
          await delay(Math.max(0,start+targetSeconds*1000-Date.now()));
          idle.push({elapsedSeconds:(Date.now()-start)/1000,...await diagnostics()});
        }
        await save('cooled-memory.json',idle);
      }
      await page.locator('#local-world-builtin').click();
      await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__.snapshot().localWorld === null);
      const released = await page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().worldReleases.at(-1));
      report.lifecycle = {cycles, released, memoryAfterRetirement:await memory()};
      await save('skyline-cycles.json',lifecycle);
      assert.equal(released.bvhAfter,0);
      assert.equal(released.rootChildrenAfter,0);
      const cooled = lifecycle.filter(r=>!r.enabled && r.cycle > 1);
      assert(cooled.at(-1).geometries <= cooled[0].geometries && cooled.at(-1).textures <= cooled[0].textures,
        'WebGL resources increased across repeated identical skyline release cycles');
    }
    if (metricsSession) {
      await save('cadence-after.json',await cadenceControl());
      if (values.city) {
        // Enable the game's own fixed-step counters only in a separate untimed navigation.
        const profileDir=path.join(output,'profile-setup');
        await mkdir(profileDir);
        await page.goto(origin+'/?'+values.query+'&profile=flight');
        const expectedSky = new URLSearchParams(values.query).get('visual') === 'mesh' ? 'off' : 'visible';
        await page.waitForFunction(expected => {
          const state = window.__SKIMMER_SCRAPER__?.snapshot();
          return !!state?.localWorld && state.render.skyline?.state === expected;
        }, expectedSky, {timeout:60000});
        await prepareFlight(page,profileDir,'metropolis');
        await page.waitForTimeout(3000);
        await page.evaluate(async () => {
          const game=window.__SKIMMER_SCRAPER__;
          if (!game.pause()) throw Error('Cannot place CPU profiling flight');
          await game.setPose({x:0,y:54,z:215},{pitch:0,roll:0,yaw:0});
          if (!game.resume()) throw Error('Cannot resume profiling flight');
        });
        const timings=()=>page.evaluate(()=>window.__SKIMMER_SCRAPER__.snapshot().cpuTimings);
        const countersBefore=await timings();
        await metricsSession.send('Profiler.enable');
        await metricsSession.send('Profiler.start');
        await delay(3000);
        const {profile}=await metricsSession.send('Profiler.stop');
        await save('cpuprofile.json',profile);
        await save('profile-fixed-step.json',{before:countersBefore,after:await timings()});
        await metricsSession.send('Profiler.disable');
      }
      await metricsSession.detach();
    }
    assert.deepEqual(report.consoleErrors, []);
    assert.deepEqual(report.externalRequests, []);
    assert(run.samples.length > 0);
    for (const sample of run.samples) assert.deepEqual(sample.glBuffer,[1920,1080]);
    report.status = 'MEASURED';
    console.log(JSON.stringify(report.performance));
  } catch (error) {
    report.status = 'FAILED';
    report.error = String(error.stack ?? error);
    process.exitCode = 1;
    console.error(report.error);
  } finally {
    await save('result.json', report);
    if (displaySession) await displaySession.detach();
    if (sharedWindow) {
      if (pageErrorHandler) page.off('pageerror',pageErrorHandler);
      await page.goto('about:blank');
      const session = await context.newCDPSession(page);
      try { await session.send('Storage.clearDataForOrigin',{origin,storageTypes:'all'}); }
      finally { await session.detach(); }
      await context.unrouteAll({behavior:'wait'});
    } else {
      await browser?.close();
    }
    if (app && app.exitCode === null) app.kill();
    await server?.close();
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await measureFlight(commandLineOptions());
}
