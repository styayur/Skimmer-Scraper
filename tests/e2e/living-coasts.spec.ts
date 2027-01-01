import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { atlasIdentity, readAtlas, reviseAtlas } from '#v2w-mnemosyne/memory';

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

test('cancel an unfinished shore survey or open its reversible copy',async({page})=>{
  test.setTimeout(240_000);
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  const ready=()=>page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:120_000});
  await page.goto('/?seed=8207&theme=v2w015-strait&gen=4');
  await ready();
  await page.keyboard.press('u');
  await page.locator('#coast-options summary').click();
  const vary=page.locator('#coast-vary');
  // Hide the panel in the same task, before the worker can answer.
  const cancelled=await vary.evaluate(button=>{
    if(!(button instanceof HTMLButtonElement))throw Error("Expected a button");
    button.click();
    const running=button.getAttribute('aria-busy');
    document.getElementById('advanced-close')!.click();
    return [running,button.getAttribute('aria-busy')];
  });
  expect(cancelled).toEqual(['true',null]);
  await page.keyboard.press('u');
  if(!await vary.isVisible())await page.locator('#coast-options summary').click();
  await expect(vary).toBeEnabled();
  await vary.click();
  await page.waitForURL(/theme=v2w015-strait.*atlas=/);
  await ready();
  const slot=new URL(page.url()).searchParams.get('atlas');
  const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('skimmer-scraper.continuum.v1')??'[]'));
  expect(rows).toHaveLength(2);
  expect(rows[0].id).toBe(slot);
  expect(rows[1].id).toBe('strait-8207');
  const branch=readAtlas(rows[0].atlas),source=readAtlas(rows[1].atlas);
  expect(branch.styles).toHaveLength(source.styles.length+1);
  expect(atlasIdentity(reviseAtlas(branch,{kind:'undo'}))).toEqual(atlasIdentity(source));
  expect(errors).toEqual([]);
});
