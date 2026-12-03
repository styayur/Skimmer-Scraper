# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: aperture-hud.spec.ts >> mobile settings remain reachable and routine captions do not hide replies or danger
- Location: tests\e2e\aperture-hud.spec.ts:39:1

# Error details

```
Test timeout of 45000ms exceeded.
```

```
Error: locator.check: Test timeout of 45000ms exceeded.
Call log:
  - waiting for locator('#hud-telemetry')
    - locator resolved to <input type="checkbox" id="hud-telemetry"/>
  - attempting click action
    - waiting for element to be visible, enabled and stable
    - element is not visible
  - retrying click action
    - waiting for element to be visible, enabled and stable
    - element is not stable
  - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
    70 × waiting for element to be visible, enabled and stable
       - element is not visible
     - retrying click action
       - waiting 500ms
    - waiting for element to be visible, enabled and stable

```

# Page snapshot

```yaml
- generic [ref=e2]:
  - generic "Skimmer-Scraper 三维飞行视图" [ref=e3]
  - text: SCRAPER
  - region "飞行状态"
  - dialog "飞行设置" [ref=e4]:
    - generic [ref=e5]:
      - heading "飞行设置" [level=2] [ref=e6]
      - button "关闭" [active] [ref=e7] [cursor=pointer]
    - paragraph [ref=e8]: 规则已锁定，返回标题可修改。
    - generic [ref=e9]:
      - generic [ref=e10]:
        - generic [ref=e11]: 玩法
        - combobox "玩法" [disabled] [ref=e12]:
          - option "近距挑战"
          - option "自由飞行" [selected]
      - button "玩法帮助" [ref=e13] [cursor=pointer]: "?"
    - generic [ref=e14]:
      - generic [ref=e15]:
        - generic [ref=e16]: 视角
        - combobox "视角" [ref=e17]:
          - option "追尾" [selected]
          - option "驾驶舱"
      - button "视角帮助" [ref=e18] [cursor=pointer]: "?"
    - generic [ref=e19]:
      - generic [ref=e20]: 飞行界面
      - combobox "飞行界面" [ref=e21]:
        - option "沉浸"
        - option "极简" [selected]
        - option "完整"
    - paragraph [ref=e22]: 危险提示与通讯回复始终可见。随时打开菜单或飞行指南。
    - group [ref=e23]:
      - generic "界面显示偏好" [ref=e24] [cursor=pointer]
    - generic [ref=e25]:
      - generic [ref=e26]:
        - generic [ref=e27]: 伴机数量
        - combobox "伴机数量" [disabled] [ref=e28]:
          - option "关闭"
          - option "1 台"
          - option "2 台"
          - option "3 台" [selected]
      - button "伴机数量帮助" [ref=e29] [cursor=pointer]: "?"
    - group [ref=e30]:
      - generic "高级设置" [ref=e31] [cursor=pointer]
      - option "完整" [selected]
      - option "快速"
      - option "楔形" [selected]
      - option "纵队"
      - option "展开"
      - option "编队跟随" [selected]
      - option "独立跟随"
      - option "1 号领航"
      - option "Precision · 高速精确操控" [selected]
      - option "Classic · 经典操控"
      - option "标准座舱" [selected]
      - option "战斗机座舱"
      - option "滑翔机座舱"
      - option "高位座舱"
      - option "自定义锚点"
      - option "DeepSeek" [selected]
      - option "OpenAI"
      - option "自定义"
      - option "关闭" [selected]
      - option "本机识别"
      - option "DeepSeek"
      - option "关闭" [selected]
      - option "角色电台"
      - option "DeepSeek"
      - option "中文" [selected]
      - option "English"
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test';
  2  | 
  3  | test('immersive HUD preserves flight, independent shortcuts and saved preferences', async ({ page }, info) => {
  4  |   await page.goto('/?seed=334458');
  5  |   await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  6  |   const app = page.locator('#app');
  7  |   await expect(app).toHaveAttribute('data-hud', 'immersive');
  8  |   await page.locator('#start-button').click();
  9  |   await expect(page.locator('#hud')).toBeVisible();
  10 |   await expect(page.locator('.hud-top')).toBeHidden();
  11 |   await expect(page.locator('#companion-status')).toBeHidden();
  12 |   expect((await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot())).companions).toHaveLength(3);
  13 |   const camera = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().cameraMode);
  14 |   await page.keyboard.press('Shift+c');
  15 |   await expect(app).toHaveAttribute('data-subtitles', 'true');
  16 |   expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().cameraMode)).toBe(camera);
  17 |   await page.keyboard.press('Shift+b');
  18 |   await expect(page.locator('#companion-status')).toBeVisible();
  19 |   await page.keyboard.press('Shift+h');
  20 |   await expect(page.locator('.hud-top')).toBeVisible();
  21 |   await expect(page.locator('#help-panel')).toBeHidden();
  22 |   await page.keyboard.press('c');
  23 |   expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().cameraMode)).not.toBe(camera);
  24 |   await page.keyboard.press('Shift+b');
  25 |   await page.keyboard.press('Shift+h');
  26 |   await page.screenshot({ path: info.outputPath('immersive.png') });
  27 |   await page.keyboard.press('f');
  28 |   await page.locator('#hud-preset').selectOption('full');
  29 |   await expect(page.locator('#hud-subtitles')).toBeChecked();
  30 |   await expect(page.locator('#hud-companions')).toBeChecked();
  31 |   await expect(page.locator('#hud-telemetry')).toBeChecked();
  32 |   await page.keyboard.press('Escape');
  33 |   await page.screenshot({ path: info.outputPath('full.png') });
  34 |   await page.reload();
  35 |   await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  36 |   await expect(app).toHaveAttribute('data-hud', 'full');
  37 | });
  38 | 
  39 | test('mobile settings remain reachable and routine captions do not hide replies or danger', async ({ page }, info) => {
  40 |   await page.setViewportSize({ width: 390, height: 844 });
  41 |   await page.goto('/?seed=334458');
  42 |   await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  43 |   await page.locator('#start-button').click();
  44 |   await page.keyboard.press('f');
  45 |   await page.locator('#hud-preset').selectOption('minimal');
> 46 |   await page.locator('#hud-telemetry').check();
     |                                        ^ Error: locator.check: Test timeout of 45000ms exceeded.
  47 |   await page.screenshot({ path: info.outputPath('mobile-settings.png') });
  48 |   await page.keyboard.press('Escape');
  49 |   await page.evaluate(() => {
  50 |     const caption = document.getElementById('radio-subtitle')!;
  51 |     caption.hidden = false;
  52 |     caption.textContent = 'Routine broadcast';
  53 |     caption.dataset.priority = 'notice';
  54 |   });
  55 |   await expect(page.locator('#radio-subtitle')).toBeHidden();
  56 |   for (const priority of ['reply', 'risk']) {
  57 |     await page.evaluate(value => {
  58 |       document.getElementById('radio-subtitle')!.dataset.priority = value;
  59 |     }, priority);
  60 |     await expect(page.locator('#radio-subtitle')).toBeVisible();
  61 |   }
  62 |   await page.evaluate(() => {
  63 |     document.getElementById('hud')!.dataset.critical = 'true';
  64 |     document.getElementById('flight-status')!.textContent = 'Shield contact';
  65 |   });
  66 |   await expect(page.locator('#flight-status')).toBeVisible();
  67 | });
  68 | 
```