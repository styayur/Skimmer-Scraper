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
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?debug=1&seed=334458');
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().mode === 'running');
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
  const contact = await page.evaluate(async () => {
    const game = window.__SKIMMER_SCRAPER__!;
    game.pause();
    await game.setPose({ x: 0, y: 3.8, z: 120 }, { pitch: -1 });
    let snapshot = game.snapshot();
    const previousImpacts = snapshot.shieldImpacts;
    game.resume();
    for (let tick = 0; tick < 120 && snapshot.shieldImpacts === previousImpacts; tick++) {
      snapshot = await game.advance(1 / 120);
    }
    game.pause();
    return { ...snapshot, newShieldImpacts: snapshot.shieldImpacts - previousImpacts };
  });
  expect(contact.mode).toBe('running');
  expect(contact.newShieldImpacts).toBeGreaterThan(0);
  expect(contact.surfaceDistance).toBeGreaterThan(3.2);
  await expect(page.locator('#hud')).toHaveAttribute('data-critical', 'true');
  await expect(page.locator('#flight-status')).toHaveText('防护罩已吸收撞击');
  await expect(page.locator('#flight-status')).toBeVisible();
  await info.attach('mobile-shield-contact', {
    body: JSON.stringify(contact, null, 2),
    contentType: 'application/json',
  });
  await page.screenshot({ path: info.outputPath('mobile-shield-contact.png') });
});
