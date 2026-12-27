import {expect,test} from '@playwright/test';

test('local flight review pauses, checks the recorded segment and releases its worker',async({page})=>{
  test.setTimeout(150_000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,350))});
  const workers= new Set<string>();
  page.on('worker',w=>{
    workers.add(w.url());
    w.on('close',()=>workers.delete(w.url()));
  });
  await page.goto('/?theme=v2w013-snowmelt&autostart=1&seed=8131&gen=4');
  await page.waitForFunction(()=>{
    const s=window.__SKIMMER_SCRAPER__?.snapshot();
    return s?.mode==='running'&&s.runTime>.6&&s.streaming?.coverageComplete&&!s.buffering;
  },null,{timeout:95_000});
  await page.keyboard.press('i');
  const panel=page.locator('#tidal-study');
  await expect(panel).toHaveAttribute('data-result','clear',{timeout:30_000});
  const at=await page.evaluate(()=>window.__SKIMMER_SCRAPER__!.snapshot());
  expect(at.mode).toBe('paused');
  expect(at.motion.engine).toBe('jielliuq/0.10.0-dev.2');
  expect(at.streaming?.bvhCount).toBe(at.streaming?.activeChunks);
  await expect(panel.locator('a')).toHaveCount(0);
  await expect.poll(()=>[...workers].filter(name=>name.includes('tidalStudy.worker'))).toHaveLength(0);
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await page.waitForFunction(t=>{
    const s=window.__SKIMMER_SCRAPER__?.snapshot();
    return s?.mode==='running'&&s.runTime>t;
  },at.runTime);
  await page.keyboard.press('i');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect.poll(()=>[...workers].filter(name=>name.includes('tidalStudy.worker'))).toHaveLength(0);
  await page.keyboard.press('p');
  await expect(page.locator('html')).toHaveAttribute('data-photo','tidal');
  await page.keyboard.press('j');
  await expect(page.locator('html')).toHaveAttribute('data-review-tick',/^[1-9][0-9]*$/);
  await page.keyboard.press('p');
  await expect(page.locator('html')).not.toHaveAttribute('data-photo','tidal');
  expect(errors).toEqual([]);
});
