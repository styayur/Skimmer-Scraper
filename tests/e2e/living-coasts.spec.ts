import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { atlasIdentity, readAtlas } from '#v2w-mnemosyne/memory';

test('open an edited coast, fly between the lights, take over and return a portable map',async ({page},info)=>{
  test.setTimeout(360_000);
  await page.setViewportSize({width:720,height:352});
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const ready=()=>page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:150_000,polling:150});
  await page.goto('/?seed=8131&theme=v2w015-shipyard&gen=4');
  await ready();
  await page.keyboard.press('g');
  await expect(page.locator('[data-coast]')).toHaveCount(3);
  await expect(page.locator('[data-coast="v2w015-shipyard"]')).toHaveAttribute('aria-pressed','true');
  await page.keyboard.press('u');
  await page.locator('#coast-options summary').click();
  await page.locator('#world-catalog-favorite').click();
  await expect(page.locator('[data-coast="v2w015-shipyard"]')).toHaveAttribute('data-pinned','');
  await page.locator('#coast-options [data-help-section]').click();
  await expect(page.locator('#guide-world')).toBeFocused();
  await expect(page.locator('#guide-world').locator('..')).toContainText('256 KiB');
  await page.keyboard.press('Escape');
  await page.locator('#coast-director').selectOption('0');
  // Portable V2Wpro 0.15 data from evolveCourse(makeAtlas('highport',66107),2).
  // Two passes survived. The failed one should also survive the map round trip.
  const input=await readFile(new URL('../fixtures/wharf-highport-66107.json',import.meta.url));
  const map=readAtlas(JSON.parse(input.toString()));
  await page.locator('#coast-import').setInputFiles({
    name:'coast.json',mimeType:'application/json',buffer:input,
  });
  await page.waitForURL(/theme=v2w015-highport.*atlas=/);
  await ready();
  const before=await page.evaluate(async()=>{
    const h=window.__SKIMMER_SCRAPER__!;
    await h.start();
    return h.advance(.5);
  });
  expect(before.motion.engine).toBe('jielliuq/0.12.0');
  expect(before.continuum).toMatchObject({focus:null,cue:null,emphasis:0,wing:67});
  await page.keyboard.press('u');
  await page.locator('#coast-options summary').click();
  const slot=new URL(page.url()).searchParams.get('atlas')!;
  await expect(page.locator('#coast-summary')).toContainText('#'+slot.slice(0,6));
  await expect(page.locator('#coast-recent')).toHaveValue(slot);
  await expect(page.locator('#coast-pilot')).toBeDisabled();
  await page.locator('#coast-director').selectOption('1');
  await page.locator('#coast-pilot').check();
  await page.keyboard.press('Escape');
  const shown=await page.evaluate(async()=>{
    const h=window.__SKIMMER_SCRAPER__!;
    await h.start();
    return h.advance(1.05);
  });
  expect(shown.continuum?.cue).not.toBeNull();
  expect(shown.horizons?.following).toBe(false);
  expect(shown.worldFingerprint).toBe(before.worldFingerprint);
  await page.screenshot({path:info.outputPath('wharf-aim.png')});
  await page.evaluate(()=>window.__SKIMMER_SCRAPER__!.start());
  await page.keyboard.press('j');
  const guided=await page.evaluate(()=>window.__SKIMMER_SCRAPER__!.advance(2.2));
  await page.keyboard.down('q');
  const manual=await page.evaluate(()=>window.__SKIMMER_SCRAPER__!.advance(.125));
  await page.keyboard.up('q');
  expect(guided.continuum?.focus).not.toBeNull();
  expect(guided.continuum?.emphasis).toBe(1);
  expect(guided.continuum?.cue).toBeNull();
  expect(guided.horizons?.following).toBe(true);
  expect(guided.horizons?.passed).toBeGreaterThan(0);
  expect(manual.horizons?.following).toBe(false);
  expect(manual.worldFingerprint).toEqual(before.worldFingerprint);
  expect(manual.shieldImpacts).toBe(0);
  expect(manual.dynamicStructures).not.toEqual(guided.dynamicStructures);
  await page.screenshot({path:info.outputPath('continuum.png')});
  await page.keyboard.press('u');
  const summary=page.locator('#coast-options summary');
  if(!(await page.locator('#coast-export').isVisible()))await summary.click();
  const download=page.waitForEvent('download');
  await page.locator('#coast-export').click();
  const atlas=readAtlas(JSON.parse(await readFile(await (await download).path(),'utf8')));
  expect(atlasIdentity(atlas)).toBe(atlasIdentity(map));
  expect(atlas.visits.length).toBeGreaterThan(0);
  expect(atlas.archive.filter(f=>f.pilot)).toEqual(map.archive);
  expect(atlas.archive.some(f=>!f.pilot&&f.passed>0)).toBe(true);
  expect(errors).toEqual([]);
});
