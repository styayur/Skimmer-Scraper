import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import continuum from '../src/world/continuum/upstream.json' with { type: 'json' };

/** Real WebView2, its installed CSP and the session-only stock importer. */
export async function checkDesktopCatalog(page, output, runtime) {
  const requests = [];
  const errors = [];
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.protocol === 'https:' && !['tauri.localhost', 'ipc.localhost'].includes(url.hostname))
      requests.push({ method: request.method(), url: url.href });
  });
  page.on('pageerror', error => errors.push(error.message));
  const worlds = [];
  for (const selected of ['switchyard', 'continuum']) {
    requests.length = 0;
    await page.goto(runtime.origin + '/?catalog=' + selected);
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
    const catalog = page.locator('#partner-world-catalog');
    await catalog.waitFor();
    assert.equal(await page.locator('#partner-world-select').inputValue(), selected);
    const [source, sha256] = (await page.locator('#partner-world-pin').textContent()).split(' · SHA-256 ');
    assert.equal(new URL(source).origin, 'https://raw.githubusercontent.com');
    assert.deepEqual(requests, []);
    const transfer = {};
    const onResponse = response => {
      if (response.url() === source) transfer.status = response.status();
    };
    const onFailure = request => {
      if (request.url() === source) transfer.failure = request.failure()?.errorText;
    };
    page.on('response', onResponse);
    page.on('requestfailed', onFailure);
    try {
      await page.locator('#partner-world-import').click();
      await page.locator('#local-world-config').waitFor({ timeout: 60000 });
    } catch (error) {
      const status = await page.locator('#local-world-status').textContent({ timeout: 2000 }).catch(() => null);
      console.error('Catalog import failed', { selected, transfer, requests: requests.length, status: status?.slice(0, 200) });
      throw error;
    } finally {
      page.off('response', onResponse);
      page.off('requestfailed', onFailure);
    }
    await page.locator('#local-world-save').setChecked(selected === 'continuum');
    await page.locator('#local-world-apply').click();
    await page.waitForFunction(() => !!window.__SKIMMER_SCRAPER__.snapshot().localWorld);
    const world = await page.evaluate(() => {
      const { manifest, spawn } = window.__SKIMMER_SCRAPER__.snapshot().localWorld;
      return { id: manifest.id, bytes: manifest.bytes, collisionTriangles: manifest.collisionTriangles, spawn };
    });
    assert.equal(world.id, sha256);
    if (selected === 'continuum') {
      assert.equal(world.id, continuum.asset.sha256);
      assert.equal(world.bytes, continuum.asset.bytes);
      const saved = await page.evaluate(() => window.__TAURI__.core.invoke('world_list'));
      assert(saved.some(row => row.manifest.id === continuum.asset.sha256));
    }
    assert.deepEqual(requests, [{ method: 'GET', url: source }]);
    await page.locator('#start-button').click();
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__.snapshot().runTime > 1);
    const flight = await page.evaluate(() => {
      const snapshot = window.__SKIMMER_SCRAPER__.snapshot();
      return { engine: snapshot.motion.engine, shieldImpacts: snapshot.shieldImpacts,
        seconds: snapshot.runTime, companions: snapshot.companions.filter(agent => agent.deployed).length };
    });
    assert.equal(flight.engine, selected === 'continuum' ? 'jielliuq/0.5.0' : 'legacy');
    assert.equal(flight.shieldImpacts, 0);
    assert.equal(flight.companions, 3);
    await page.screenshot({ path: path.join(output, 'desktop-' + selected + '.png') });
    worlds.push({ selected, world, flight, beforeConfirmation: 0, requests: [...requests] });
  }
  assert.deepEqual(errors, []);
  await writeFile(path.join(output, 'desktop-partner-catalog.json'),
    JSON.stringify({ runtime, worlds, automated: true, realGpuQualified: false,
      humanAcceptance: 'not_executed', errors }, null, 2) + '\n');
}
