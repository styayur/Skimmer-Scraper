import { expect, test } from '@playwright/test';

test('coast flight follows the channel, passes between the lights and returns control on yaw', async ({page}) => {
  test.setTimeout(240_000);
  await page.setViewportSize({width:720,height:352});
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error') errors.push(message.text())});
  await page.goto('/?theme=v2w014-shipyard&seed=8131&gen=4&debug=1');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready,null,{timeout:150_000});
  const {guided,manual}=await page.evaluate(async()=>{
    const pilot=window.__SKIMMER_SCRAPER__!;
    await pilot.start();
    const input={pitch:0,roll:0,yaw:0,boost:false};
    const guided=await pilot.advance(2.2,{input:{...input,migrate:true}});
    const manual=await pilot.advance(.1,{input:{...input,yaw:.2}});
    return {guided,manual};
  });
  expect(guided.motion.engine).toBe('jielliuq/0.11.0');
  expect(guided.horizons).toMatchObject({following:true,crossed:1,passed:1,total:16});
  expect(guided.dynamicStructures).toHaveLength(3);
  expect(guided.streaming?.coverageComplete).toBe(true);
  expect(guided.streaming?.activeChunks).toBe(guided.streaming?.bvhCount);
  expect(guided.shieldImpacts).toBe(0);
  expect(manual.horizons?.following).toBe(false);
  expect(manual.dynamicStructures).not.toEqual(guided.dynamicStructures);
  await expect(page.locator('#channel-guide')).toBeVisible();
  expect(errors).toEqual([]);
});
