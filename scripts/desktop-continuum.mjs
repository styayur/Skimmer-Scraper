import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { atlasIdentity, readAtlas, reviseAtlas } from '#v2w-mnemosyne/memory';

const bindings = { prefix: 'v2w015-', provider: 'v2w-stream/0.15.0', engine: 'jielliuq/0.12.0' };
const shelf = 'skimmer-scraper.continuum.v1';
const routes = [['shipyard', 8131], ['strait', 8207], ['highport', 334458]];

async function step(page, predicate, argument) {
  const handle = await page.waitForFunction(predicate, argument, { timeout: 180_000, polling: 160 });
  try { return await handle.jsonValue(); }
  finally { await handle.dispose(); }
}

// Use real WebView keyboard controls and the ordinary clock. A screenshot
// alone would miss an older client falling back to the familiar route.
export async function flyCoast(page, origin, name, seed, emphasis) {
  const theme = bindings.prefix + name;
  await page.goto(origin + '/?autostart=1&theme=' + theme + '&seed=' + seed + '&gen=4');
  const frame = await step(page, strength => {
    const s = window.__SKIMMER_SCRAPER__?.snapshot();
    const d = s?.continuum;
    if (s?.mode !== 'running' || s.runTime < 1.5 || s.buffering || !s.streaming?.coverageComplete ||
        !d?.focus || d.emphasis !== strength || !s.horizons?.passed) return false;
    const { horizonGates, motionEngine } = document.documentElement.dataset;
    return {
      theme: s.theme, seed: s.seed, engine: s.motion.engine, step: motionEngine,
      mode: s.mode, coverageComplete: s.streaming.coverageComplete, buffering: s.buffering,
      active: s.streaming.activeChunks, trees: s.streaming.bvhCount, time: s.runTime,
      decks: s.dynamicStructures.length, freighters: s.dynamicStructures.filter(x => x.type === 'freighter').length,
      gates: Number(horizonGates), passed: s.horizons.passed, impacts: s.shieldImpacts,
      tick: d.tick, visits: d.visits, emphasis: d.emphasis, scene: d.focus.scene, openness: d.openness,
      fingerprint: s.worldFingerprint,
      // One crossing sample for diagnosis. This includes software rendering
      // and must not be used as a sustained frame rate or GPU qualification.
      render: { fps: s.render.fps, gpuMs: s.render.gpuMs, calls: s.render.calls, triangles: s.render.triangles },
    };
  }, emphasis);
  assert.equal(frame.theme, theme);
  assert.equal(frame.seed, seed);
  assert.equal(frame.engine, bindings.engine);
  assert.equal(frame.step, frame.engine);
  assert.equal(frame.decks, 6);
  assert.equal(frame.freighters, 3);
  assert.equal(frame.impacts, 0);
  assert.equal(frame.passed, frame.gates);
  assert(frame.visits > 0 && frame.tick >= 180);
  assert(frame.active > 0 && frame.active <= 41 && frame.active === frame.trees);
  return frame;
}

async function settings(page) {
  await page.keyboard.press('u');
  const panel = page.locator('#coast-options');
  await panel.waitFor({ state: 'visible' });
  if (!await panel.evaluate(e => e.open)) await panel.locator(':scope > summary').click();
}

async function switchDirector(page, level, previous) {
  await settings(page);
  await page.locator('#coast-director').selectOption(String(level));
  await page.keyboard.press('Escape');
  const frame = await step(page, ({ level, tick }) => {
    const s = window.__SKIMMER_SCRAPER__.snapshot();
    const d = s.continuum;
    if (s.mode !== 'running' || d?.emphasis !== level || d.tick <= tick || !!d.focus !== !!level) return false;
    return { tick: d.tick, emphasis: d.emphasis, visible: !!d.focus, reveal: d.reveal,
      fingerprint: s.worldFingerprint, impacts: s.shieldImpacts };
  }, { level, tick: previous.tick });
  assert.equal(frame.fingerprint, previous.fingerprint);
  assert.equal(frame.impacts, 0);
  if (!level) assert.equal(frame.reveal, 0);
  return frame;
}

export async function checkContinuum(page, output, runtime, errors) {
  assert.deepEqual(runtime.app.continuum, bindings);
  const samples = [];
  let off, on;
  for (const [name, seed] of routes) {
    const frame = await flyCoast(page, runtime.origin, name, seed, on ? 1 : .45);
    samples.push(frame);
    await page.screenshot({ path: path.join(output, frame.theme + '-webview2.png') });
    if (!on) {
      off = await switchDirector(page, 0, frame);
      on = await switchDirector(page, 1, off);
    }
    assert.deepEqual(errors, []);
  }
  // Create the remixed map in another slot via the product, then check
  // the actual post-navigation scene and persisted records of all routes.
  await settings(page);
  await page.locator('#coast-vary').click();
  await page.waitForURL(/theme=v2w015-highport.*atlas=/);
  await step(page, () => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  const { entries, id } = await page.evaluate(key => ({
    entries: JSON.parse(localStorage.getItem(key)), id: new URL(location.href).searchParams.get('atlas'),
  }), shelf);
  const maps = routes.map(([name, seed], index) => {
    const a = readAtlas(entries.find(e => e.id === name + '-' + seed)?.atlas);
    assert.equal(a.theme, name);
    assert.equal(a.seed, seed);
    assert(a.tick >= samples[index].tick && a.visits.length && a.archive.some(f => f.passed > 0));
    return a;
  });
  const copy = readAtlas(entries.find(e => e.id === id)?.atlas);
  const original = maps.at(-1);
  assert.notEqual(atlasIdentity(copy), atlasIdentity(original));
  assert.equal(atlasIdentity(reviseAtlas(copy, { kind: 'undo' })), atlasIdentity(original));
  assert.deepEqual(copy.archive, original.archive);
  assert.deepEqual(copy.visits, original.visits);
  await page.locator('#start-button').click();
  const resume = await step(page, () => {
    const s = window.__SKIMMER_SCRAPER__?.snapshot();
    if (s?.mode !== 'running' || !s.continuum?.focus || !s.streaming?.coverageComplete || s.buffering) return false;
    return { theme: s.theme, seed: s.seed, engine: s.motion.engine, fingerprint: s.worldFingerprint,
      emphasis: s.continuum.emphasis, visits: s.continuum.visits, impacts: s.shieldImpacts };
  });
  assert.notEqual(resume.fingerprint, samples.at(-1).fingerprint);
  assert.equal(resume.theme, samples.at(-1).theme);
  assert.equal(resume.engine, bindings.engine);
  assert.equal(resume.emphasis, 1);
  const memory = [...maps, copy].map(a => ({ theme: a.theme, seed: a.seed, tick: a.tick, visits: a.visits.length,
    flights: a.archive.length, passed: Math.max(...a.archive.map(f => f.passed)), brushes: a.styles.length }));
  assert.deepEqual(errors, []);
  await writeFile(path.join(output, 'continuum-webview2.json'),
    JSON.stringify({ runtime, routes: samples, off, on, memory, resume, errors }, null, 2) + '\n');
}
