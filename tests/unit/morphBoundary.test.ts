import {expect,it} from 'vitest';
import {worldSettingsFromSearch} from '../../src/world/worldConfig';
import {WorldStreamer} from '../../src/world/worldStreamer';
import {motionCompatibility} from '../../src/world/imports/motionCompatibility';
import {defaultWorldImportOptions, type WorldManifest} from '../../src/world/imports/worldManifest';
import {morphTrial, morphEngine} from '../../src/flight/packagedMotion';

it('bounds stream queries and retires the old collision revision', async () => {
  const world = new WorldStreamer(worldSettingsFromSearch('?theme=luminous-subterra&seed=16838'));
  const home = world.getDefaultSpawn().position;
  try {
    expect(world.isGlideVolumeCovered(home,10)).toBe(false);
    await world.prime(home);
    expect(world.isGlideVolumeCovered(home,10)).toBe(true);
    const id = world.collisionRevision;
    for(const r of [NaN,Infinity,-1,Number.MAX_VALUE]) expect(world.isGlideVolumeCovered(home,r)).toBe(false);
    expect(world.isGlideVolumeCovered({...home,x:Infinity},10)).toBe(false);
    expect(world.isCollisionCovered({...home,y:NaN})).toBe(false);
    await world.prime({x:1e8,y:80,z:-1e8});
    expect(world.collisionRevision).toBeGreaterThan(id);
    expect(world.isGlideVolumeCovered(home,10)).toBe(false);
  } finally { world.dispose(); }
  expect(world.isGlideVolumeCovered(home,10)).toBe(false);
},30000);

it('admits the unchanged issue fixture only in the isolated build',()=>{
  const fixture = {id:'74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075',
    animations:[],meshRoles:[], options:defaultWorldImportOptions} as unknown as WorldManifest;
  expect(motionCompatibility(fixture).engine).toBe(morphTrial ? morphEngine : 'legacy');
  expect(motionCompatibility(fixture,true).engine).toBe('legacy');
  expect(motionCompatibility({...fixture,id:'0'.repeat(64)}).engine).toBe('legacy');
  expect(motionCompatibility({...fixture,options:{...fixture.options,yaw:15}}).engine).toBe('legacy');
  expect(motionCompatibility({...fixture,animations:[{name:'turn',seconds:2}]}).engine).toBe('legacy');
});
