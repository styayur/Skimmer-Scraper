import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const hash = 'e461b282bcc1512f34135140ddf92998e271f20869c4252258c1dbbfb3ac17f9';
async function waitDistrict(page: Page) {
  await page.waitForFunction(id => window.__SKIMMER_SCRAPER__?.snapshot().localWorld?.manifest.id === id, hash, {timeout:60000});
}
test('the built-in district flies offline with the same physics and saved layout in both render modes', async ({page}, info) => {
  test.setTimeout(180000);
  const errors: string[] = [], external: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://**/*', r => {external.push(r.request().url()); return r.abort();});
  await page.goto('/?district=vertical-core&visual=mesh');
  await waitDistrict(page);
  const geometry = () => page.evaluate(() => {
    const bridge = window.__SKIMMER_SCRAPER__!, s=bridge.snapshot();
    const surface = bridge.glideSurface({x:0,y:50,z:158},22);
    return {fingerprint:s.worldFingerprint,spawn:s.localWorld?.spawn,colliders:s.world.collisionTriangles,
      id:surface?.contact?.logicalSurfaceId,point:surface?.point,seed:s.seed};
  });
  const mesh = await geometry();
  expect(mesh).toMatchObject({id:'arrival-deck',spawn:{x:0,y:54,z:215},seed:11});
  await page.locator('#start-button').click();
  await page.waitForFunction(() => (window.__SKIMMER_SCRAPER__!.snapshot().runTime ?? 0)>0.2);
  await page.keyboard.press('Space');
  const capture = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.advance(.8));
  await page.keyboard.press('Space');
  const release = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.advance(1));
  expect(capture.motion.engine).toBe('jielliuq/0.6.0-dev.1');
  expect(capture.shieldImpacts).toBe(0);
  expect(release.shieldImpacts).toBe(0);
  await page.screenshot({path:info.outputPath('mesh-flight.png')});
  await page.keyboard.press('g');
  await page.locator('#metropolis-save').click();
  await page.locator('#metropolis-skyline').check();
  await expect.poll(() => page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline?.state),{timeout:40000}).toBe('visible');
  expect(await geometry()).toEqual(mesh);
  await page.locator('#world-close').click();
  await page.waitForTimeout(1200);
  await page.screenshot({path:info.outputPath('hybrid-flight.png')});
  await page.goto('/');
  await waitDistrict(page);
  expect(await geometry()).toEqual(mesh);
  const skyline = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline);
  await page.keyboard.press('g');
  await page.locator('#local-world-builtin').click();
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld === null);
  const removed = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().worldReleases.at(-1));
  expect(removed).toMatchObject({bvhAfter:0,rootChildrenAfter:0});
  expect(external).toEqual([]); expect(errors).toEqual([]);
  await writeFile(info.outputPath('district.json'),JSON.stringify({mesh,skyline,removed,capture:capture.glide.phase,release:release.glide.phase,errors,external},null,2));
});

test('a corrupt optional skyline degrades to mesh and a corrupt collision blocks district admission', async ({page}) => {
  test.setTimeout(90000);
  await page.route('**/*.splat', r => r.fulfill({body:'invalid'}));
  await page.goto('/?district=vertical-core');
  await waitDistrict(page);
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline?.state === 'unavailable');
  expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().world.collisionTriangles)).toBeGreaterThan(0);
  await page.route('**/1c60c0d1*.glb', r => r.fulfill({body:'invalid'}));
  await page.reload();
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld)).toBeNull();
});
