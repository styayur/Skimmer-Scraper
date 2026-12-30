import { expect, test } from '@playwright/test';
import { createWorldFixture } from '../fixtures/worldGlb';

test('world catalog preserves favorites, visits and local import management across reloads', async ({ page }, info) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?seed=334458');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  await page.keyboard.press('g');
  const catalog=page.locator('#world-cards');
  await expect(catalog.locator('button')).toHaveCount(12);
  await expect(catalog.locator('img')).toHaveCount(12);
  await expect(page.locator('#world-panel :is(form,select,input,details)')).toHaveCount(0);
  await expect(catalog.locator('[aria-pressed=true]')).toHaveAttribute('data-world-id','builtin:city');
  await page.keyboard.press('u');
  await page.locator('#world-catalog-favorite').click();
  await expect(page.locator('#world-catalog-favorite')).toHaveAttribute('aria-pressed','true');
  await page.locator('#local-world-library > summary').click();
  await page.locator('#local-world-file').setInputFiles({
    name: 'catalog-arches.glb', mimeType: 'model/gltf-binary', buffer: createWorldFixture('arches'),
  });
  await page.locator('#local-world-analyze').click();
  await expect(page.locator('#local-world-config')).toBeVisible();
  await page.locator('#local-world-save').check();
  await page.locator('#local-world-apply').click();
  await expect.poll(async () => page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld?.manifest.name))
    .toBe('catalog-arches');
  const id = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld!.manifest.id);
  await expect.poll(()=>page.evaluate(id=>localStorage.getItem('skimmer-scraper.preview.local:'+id)?.startsWith('data:image/jpeg;base64,'),id)).toBe(true);
  await page.reload();
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  await page.keyboard.press('g');
  // IndexedDB adds saved worlds after the initial built-in gallery is painted.
  await expect(catalog.locator('[aria-pressed=true]')).toHaveAttribute('data-world-id','local:'+id);
  await expect(catalog.locator('button').first()).toHaveAttribute('data-world-id','local:'+id);
  await expect(catalog.locator('button').nth(1)).toHaveAttribute('data-world-id','builtin:city');
  await expect(catalog.locator('button').first().locator('img')).toHaveAttribute('src',/^data:image\/jpeg;base64,/);
  await page.screenshot({path:info.outputPath('world-library.png')});
  await catalog.locator('[data-world-id="builtin:city"]').click();
  await expect(page.locator('#world-panel')).toBeHidden();
  await page.keyboard.press('g');
  await catalog.locator('[data-world-id^="local:"]').click();
  await expect.poll(()=>page.evaluate(()=>window.__SKIMMER_SCRAPER__!.snapshot().localWorld?.manifest.id)).toBe(id);
  await page.keyboard.press('u');
  await page.locator('#local-world-library > summary').click();
  await page.locator('#local-world-select').selectOption(id);
  await page.locator('#local-world-remove').click();
  await expect(page.locator('#local-world-select option')).toHaveCount(0);
  expect(await page.evaluate(id=>localStorage.getItem('skimmer-scraper.preview.local:'+id),id)).toBeNull();
  expect(errors).toEqual([]);
});
