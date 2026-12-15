import { expect, test } from '@playwright/test';
import { createWorldFixture } from '../fixtures/worldGlb';

test('world catalog preserves favorites, visits and local import management across reloads', async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?seed=334458');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  await page.keyboard.press('g');
  const catalog = page.locator('#world-catalog-select');
  await expect(catalog.locator('option')).toHaveCount(13);
  for (const id of ['celestial-archipelago','silk-expanse','luminous-subterra']) {
    await catalog.selectOption('builtin:' + id);
    await page.locator('#world-catalog-open').click();
    await expect(page.locator('#world-theme')).toHaveValue(id);
  }
  await expect(catalog.locator('option[value="district:verdant-abyss"]')).toHaveCount(1);
  await expect(catalog.locator('option[value="district:vertical-core"]')).toHaveCount(1);
  await expect(catalog.locator('option[value="partner:continuum"]')).toHaveCount(1);
  await catalog.selectOption('builtin:city');
  await page.locator('#world-catalog-favorite').click();
  await expect(page.locator('#world-catalog-favorite')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#world-catalog-filter').selectOption('recent');
  await expect(catalog).toHaveValue('builtin:city');
  await page.locator('#world-catalog-filter').selectOption('all');
  await catalog.selectOption('partner:relay-district');
  await page.locator('#world-catalog-open').click();
  await expect(page.locator('#partner-world-select')).toHaveValue('relay-district');
  await expect(page.locator('#partner-world-import')).toBeFocused();
  await page.locator('#world-catalog-import').click();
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
  await page.reload();
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  await page.keyboard.press('g');
  await page.locator('#world-catalog-filter').selectOption('favorites');
  await expect(catalog).toHaveValue('builtin:city');
  await page.locator('#world-catalog-filter').selectOption('recent');
  await expect(catalog.locator('option').first()).toHaveAttribute('value', 'local:' + id);
  await catalog.selectOption('local:' + id);
  await expect(page.locator('#world-catalog-detail')).toContainText(id);
  await expect(page.locator('#world-catalog-detail')).toContainText('legacy');
  await page.screenshot({ path: info.outputPath('world-library.png') });
  await page.locator('#world-catalog-open').click();
  await expect(page.locator('#local-world-config')).toBeVisible();
  await page.locator('#local-world-cancel').click();
  await page.locator('#local-world-select').selectOption(id);
  await page.locator('#local-world-remove').click();
  await expect(catalog.locator(`option[value="local:${id}"]`)).toHaveCount(0);
  expect(errors).toEqual([]);
});
