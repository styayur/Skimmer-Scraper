# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: world-catalog.spec.ts >> world catalog preserves favorites, visits and local import management across reloads
- Location: ..\..\Skimmer-Scraper\tests\e2e\world-catalog.spec.ts:4:1

# Error details

```
Error: expect(locator).toHaveValue(expected) failed

Locator: locator('#world-catalog-select').locator('option').first()
Expected: "local:f081067586fa34c8cc796153bfedaf872061454f9ef54f0e1660d0c104b5a4d4"
Error: Not an input element

Call log:
  - Expect "toHaveValue" locator('#world-catalog-select').locator('option').first() with timeout 10000ms
  - waiting for locator('#world-catalog-select').locator('option').first()

```

# Page snapshot

```yaml
- generic [ref=f1e2]:
  - generic "Skimmer-Scraper 三维飞行视图" [ref=f1e3]
  - region "SKIMMER SCRAPER":
    - generic:
      - heading "SKIMMER SCRAPER" [level=1]:
        - generic: SKIMMER
        - generic: SCRAPER SCRAPER
      - button "开始游戏" [ref=f1e4] [cursor=pointer]
      - link "游戏教程" [ref=f1e6] [cursor=pointer]:
        - /url: "#help-panel"
  - dialog "世界" [ref=f1e7]:
    - generic [ref=f1e8]:
      - heading "世界" [level=2] [ref=f1e10]
      - button "关闭世界设置" [active] [ref=f1e11] [cursor=pointer]: 关闭
    - region "世界资源库" [ref=f1e12]:
      - generic [ref=f1e13]:
        - generic [ref=f1e14]: 世界资源库
        - combobox "世界资源库" [ref=f1e15]:
          - option "全部世界"
          - option "收藏"
          - option "最近访问" [selected]
      - listbox "世界" [ref=f1e16]:
        - option "catalog-arches · 本机保存" [ref=f1e17]
        - option "★ 樱色巨城 · 内置" [selected] [ref=f1e18]
      - status [ref=f1e19]: 在本机生成。可在下方选择世界与种子，再进入飞行。
      - generic [ref=f1e20]:
        - button "查看并选择" [ref=f1e21] [cursor=pointer]
        - button "收藏" [pressed] [ref=f1e22] [cursor=pointer]
        - button "导入本机 GLB" [ref=f1e23] [cursor=pointer]
    - region "本地 GLB 世界" [ref=f1e24]:
      - generic [ref=f1e25]:
        - paragraph [ref=f1e26]: 当前世界 · catalog-arches
        - generic [ref=f1e27]:
          - button "生成新变体" [ref=f1e28] [cursor=pointer]
          - button "保留当前世界" [ref=f1e29] [cursor=pointer]
          - button "下载精确布局" [ref=f1e30] [cursor=pointer]
          - button "下载玩家试飞诊断" [disabled] [ref=f1e31]
        - generic [ref=f1e32]:
          - generic [ref=f1e33]:
            - checkbox "显示碰撞层" [ref=f1e34]
            - text: 显示碰撞层
          - button "返回程序城市" [ref=f1e35] [cursor=pointer]
      - group [ref=f1e36]:
        - generic "V2Wpro 合作世界" [ref=f1e37] [cursor=pointer]
        - option "中继城区" [selected]
        - option "贴面飞行甲板"
        - option "道岔区 · 有限城区"
        - option "动能之城"
      - group [ref=f1e38]:
        - generic "本地 GLB 世界" [ref=f1e39] [cursor=pointer]
        - option "catalog-arches · 3 KB" [selected]
    - generic [ref=f1e40]:
      - generic [ref=f1e41]:
        - generic [ref=f1e42]: 世界主题
        - combobox "世界主题" [ref=f1e43]:
          - option "樱色巨城" [selected]
          - option "Kinetic City · 动能之城"
          - option "Dragonspine · 龙脊幻境"
          - option "WorldForge · 层岩回廊"
      - generic [ref=f1e44]:
        - checkbox "城市生成式空中通道（实验）" [ref=f1e45]
        - text: 城市生成式空中通道（实验）
      - generic [ref=f1e46]:
        - generic [ref=f1e47]:
          - generic [ref=f1e48]: 输入种子
          - textbox "输入种子" [ref=f1e49]: glb-world:WzEsImYwODEwNjc1ODZmYTM0YzhjYzc5NjE1M2JmZWRhZjg3MjA2MTQ1NGY5ZWY1NGYwZTE2NjBkMGMxMDRiNWE0ZDQiLDMxNTY3NTMxODIseyJzY2FsZSI6MSwieWF3IjowLCJ1cCI6InkiLCJzcGF3bllhdyI6MCwic3Bhd24iOm51bGx9XQ
        - button "种子帮助" [ref=f1e50] [cursor=pointer]: "?"
      - button "复制种子" [ref=f1e52] [cursor=pointer]
      - button "使用种子" [ref=f1e54] [cursor=pointer]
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
  38 |   await expect(catalog).toHaveValue('builtin:city');
  39 |   await page.locator('#world-catalog-filter').selectOption('recent');
> 40 |   await expect(catalog.locator('option').first()).toHaveValue('local:' + id);
     |                                                   ^ Error: expect(locator).toHaveValue(expected) failed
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