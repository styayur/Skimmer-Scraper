import { expect, test } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { geography, type RouteWorld } from '../../src/world/spatialTopology';

test.describe.configure({mode:'parallel'});
const output=process.env.SKIMMER_SPATIAL_REPORT;
for(const world of Object.keys(geography) as RouteWorld[]){
  test(world+' · low, high, underside, perimeter, tile crossing, sustained contact and passage',async({page},info)=>{
    test.setTimeout(240_000);
    const district=world==='vertical-core'||world==='verdant-abyss';
    const errors:string[]=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.setViewportSize({width:880,height:495});
    await page.goto('/?seed=334458&gen=4&debug=1&spans=1&visual=mesh&'+(district?'district=':'theme=')+world);
    await page.waitForFunction(()=>window.__SKIMMER_SCRAPER__?.snapshot().mode==='running',null,{timeout:90000});
    const build=await page.evaluate(async()=>fetch('./build-info.json').then(r=>r.json()));
    const flight=await page.evaluate(async()=>{
      const g=window.__SKIMMER_SCRAPER__!;
      await g.start();
      const start=g.snapshot();
      const samples=[];
      const neutral={pitch:0,roll:0,yaw:0,boost:false};
      for(let i=0;i<18;i++){
        const s=await g.advance(.2,{input:{...neutral,surface:i?'none':'capture'}});
        samples.push({t:s.runTime,position:s.position,phase:s.glide.phase,distance:s.surfaceDistance,
          shield:s.shieldImpacts,locked:s.surfaceLocked,buffering:s.buffering,flock:s.migration.flock});
      }
      g.pause();
      return {world:start.theme,spawn:start.position,samples};
    });
    expect(flight.world).toBe(world);
    const checks=await page.evaluate(async({world,district,p})=>{
      const g=window.__SKIMMER_SCRAPER__!;
      const frame=()=>new Promise<void>(r=>requestAnimationFrame(()=>r()));
      const inspect=async(x:number,y:number,z:number,pitch:number,yaw=0)=>{
        const s=await g.setPose({x,y,z},{pitch,yaw,roll:0});
        await frame();await frame();
        const snap=g.snapshot();
        return {x,y,z,pitch,yaw,buffering:s.buffering,triangles:snap.render.triangles,eye:snap.cameraPosition};
      };
      const low=await inspect(p.x,p.y,p.z,-.06);
      const high=await inspect(p.x,1110,p.z,-1.37);
      // Find the lower skin independently from below, then look back toward
      // the physical overhang in the same cell from navigable space.
      const below=g.surface({x:p.x,y:-620,z:p.z},1080);
      const under:Record<string,number[]>={
        'vertical-core':[0,-123,231],'verdant-abyss':[0,96,475],
        'celestial-archipelago':[110,-110,185],'silk-expanse':[110,48,182],
        'luminous-subterra':[110,62,182],dragonspine:[0,-152,-112],
        worldforge:[12,40,24],city:[0,19,109],'kinetic-city':[p.x,52,p.z-12],
      };
      const [x,y,z]=under[world];
      const underside=await inspect(x,y,z,world==='vertical-core' ? .39 : world==='kinetic-city' ? .52 : 1.04);
      const perimeter=[];
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2;
        const d=district?950:446;
        const b=await inspect(Math.round(d*Math.sin(a)),620,Math.round(d*Math.cos(a)),-.76,a);
        const bed=g.surface({x:b.x,y:-610,z:b.z},1800);
        perimeter.push({...b,bed:bed?.point});
      }
      await g.start();
      g.pause();
      // A real fixed-step pass across z=0, outside the authored footprint
      // for packages. The altitude never crosses the inversion threshold.
      const edgeX=district?780:p.x;
      await g.setPose({x:edgeX,y:740,z:30},{pitch:0,roll:0,yaw:0});
      g.resume();
      const edge=await g.advance(1.2,{input:{pitch:0,yaw:0,roll:0,boost:false}});
      g.pause();
      const f=edge.fork!;
      // Select a physically clear line in either half of the aperture.
      await g.setPose({x:f.x,y:f.y,z:f.z+16},{pitch:0,yaw:0,roll:0});
      let approach:{x:number;y:number;z:number;expected:string}|undefined;
      for(const u of [-.23,.23,-.43,.43,-.64,.64])for(const v of [0,.32,-.32]){
        const x=f.x+u*f.rx,y=f.y+v*f.ry;
        if(!approach&&Array.from({length:12},(_,i)=>i*2-3).every(d=>!g.surface({x,y,z:f.z+d},5)))
          approach={x,y,z:f.z+16,expected:f.destinations[u<0?0:1]};
      }
      if(!approach)throw Error('No flyable aperture');
      await g.setPose(approach,{pitch:0,yaw:0,roll:0});
      g.resume();
      const end=await g.advance(5.2,{input:{pitch:0,yaw:0,roll:0,boost:false}});
      g.pause();
      return {low,high,below:below?.point,underside,perimeter,
        crossing:{z:edge.position.z,buffering:edge.buffering,shield:edge.shieldImpacts},
        passage:{approach,world:end.theme,count:end.journey.crossings,shield:end.shieldImpacts,mode:end.mode}};
    },{world,district,p:flight.spawn});
    if(output)await mkdir(output,{recursive:true});
    await writeFile(output?join(output,world+'.json'):info.outputPath('spatial.json'),
      JSON.stringify({build,flight,checks,errors},null,2));
    let streak=0,longest=0;
    for(const s of flight.samples){
      streak=s.phase==='GLIDING'&&s.distance!==null&&s.distance<12?streak+1:0;
      longest=Math.max(longest,streak);
      expect(s.shield).toBe(0);
      expect(s.buffering).toBe(false);
    }
    expect(longest).toBeGreaterThanOrEqual(5);
    expect(flight.samples.some(s=>s.flock?.world===world)).toBe(true);
    expect(checks.below?.y).toBeLessThan(flight.spawn.y);
    for(const view of [checks.low,checks.high,checks.underside,...checks.perimeter]){
      expect(view.buffering).toBe(false);
      expect(view.triangles).toBeGreaterThan(100);
      expect(Object.values(view.eye).every(Number.isFinite)).toBe(true);
    }
    for(const p of checks.perimeter)expect(p.bed).toBeDefined();
    expect(checks.crossing.z).toBeLessThan(-30);
    expect(checks.crossing).toMatchObject({buffering:false,shield:0});
    expect(checks.passage).toMatchObject({count:1,mode:'running',shield:0,world:checks.passage.approach.expected});
    expect(errors).toEqual([]);
  });
}

