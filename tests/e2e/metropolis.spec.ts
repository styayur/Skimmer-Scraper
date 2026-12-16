import { test, expect, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';


import pin from '../../src/world/hybrid/pin.json' with {type:'json'};
import city from '../../public/worlds/metropolis/manifest.json' with {type:'json'};
const hash = pin.manifestSha256;
async function waitDistrict(page: Page) {
  await page.waitForFunction(id => window.__SKIMMER_SCRAPER__?.snapshot().localWorld?.manifest.id === id, hash, {timeout:60000});
}
test('the built-in district flies offline with the same physics and saved layout in both render modes', async ({page}, info) => {
  test.setTimeout(180000);
  const errors: string[] = [], external: string[] = [];

  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://**/*', r => {external.push(r.request().url()); return r.abort();});
  await page.goto('/?district=vertical-core&visual=mesh');
  await waitDistrict(page);
  const geometry = () => page.evaluate(() => {
    const bridge = window.__SKIMMER_SCRAPER__!, s=bridge.snapshot();
    const surface = bridge.glideSurface({x:0,y:50,z:158},22);
    return {fingerprint:s.worldFingerprint,spawn:s.localWorld?.spawn,colliders:s.world.collisionTriangles,
      id:surface?.contact?.logicalSurfaceId,point:surface?.point,seed:s.seed};
  });
  const mesh = await geometry();
  expect(mesh).toMatchObject({id:'arrival-deck',spawn:{x:0,y:54,z:215},seed:11});
  await page.locator('#start-button').click();
  await page.waitForFunction(() => (window.__SKIMMER_SCRAPER__!.snapshot().runTime ?? 0)>0.2);
  await page.keyboard.press('Space');
  const capture = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.advance(.8));
  await page.keyboard.press('Space');
  const release = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.advance(1));
  expect(capture.motion.engine).toBe('jielliuq/0.6.0-alpha.1');
  expect(capture.glide.phase).toBe('GLIDING'); expect(release.glide.phase).toBe('FLIGHT');
  expect(capture.shieldImpacts).toBe(0);
  expect(release.shieldImpacts).toBe(0);
  await page.screenshot({path:info.outputPath('mesh-flight.png')});
  await page.keyboard.press('u');
  await page.locator('#metropolis-save').click();
  await page.locator('#metropolis-skyline').check();
  await expect.poll(() => page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline?.state),{timeout:40000}).toBe('visible');
  expect(await geometry()).toEqual(mesh);
  // Observe focus in the close task, before Chromium can clear it on the next frame.
  const afterClose = await page.evaluate(() => {
    const button = document.getElementById('advanced-close')!;
    button.focus();
    button.click();
    return {
      hiddenFocus: !!document.activeElement?.closest('[hidden]'),
      mode: window.__SKIMMER_SCRAPER__!.snapshot().mode,
    };
  });
  expect(afterClose).toEqual({hiddenFocus:false, mode:'running'});
  await page.waitForTimeout(1200);
  await page.screenshot({path:info.outputPath('hybrid-flight.png')});
  await page.goto('/');
  await waitDistrict(page);
  expect(await geometry()).toEqual(mesh);
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline?.state === 'visible');
  const skyline = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline);
  await page.keyboard.press('u');
  await page.locator('#local-world-builtin').click();
  await page.locator('[data-world-id="builtin:city"]').click();
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld === null);
  const removed = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().worldReleases.at(-1));
  expect(removed).toMatchObject({bvhAfter:0,rootChildrenAfter:0});
  expect(external).toEqual([]); expect(errors).toEqual([]);
  await writeFile(info.outputPath('district.json'),JSON.stringify({mesh,skyline,removed,capture:capture.glide.phase,release:release.glide.phase,errors,external},null,2));
});

