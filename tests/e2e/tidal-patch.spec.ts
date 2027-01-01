import {readFile} from 'node:fs/promises';
import {expect,test} from '@playwright/test';
import {createWorldFixture} from '../fixtures/worldGlb';

test.use({viewport:{width:784,height:442},deviceScaleFactor:.6});
test('a Tidal retry and rollback keep a saved local GLB in the library without reopening it',async({page})=>{
  test.setTimeout(420_000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  const ready=()=>page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{polling:200,timeout:120_000});
  const snapshot=()=>page.evaluate(()=>window.__SKIMMER_SCRAPER__!.snapshot());
  const visit=()=>page.evaluate(()=>sessionStorage.getItem('skimmer-scraper.imported-visit.v1'));
  const openPatch=async()=>{
    if(!await page.locator('#advanced-panel').isVisible())await page.keyboard.press('u');
    if(!await page.locator('#tidal-import').isVisible())await page.locator('#coast-options summary').click();
  };
  const change=async(id:string)=>{
    await Promise.all([page.waitForEvent('domcontentloaded'),page.locator(id).click()]);
    await ready();
  };
  // Match the imported patch's exact query. Each navigation changes only
  // the fragment, so a stale reload hint could restore an unrelated GLB.
  await page.goto('/?theme=v2w013-snowmelt&gen=4&seed=8131');
  await ready();
  const before=await snapshot();
  await page.keyboard.press('u');
  await page.locator('#local-world-library > summary').click();
  await page.locator('#local-world-file').setInputFiles({
    name:'saved-arches.glb',mimeType:'model/gltf-binary',buffer:createWorldFixture('arches'),
  });
  await page.locator('#local-world-analyze').click();
  await page.locator('#local-world-save').check();
  await page.locator('#local-world-apply').click();
  await expect.poll(async()=>(await snapshot()).localWorld?.manifest.name,{timeout:45_000}).toBe('saved-arches');
  const saved=(await snapshot()).localWorld!.manifest.id;
  await expect.poll(visit).not.toBeNull();
  await openPatch();
  await page.locator('#tidal-import').setInputFiles('acceptance/continuum/tidal/snowmelt-original-repair.json');
  await change('#tidal-retry');
  expect(new URL(page.url()).hash).toMatch(/^#repair=/);
  expect(await visit()).toBeNull();
  const after=await snapshot();
  expect(after.localWorld).toBeNull();
  expect(after.worldFingerprint).not.toEqual(before.worldFingerprint);
  await openPatch();
  await change('#tidal-original');
  expect(new URL(page.url()).hash).toBe('');
  const restored=await snapshot();
  expect(restored.localWorld).toBeNull();
  expect(restored.worldFingerprint).toEqual(before.worldFingerprint);
  await page.keyboard.press('g');
  await expect(page.locator('[data-world-id="local:'+saved+'"]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('opt-in Tidal fit warns about changed vegetation and exports only the local edits',async({page})=>{
  test.setTimeout(300_000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  const root='acceptance/continuum/tidal/';
  await page.goto('/?theme=v2w013-snowmelt&gen=4&seed=8131');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{polling:200,timeout:120_000});
  await page.keyboard.press('u');
  await page.locator('#coast-options summary').click();
  await expect(page.locator('#tidal-files')).toBeHidden();
  await page.locator('#tidal-compare').click();
  await page.locator('#tidal-files').setInputFiles([root+'snowmelt-original-flight.json',
    root+'calibration/snowmelt-left-simulated-flight.json',root+'calibration/snowmelt-right-simulated-flight.json']);
  await page.locator('#tidal-solve').click();
  const evaluation=page.locator('#tidal-evaluation'),retry=page.locator('#tidal-sample-retry');
  await expect(retry).toBeVisible({timeout:65_000});
  await expect(evaluation).toContainText('144');
  await expect(evaluation).toContainText('植被');
  const target=new URL((await retry.getAttribute('href'))!);
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#tidal-save').click()]);
  const plan=JSON.parse(await readFile(await file.path(),'utf8'));
  expect(plan).toEqual(JSON.parse(new URLSearchParams(target.hash.slice(1)).get('repair')!));
  expect(plan).toMatchObject({format:'v2w-tidal-repair/2',seed:8131,opening:0});
  expect(plan).not.toHaveProperty('positions');
  await page.locator('#tidal-margin').selectOption('preserve');
  await expect(retry).toBeHidden();
  await expect(page.locator('#tidal-save')).toBeHidden();
  await page.locator('#tidal-solve').click();
  await expect(retry).toBeVisible({timeout:65_000});
  await expect(evaluation).not.toContainText('植被');
  await page.locator('#tidal-files').setInputFiles([root+'snowmelt-original-flight.json',root+'snowmelt-revised-flight.json']);
  await page.locator('#tidal-solve').click();
  await expect(evaluation).toContainText('原始 K',{timeout:65_000});
  await expect(retry).toBeHidden();
  expect(errors).toEqual([]);
});
