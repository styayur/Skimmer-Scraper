import { expect, test } from '@playwright/test';

test('immersive HUD preserves flight, independent shortcuts and saved preferences', async ({ page }, info) => {
  test.setTimeout(90_000);
  await page.goto('/?seed=334458');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  const app = page.locator('#app');
  await expect(app).toHaveAttribute('data-hud', 'immersive');
  await page.locator('#start-button').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('.hud-top')).toBeHidden();
  await expect(page.locator('#companion-status')).toBeHidden();
  expect((await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot())).companions).toHaveLength(3);
  const camera = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().cameraMode);
  await page.keyboard.press('Shift+c');
  await expect(app).toHaveAttribute('data-subtitles', 'true');
  expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().cameraMode)).toBe(camera);
  await page.keyboard.press('Shift+b');
  await expect(page.locator('#companion-status')).toBeVisible();
  await page.keyboard.press('Shift+h');
  await expect(page.locator('.hud-top')).toBeVisible();
  await expect(page.locator('#help-panel')).toBeHidden();
  await page.keyboard.press('c');
  expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().cameraMode)).not.toBe(camera);
  await page.keyboard.press('Shift+b');
  await page.keyboard.press('Shift+h');
  await page.screenshot({ path: info.outputPath('immersive.png') });
  await page.keyboard.press('f');
  await page.locator('#hud-preset').selectOption('full');
  await expect(page.locator('#hud-subtitles')).toBeChecked();
  await expect(page.locator('#hud-companions')).toBeChecked();
  await expect(page.locator('#hud-telemetry')).toBeChecked();
  await page.keyboard.press('Escape');
  await page.screenshot({ path: info.outputPath('full.png') });
  await page.reload();
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  await expect(app).toHaveAttribute('data-hud', 'full');
});

test('mobile settings remain reachable and routine captions do not hide replies or danger', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?seed=334458');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  await page.locator('#start-button').click();
  await page.keyboard.press('f');
  await page.locator('#hud-preset').selectOption('minimal');
  await page.locator('details').filter({ has: page.locator('#hud-telemetry') }).locator(':scope > summary').click();
  await page.locator('#hud-telemetry').check();
  await page.screenshot({ path: info.outputPath('mobile-settings.png') });
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const caption = document.getElementById('radio-subtitle')!;
    caption.hidden = false;
    caption.textContent = 'Routine broadcast';
    caption.dataset.priority = 'notice';
  });
  await expect(page.locator('#radio-subtitle')).toBeHidden();
  for (const priority of ['reply', 'risk']) {
    await page.evaluate(value => {
      document.getElementById('radio-subtitle')!.dataset.priority = value;
    }, priority);
    await expect(page.locator('#radio-subtitle')).toBeVisible();
  }
  await page.evaluate(() => {
    document.getElementById('hud')!.dataset.critical = 'true';
    document.getElementById('flight-status')!.textContent = 'Shield contact';
  });
  await expect(page.locator('#flight-status')).toBeVisible();
});
