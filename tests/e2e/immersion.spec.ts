import { expect, test } from '@playwright/test';

test('Space captures a city avenue, releases and the outbound sails reveal Kinetic City', async ({page}) => {
  test.setTimeout(150_000);
  await page.goto('/?seed=334458&gen=4&autostart=1');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
  await page.evaluate(async()=>{
    const game=window.__SKIMMER_SCRAPER__!;
    game.pause();
    await game.setPose({x:0,y:24,z:120},{yaw:0,pitch:-.015,roll:0});
    game.resume();
  });
  await page.keyboard.press('Space');
  const glide=await page.evaluate(async()=>{
    const game=window.__SKIMMER_SCRAPER__!;
    const s=await game.advance(1.6);
    return [s.glide.phase,s.glide.route?.clearSeconds,s.shieldImpacts];
  });
  expect(glide[0]).toBe('GLIDING');
  expect(glide[1]).toBeGreaterThan(.3);
  expect(glide[2]).toBe(0);
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__!.snapshot().glide.phase==='FLIGHT');
  await page.evaluate(async()=>{
    const game=window.__SKIMMER_SCRAPER__!;
    game.pause();
    const f=game.snapshot().fork!;
    await game.setPose({x:f.x-33,y:f.y,z:f.z+85},{yaw:0,pitch:0,roll:0});
    game.resume();
  });
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__!.snapshot().journey.crossings===1,null,{timeout:90_000});
  const s=await page.evaluate(()=>window.__SKIMMER_SCRAPER__!.snapshot());
  expect(s.theme).toBe('kinetic-city');
  expect(s.mode).toBe('running');
  expect(s.shieldImpacts).toBe(0);
});
