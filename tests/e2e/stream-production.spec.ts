import { expect, test } from '@playwright/test';

for (const [theme, engine, override] of [
  ['v2w091-estuary', 'jielliuq/0.7.0', ''],
  ['v2w091-luminous-subterra', 'jielliuq/0.7.0', ''],
  ['v2w091-estuary', 'legacy', '&motion=legacy'],
  ['silk-expanse', 'legacy', ''],
] as const) {
  test('production motion and collision coverage for ' + theme + override, async ({page}) => {
    test.setTimeout(150_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/?autostart=1&seed=8131&gen=4&theme=' + theme + override);
    await page.waitForFunction(() => {
      const s = window.__SKIMMER_SCRAPER__?.snapshot();
      return s && s.mode === 'running' && s.runTime > .3 && !s.buffering && s.streaming?.coverageComplete;
    }, null, {timeout: 100_000});
    const result = await page.evaluate(async () => {
      const build = await fetch('./build-info.json').then(r => r.json());
      const s = window.__SKIMMER_SCRAPER__!.snapshot();
      return {build, theme:s.theme, engine:s.motion.engine, step:document.documentElement.dataset.motionEngine,
        active:s.streaming!.activeChunks, trees:s.streaming!.bvhCount};
    });
    expect(result.build).toMatchObject({streamEngine:'jielliuq/0.7.0',provider:'v2w-stream/0.9.1',streamPrefix:'v2w091-'});
    expect(result.build).not.toHaveProperty('experiment');
    expect(result).toMatchObject({theme,engine,step:engine});
    expect(result.active).toBeGreaterThan(0);
    expect(result.active).toBeLessThanOrEqual(41);
    expect(result.trees).toBe(result.active);
    const name = theme === 'v2w091-estuary' ? '铜岸港 · V2Wpro 0.9.1'
      : theme === 'v2w091-luminous-subterra' ? '光脉地窟 · V2Wpro 0.9.1' : '丝域';
    await expect(page.locator('#title-world-name')).toHaveText(name);
    expect(errors).toEqual([]);
  });
}
