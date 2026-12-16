import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import upstream from '../../src/world/continuum/upstream.json' with { type: 'json' };

const asset = `https://raw.githubusercontent.com/${upstream.repository}/${upstream.sourceCommit}/${upstream.asset.path}`;
const digest = upstream.asset.sha256;

for (const engine of ['jielliuq/0.5.0', 'legacy'] as const) {
  test(`Continuum verifies, flies, exports and reopens with ${engine}`, async ({ page }, info) => {
    test.setTimeout(180_000);
    const bytes = await readFile('tests/fixtures/v2w-continuum.glb');
    expect(bytes.length).toBe(upstream.asset.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(digest);
    const errors: string[] = [];
    const external: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://**/*', async route => {
      external.push(route.request().method() + ' ' + route.request().url());
      if (route.request().url() !== asset) return route.abort();
      await route.fulfill({ body: bytes, contentType: 'model/gltf-binary' });
    });
    await page.goto(`/?catalog=continuum&seed=334458${engine === 'legacy' ? '&motion=legacy' : ''}`);
    await page.waitForLoadState('networkidle');
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
    await expect(page.locator('#partner-world-select')).toHaveValue('continuum');
    await expect(page.locator('#partner-world-select')).toHaveValue('continuum');
    await expect(page.locator('#partner-world-source')).toContainText(`${bytes.length}`);
    await expect(page.locator('#partner-world-play-link')).toHaveAttribute('href', '?catalog=continuum');
    expect(external).toEqual([]);
    const deliveryBytes = await (await page.request.get('/contracts/continuum.manifest.json')).body();
    expect(createHash('sha256').update(deliveryBytes).digest('hex')).toBe(upstream.manifestSha256);
    const delivery = JSON.parse(deliveryBytes.toString('utf8'));
    const capabilities = await (await page.request.get('/contracts/jielliuq-surface-flow.json')).json();
    expect(delivery).toMatchObject({ geometry: 'finite-static', seed: 334458, ruleRevision: 7,
      assets: { glb: { sha256: digest, bytes: bytes.length } },
      capabilities: { version: upstream.motion.version, source: upstream.generationMotionSource } });
    expect(delivery.capabilities).toEqual({ ...capabilities, source: upstream.generationMotionSource });
    expect(capabilities).toMatchObject({ version: upstream.motion.version, source: upstream.motion.source,
      fixedHz: 120, geometry: 'finite-static', surfaceFlow: { dynamicGeometry: false } });
    await page.locator('#partner-world-import').click();
    await expect(page.locator('#local-world-config')).toBeVisible();
    await page.locator('#local-world-save').check();
    await page.locator('#local-world-apply').click();
    await expect.poll(() => page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld?.manifest.id)).toBe(digest);
    await page.locator('#start-button').click();
    await page.waitForFunction(() => (window.__SKIMMER_SCRAPER__?.snapshot().runTime ?? 0) > 1);
    await expect(page.locator('html')).toHaveAttribute('data-motion-engine', engine);
    const flight = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot());
    expect(flight.motion.engine).toBe(engine);
    expect(flight.shieldImpacts).toBe(0);
    expect(flight.companions.filter(companion => companion.deployed)).toHaveLength(3);
    await page.screenshot({ path: info.outputPath('continuum-flight.png') });
    await page.keyboard.press('u');
    const seed = await page.locator('#world-seed-input').inputValue();
    const pending = page.waitForEvent('download');
    await page.locator('#local-world-diagnostic').click();
    const download = await pending;
    const report = JSON.parse(await readFile((await download.path())!, 'utf8'));
    expect(report).toMatchObject({ format: 'flight-diagnostic-2', sha256: digest, motionEngine: engine,
      fixedHz: 120, world: { layoutSeed: seed, bytes: bytes.length, catalog: { id: 'continuum' } },
      metrics: { shieldImpacts: 0 } });
    expect(report.trace.length).toBeGreaterThan(1);
    expect(report.trace.every((row: { motion: { engine: string } }) => row.motion.engine === engine)).toBe(true);
    await writeFile(info.outputPath('flight-diagnostic.json'), JSON.stringify(report, null, 2) + '\n');
    await page.locator('#local-world-keep').click();
    await page.waitForFunction(() => Object.values(sessionStorage).some(value => value.includes('"replay":true')));
    await page.reload();
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
    await expect.poll(() => page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld?.manifest.id)).toBe(digest);
    await expect(page.locator('#world-seed-input')).toHaveValue(seed);
    await page.locator('#advanced-close').click();
    await page.locator('#start-button').click();
    await page.waitForFunction(() => (window.__SKIMMER_SCRAPER__?.snapshot().runTime ?? 0) > .25);
    await expect(page.locator('html')).toHaveAttribute('data-motion-engine', engine);
    await page.keyboard.press('u');
    const library = page.locator('#local-world-library');
    if (!await library.evaluate((element: HTMLDetailsElement) => element.open)) await library.locator(':scope > summary').click();
    await page.locator('#local-world-load').click();
    await page.locator('.world-import-transform > summary').first().click();
    await page.locator('#local-world-config [name="yaw"]').fill('15');
    await page.locator('#local-world-apply').click();
    await page.locator('#start-button').click();
    await page.waitForFunction(() => (window.__SKIMMER_SCRAPER__?.snapshot().runTime ?? 0) > .25);
    await expect(page.locator('html')).toHaveAttribute('data-motion-engine', 'legacy');
    await page.keyboard.press('u');
    await page.locator('#local-world-builtin').click();
  await page.locator('[data-world-id="builtin:city"]').click();
    await expect.poll(() => page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld)).toBeNull();
    const releases = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().worldReleases);
    expect(releases.length).toBeGreaterThan(0);
    expect(releases.every(release => release.bvhAfter === 0 && release.rootChildrenAfter === 0)).toBe(true);
    expect(external).toEqual(['GET ' + asset]);
    expect(errors).toEqual([]);
    await writeFile(info.outputPath('continuum-result.json'), JSON.stringify({
      engine, asset: upstream.asset, source: upstream.sourceCommit, motion: upstream.motion,
      automated: true, realGpu: false, humanAcceptance: 'not_executed',
      initialFlight: { seconds: flight.runTime, shieldImpacts: flight.shieldImpacts, companions: flight.companions },
      releases, external, errors,
    }, null, 2) + '\n');
  });
}
