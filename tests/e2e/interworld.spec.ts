import { test, expect, type Page } from '@playwright/test';

const fly = (page: Page, t: number) =>
  page.evaluate(
    (t) => window.__SKIMMER_SCRAPER__!.advance(t, { input: { yaw: 0, roll: 0, pitch: 0, boost: true } }),
    t,
  );

test('fly the inner orbit without menus, keep the squad, recover a missing destination', async ({ page }) => {
  test.setTimeout(120000);
  const external: string[] = [];
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/, (r) => {
    external.push(r.request().url());
    return r.abort();
  });
  await page.goto('/?theme=city&seed=507816&gen=4&manualClock&debug=1');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().mode === 'running');
  for (const sky of ['silk-expanse', 'luminous-subterra', 'celestial-archipelago']) {
    await page.keyboard.press('j');
    const s = await fly(page, sky === 'silk-expanse' ? 3.9 : 3.1);
    expect(s.interworld.sky).toBe(sky);
    expect(s.mode).toBe('running');
    expect(s.speed).toBeGreaterThan(97);
    expect(s.companions.filter((w) => w.deployed && !w.uncovered)).toHaveLength(3);
    expect(s.worldReleases.at(-1)).toMatchObject({ bvhAfter: 0, dynamicBvhAfter: 0, rootChildrenAfter: 0 });
    expect(s.interworld.gate?.armed).not.toBe(true);
  }
  await page.route('**/worlds/metropolis/manifest.json', (route) => route.abort());
  await page.keyboard.press('j');
  const stay = await fly(page, 3.25);
  expect(stay.interworld.sky).toBe('celestial-archipelago');
  expect(stay.interworld.crossings).toBe(3);
  expect(stay.mode).toBe('running');
  expect((await fly(page, 0.2)).runTime).toBeGreaterThan(stay.runTime);
  expect(external).toEqual([]);
});

test('atlas opens with the current card focused and launches on Enter', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/?theme=city&gen=4');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  await page.keyboard.press('g');
  await expect(page.locator('#atlas button')).toHaveCount(9);
  await expect(page.locator('[data-sky="city"]')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-sky="silk-expanse"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().mode === 'running');
  expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().interworld.sky)).toBe('silk-expanse');
  await expect(page.locator('#world-panel')).toBeHidden();
});