test('touch stick, boost, capture and menu survive independent pointer release',async({browser})=>{
  test.setTimeout(120_000);
  const page=await browser.newPage({hasTouch:true,viewport:{width:844,height:390}});
  await page.goto('/?gen=4&seed=334458');
  await page.locator('#start-button').tap();
  const stick=page.locator('#touch-stick'),boost=page.locator('#touch-boost');
  await expect(stick).toBeVisible();
  const s=(await stick.boundingBox())!,b=(await boost.boundingBox())!;
  const cdp=await page.context().newCDPSession(page);
  const points=[{id:1,x:s.x+s.width*.5,y:s.y+s.height*.83},{id:2,x:b.x+20,y:b.y+20}];
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
  await page.waitForFunction(()=>{const c=window.__SKIMMER_SCRAPER__!.snapshot().control;return c.pitch>.1&&c.boost;});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[points[0]]});
  await page.waitForFunction(()=>{const c=window.__SKIMMER_SCRAPER__!.snapshot().control;return c.pitch===0&&c.boost;});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>{const c=window.__SKIMMER_SCRAPER__!.snapshot().control;return c.pitch===0&&!c.boost;});
  await page.locator('.touch-flight [data-action=glide]').tap();
  await page.locator('.touch-pause').tap();
  await expect(page.locator('#pause-panel')).toBeVisible();
  await page.locator('#pause-resume').tap();
  await expect(stick).toBeVisible();
  await page.close();
});
