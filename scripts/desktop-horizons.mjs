import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

// Exercise the installed client's ordinary flight loop, without debug stepping.
// Read the executed seed and engine from the flight itself, not the requested URL.
export async function checkHorizons(page, output, runtime, errors) {
  const { horizons } = runtime.app;
  assert.deepEqual(horizons, { prefix: 'v2w014-', provider: 'v2w-stream/0.14.0', engine: 'jielliuq/0.11.0' });
  const routes = [];
  for (const region of ['shipyard', 'strait', 'highport']) {
    const theme = horizons.prefix + region;
    await page.goto(runtime.origin + '/?autostart=1&theme=' + theme + '&seed=8131&gen=4');
    const frame = await page.waitForFunction(() => {
      const s = window.__SKIMMER_SCRAPER__?.snapshot();
      const { horizonGates, motionEngine } = document.documentElement.dataset;
      if (s?.mode !== 'running' || s.runTime < 1.5 || s.buffering ||
          !s.streaming?.coverageComplete || !(Number(horizonGates) >= 1)) return false;
      return {
        theme: s.theme, seed: s.seed, engine: s.motion.engine, step: motionEngine,
        mode: s.mode, coverageComplete: s.streaming.coverageComplete, buffering: s.buffering,
        active: s.streaming.activeChunks, trees: s.streaming.bvhCount, time: s.runTime,
        decks: s.dynamicStructures?.length, gates: Number(horizonGates), impacts: s.shieldImpacts,
      };
    }, null, { timeout: 90000 });
    const sample = await frame.jsonValue();
    await frame.dispose();
    assert.equal(sample.theme, theme);
    assert.equal(sample.seed, 8131);
    assert.equal(sample.engine, horizons.engine);
    assert.equal(sample.step, sample.engine);
    assert.equal(sample.decks, 3);
    assert.equal(sample.impacts, 0);
    assert(Number.isSafeInteger(sample.gates) && sample.gates >= 1);
    assert(sample.active > 0 && sample.active <= 41 && sample.active === sample.trees);
    assert.deepEqual(errors, []);
    routes.push(sample);
    await page.screenshot({ path: path.join(output, theme + '-webview2.png') });
  }
  await writeFile(path.join(output, 'horizons-webview2.json'), JSON.stringify({ runtime, routes, errors }, null, 2));
}