test('a fixed camera sees the district art and sorted skyline samples', async ({page},info) => {
  test.setTimeout(120000);
  const probe = new URL('../../scripts/desktop-district-check.mjs',import.meta.url).href;
  const {observeSplatDraws} = await import(probe);
  await page.addInitScript(observeSplatDraws);
  await page.goto('/?district=vertical-core&visual=mesh&autostart=1');
  await waitDistrict(page);
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().mode === 'running');
  const camera = await page.evaluate(async () => {
    const g=window.__SKIMMER_SCRAPER__!; g.pause();
    return (await g.setPose({x:220,y:150,z:290},{yaw:.655,pitch:-.097})).cameraPosition;
  });
  await page.waitForTimeout(300);
  await page.screenshot({path:info.outputPath('district-mesh.png')});
  await page.locator('#metropolis-skyline').evaluate(el => {const input=el as HTMLInputElement; input.checked=true;input.dispatchEvent(new Event('change'));});
  type DrawWindow = Window & {__districtDraws:{samplesPassed:boolean;maxInstances:number;calls:number}};
  await page.waitForFunction(() => (window as unknown as DrawWindow).__districtDraws.samplesPassed, null, {timeout:45000});
  const result = await page.evaluate(() => ({camera:window.__SKIMMER_SCRAPER__!.snapshot().cameraPosition,
    draws:(window as unknown as DrawWindow).__districtDraws, skyline:window.__SKIMMER_SCRAPER__!.snapshot().render.skyline}));
  expect(result.camera).toEqual(camera);
  expect(result.draws.maxInstances).toBe(city.assets.find(a=>a.role==='splat')!.byteLength/32);
  await page.screenshot({path:info.outputPath('district-hybrid.png')});
  const exterior=await page.evaluate(async () => {
    const g=window.__SKIMMER_SCRAPER__!;
    await g.setPose({x:805,y:145,z:30},{yaw:0,pitch:0});
    await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame);
    const s=g.snapshot();return {camera:s.cameraPosition,skyline:s.render.skyline,hit:g.surface(s.position,80),buffering:s.buffering};
  });
  expect(exterior.skyline!.offset!.x).toBeGreaterThan(500);
  expect(exterior.hit).toBeNull();expect(exterior.buffering).toBe(false);
  await writeFile(info.outputPath('same-camera.json'),JSON.stringify({...result,exterior},null,2));
});

test('crossing the district sky cancels its delayed skyline and admits the next procedural world', async ({page},info) => {
  test.setTimeout(150000);
  let unblock!: () => void;
  const held = new Promise<void>(r => {unblock=r;});
  let arrived!: () => void;
  const sent = new Promise<void>(r => {arrived=r;});
  await page.route('**/*.splat', async r => {arrived();await held; await r.abort().catch(() => {});});
  try {
    await page.goto('/?district=vertical-core&autostart=1&seed=334458');
    await waitDistrict(page);
    await sent;
    await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().mode === 'running');
    await page.keyboard.press('Space');
    const capture = await page.evaluate(() => window.__SKIMMER_SCRAPER__!.advance(.8));
    expect(capture.glide.phase).toBe('GLIDING');
    const after = await page.evaluate(async () => {
      const g=window.__SKIMMER_SCRAPER__!;
      g.pause(); await g.setPose({x:0,y:519,z:120},{pitch:1.15}); g.resume();
      await g.advance(.7);g.skipJourney();return g.advance(3);
    });
    unblock();
    expect(after.journey.worldIndex).toBe(1);
    expect(after.localWorld).toBeNull();
    expect(after.motion.engine).toBe('legacy');
    expect(after.render.skyline?.state).toBe('off');
    expect(after.worldReleases.every(r=>r.bvhAfter===0 && r.rootChildrenAfter===0)).toBe(true);
    await writeFile(info.outputPath('inversion.json'),JSON.stringify({capture:capture.glide.phase,world:after.journey.worldIndex,
      releases:after.worldReleases,skyline:after.render.skyline},null,2));
  } finally {unblock();}
});

test('a corrupt optional skyline degrades to mesh and a corrupt collision blocks district admission', async ({page}) => {
  test.setTimeout(90000);
  await page.route('**/*.splat', r => r.fulfill({body:'invalid'}));
  await page.goto('/?district=vertical-core');
  await waitDistrict(page);
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__!.snapshot().render.skyline?.state === 'unavailable');
  expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().world.collisionTriangles)).toBeGreaterThan(0);
  await page.route('**/1c60c0d1*.glb', r => r.fulfill({body:'invalid'}));
  await page.reload();
  await page.waitForFunction(() => window.__SKIMMER_SCRAPER__?.snapshot().ready);
  expect(await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot().localWorld)).toBeNull();
});

test('non-stock controls retain the same authoritative district on Legacy', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('skimmer-scraper.controls.v3',JSON.stringify({profile:'classic'})));
  await page.goto('/?district=vertical-core&visual=mesh&autostart=1');
  await waitDistrict(page);
  await expect(page.locator('html')).toHaveAttribute('data-motion-engine','legacy');
  const s=await page.evaluate(() => window.__SKIMMER_SCRAPER__!.snapshot());
  expect(s.world.collisionTriangles).toBeGreaterThan(0); expect(s.shieldImpacts).toBe(0);
  expect(s.localWorld?.spawn).toEqual({x:0,y:54,z:215});
});
