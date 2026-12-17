import { test, expect } from '@playwright/test';

test('fly the submerged arch, rise with a flock, examine a saved sighting and accept a crossing',async({page},info)=>{
  test.setTimeout(180_000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(/shader error|INVALID_OPERATION/i.test(m.text()))errors.push(m.text());});
  await page.setViewportSize({width:1024,height:576});
  await page.goto('/?debug=1&seed=334458&gen=4&theme=celestial-archipelago');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
  const flight=await page.evaluate(async()=>{
    const g=window.__SKIMMER_SCRAPER__!;
    await g.start();g.pause();
    await g.setPose({x:92,y:-523,z:-402},{pitch:0,yaw:0,roll:0});
    g.resume();
    const input={pitch:0,yaw:0,roll:0,boost:false};
    const low=await g.advance(2.8,{input});
    await g.advance(.92,{input:{...input,pitch:.87}});
    const high=await g.advance(1.12,{input});
    return {low:low.migration,position:low.position,high:high.migration,shield:high.shieldImpacts};
  });
  expect(flight.shield).toBe(0);
  expect(flight.low.flock?.habitat).toBe(0);
  expect(flight.position.z).toBeLessThan(-565);
  expect(flight.high.branch).toBe('climb');
  expect(flight.high.destination).toBeTruthy();
  await expect(page.locator('#join-flock')).toBeVisible();
  await page.screenshot({path:info.outputPath('discovery.png')});
  await page.keyboard.press('g');
  await page.locator('#atlas-toggle').click();
  await expect(page.locator('#atlas-count')).toHaveText('1 / 54');
  await expect(page.locator('.atlas-skies button')).toHaveCount(9);
  await expect(page.locator('.pilot-chart canvas')).toBeVisible();
  await page.locator('#pin-mark').click();
  await expect(page.locator('#pin-mark')).toHaveAttribute('aria-pressed','true');
  await page.locator('.atlas-region button').click();
  await expect(page.locator('#flyway-atlas p').first()).toContainText('334458');
  await page.locator('#pin-mark').click();
  await page.setViewportSize({width:1440,height:1000});
  await page.locator('#world-panel').evaluate(p=>p.scrollTop=0);
  await page.screenshot({path:info.outputPath('atlas.png')});
  await page.keyboard.press('Escape');
  await expect(page.locator('#bearing')).toBeVisible();
  const end=await page.evaluate(async()=>{
    const g=window.__SKIMMER_SCRAPER__!;
    const s=await g.advance(4.2,{input:{pitch:0,yaw:0,roll:0,boost:false,migrate:true}});
    g.pause();
    return {world:s.theme,count:s.journey.crossings,flock:s.migration.flock,shield:s.shieldImpacts};
  });
  expect(end).toMatchObject({world:flight.high.destination,count:1,shield:0});
  expect(end.flock).toBeFalsy();
  await page.reload();
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
  await page.keyboard.press('g');
  await expect(page.locator('#atlas-count')).toHaveText('1 / 54');
  await page.setViewportSize({width:375,height:690});
  await page.locator('#atlas-toggle').click();
  await expect(page.locator('.atlas-region button')).toHaveCount(1);
  expect(await page.locator('#world-panel').evaluate(p=>p.scrollWidth<=p.clientWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('atlas-mobile.png')});
  expect(errors).toEqual([]);
});

test('the southward survey keeps its colour through the cockpit bloom pass',async({page},info)=>{
  test.setTimeout(150_000);
  const {checkFrame}=await import(new URL('../../scripts/qualification/visible-frame.mjs',import.meta.url).href);
  await page.setViewportSize({width:960,height:540});
  await page.goto('/?seed=334458&gen=4&debug=1&spans=1&visual=mesh&theme=celestial-archipelago');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
  await page.evaluate(()=>{
    const g=window.__SKIMMER_SCRAPER__!;
    g.pause();
    g.setCameraMode('cockpit');
  });
  await page.addStyleTag({content:'#app > :not(#game-canvas) {visibility:hidden !important}'});
  // The order matters. Start at the causeway and retain the same survey LODs
  // on the way back from below. Both GPU and software paths had black frames.
  const poses=[
    [112.30438801640048,109.65882197162136,192.5,-.06],
    [112.30438801640048,1110,192.5,-1.37],[110,-110,185,1.04],
    [0,620,446,-.76],[1,620,446,-.76],[0,621,446,-.76],
    [0,602.234008318414,428.42273827724773,-.25],
  ];
  for(const [i,pose] of poses.entries()){
    await page.evaluate(async([x,y,z,pitch])=>{
      await window.__SKIMMER_SCRAPER__!.setPose({x,y,z},{pitch,yaw:0,roll:0});
      await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
    },pose);
    const file='cockpit-'+i+'.jpg';
    const image=await page.screenshot({path:info.outputPath(file),quality:86});
    await checkFrame(page,image,file);
  }
});

test('one invalid HDR sample cannot black out the rest of the frame',async({page},info)=>{
  const {checkFrame}=await import(new URL('../../scripts/qualification/visible-frame.mjs',import.meta.url).href);
  // The exact sliver sampled by a rasterizer varies with the GPU. Inject a
  // single bad sample at extraction, before the real bloom shaders run.
  await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype;
    const load=proto.shaderSource;
    proto.shaderSource=function(shader,source){
      const fetch='vec4 texel = texture2D( tDiffuse, vUv );';
      if(source.includes('uniform float luminosityThreshold;') && source.includes(fetch)){
        source=source.replace(fetch,fetch+`
          if(all(equal(ivec2(gl_FragCoord.xy),ivec2(240,135)))){
            texel=vec4(uintBitsToFloat(0x7fc00000u));
          }`);
        document.documentElement.dataset.hdrProbe='active';
      }
      return load.call(this,shader,source);
    };
  });
  await page.setViewportSize({width:960,height:540});
  await page.goto('/?seed=334458&gen=4&debug=1&theme=celestial-archipelago');
  await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running');
  await expect(page.locator('html')).toHaveAttribute('data-hdr-probe','active');
  await page.addStyleTag({content:'#app > :not(#game-canvas) {visibility:hidden !important}'});
  const image=await page.screenshot({path:info.outputPath('injected.jpg'),quality:86});
  await checkFrame(page,image,'synthetic non-finite HDR sample');
});
