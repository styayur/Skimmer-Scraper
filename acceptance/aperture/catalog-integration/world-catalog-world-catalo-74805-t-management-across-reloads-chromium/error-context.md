# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: world-catalog.spec.ts >> world catalog preserves favorites, visits and local import management across reloads
- Location: tests\e2e\world-catalog.spec.ts:4:1

# Error details

```
Error: expect(locator).toHaveValue(expected) failed

Locator:  locator('#world-catalog-select')
Expected: "builtin:city"
Received: ""
Timeout:  10000ms

Call log:
  - Expect "toHaveValue" locator('#world-catalog-select') with timeout 10000ms
  - waiting for locator('#world-catalog-select')
    23 × locator resolved to <select size="5" aria-label="世界" id="world-catalog-select" data-i18n-aria-label="ui.world">…</select>
       - unexpected value ""

```

```yaml
- listbox "世界":
  - option "★ 樱色巨城 · 内置"
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test';
  2  | import { createWorldFixture } from '../fixtures/worldGlb';
  3  | 
  4  | test('world catalog preserves favorites, visits and local import management across reloads', async ({ page }, info) => {
  5  |   test.setTimeout(120_000);
  6  |   const errors: string[] = [];
  7  |   page.on('pageerror', error => errors.push(error.message));
  8  |   await page.goto('/?seed=334458');
  9  |   await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  10 |   await page.keyboard.press('g');
  11 |   const catalog = page.locator('#world-catalog-select');
  12 |   await expect(catalog.locator('option')).toHaveCount(7);
  13 |   await catalog.selectOption('builtin:city');
  14 |   await page.locator('#world-catalog-favorite').click();
  15 |   await expect(page.locator('#world-catalog-favorite')).toHaveAttribute('aria-pressed', 'true');
  16 |   await page.locator('#world-catalog-filter').selectOption('recent');
  17 |   await expect(catalog).toHaveValue('builtin:city');
  18 |   await page.locator('#world-catalog-filter').selectOption('all');
  19 |   await catalog.selectOption('partner:relay-district');
  20 |   await page.locator('#world-catalog-open').click();
  21 |   await expect(page.locator('#partner-world-select')).toHaveValue('relay-district');
  22 |   await expect(page.locator('#partner-world-import')).toBeFocused();
  23 |   await page.locator('#world-catalog-import').click();
  24 |   await page.locator('#local-world-file').setInputFiles({
  25 |     name: 'catalog-arches.glb', mimeType: 'model/gltf-binary', buffer: createWorldFixture('arches'),
  26 |   });
  27 |   await page.locator('#local-world-analyze').click();
  28 |   await expect(page.locator('#local-world-config')).toBeVisible();
  29 |   await page.locator('#local-world-save').check();
  30 |   await page.locator('#local-world-apply').click();
  31 |   await expect.poll(async () => page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld?.manifest.name))
  32 |     .toBe('catalog-arches');
  33 |   const id = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld!.manifest.id);
  34 |   await page.reload();
  35 |   await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  36 |   await page.keyboard.press('g');
  37 |   await page.locator('#world-catalog-filter').selectOption('favorites');
> 38 |   await expect(catalog).toHaveValue('builtin:city');
     |                         ^ Error: expect(locator).toHaveValue(expected) failed
  39 |   await page.locator('#world-catalog-filter').selectOption('recent');
  40 |   await expect(catalog.locator('option').first()).toHaveValue('local:' + id);
  41 |   await catalog.selectOption('local:' + id);
  42 |   await expect(page.locator('#world-catalog-detail')).toContainText(id);
  43 |   await expect(page.locator('#world-catalog-detail')).toContainText('legacy');
  44 |   await page.screenshot({ path: info.outputPath('world-library.png') });
  45 |   await page.locator('#world-catalog-open').click();
  46 |   await expect(page.locator('#local-world-config')).toBeVisible();
  47 |   await page.locator('#local-world-cancel').click();
  48 |   await page.locator('#local-world-select').selectOption(id);
  49 |   await page.locator('#local-world-remove').click();
  50 |   await expect(catalog.locator(`option[value="local:${id}"]`)).toHaveCount(0);
  51 |   expect(errors).toEqual([]);
  52 | });
  53 | 
```