import {expect,test} from '@playwright/test';

test('a missed request in open sky leaves the next press available',async ({page})=>{
  await page.goto('/?debug=1&manualClock&theme=celestial-archipelago&gen=4&seed=507816');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
  const phases=await page.evaluate(async ()=>{
    const game=window.__SKIMMER_SCRAPER__!;
    const fly=(t:number,pitch=0,surface:'none'|'capture'='none')=>
      game.advance(t,{input:{pitch,yaw:0,roll:0,boost:true,surface}});
    await fly(1,1);
    await fly(8);
    return [(await fly(.1,0,'capture')).glide.phase,(await fly(4)).glide.phase,
      (await fly(.1,0,'capture')).glide.phase];
  });
  expect(phases).toEqual(['ARMED','FLIGHT','ARMED']);
});

for(const id of ['celestial-archipelago','silk-expanse','luminous-subterra']) {
  test(id + ' flies offline on keyboard and supports four cameras', async ({page},info)=>{
    test.setTimeout(120_000);
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1:)/,r=>{errors.push(r.request().url());return r.abort()});
    await page.setViewportSize({width:960,height:540});
    await page.goto('/?theme='+id+'&gen=4&seed=80190');
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().ready);
    await page.locator('#start-button').click();
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:60_000});
    const advance=(t:number)=>page.evaluate(t=>window.__SKIMMER_SCRAPER__!.advance(t),t);
    await page.keyboard.press('Space');
    const skim=await advance(1);
    expect(skim.motion.engine).toBe('jielliuq/0.6.0-rc.1');
    expect(skim.glide.phase).toBe('GLIDING');
    expect(skim.companions).toHaveLength(3);
    expect(skim.shieldImpacts).toBe(0);
    const cameras=new Set([skim.cameraMode]);
    await page.keyboard.press('Space');
    await page.keyboard.press('c');
    cameras.add((await advance(.25)).cameraMode);
    await page.keyboard.press('c');
    for(const view of ['panorama','wing'] as const){
      await page.keyboard.press('f');
      await page.locator('#camera-mode').selectOption(view);
      await page.keyboard.press('Escape');
      await page.evaluate(()=>{const g=window.__SKIMMER_SCRAPER__!;if(g.snapshot().mode==='paused')g.resume()});
      const state=await advance(.25);
      expect(state.cameraMode).toBe(view);
      cameras.add(state.cameraMode);
    }
    expect(cameras.size).toBe(4);
    const result=await advance(.5);
    expect(result.glide.phase).toBe('FLIGHT');
    expect(result.streaming?.coverageComplete).toBe(true);
    expect(result.streaming?.bvhCount).toBeGreaterThan(0);
    expect(errors).toEqual([]);
    await info.attach(id,{body:await page.screenshot(),contentType:'image/png'});
  });
}
