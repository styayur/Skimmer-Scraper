import { describe, expect, test } from 'vitest';
import { BoxGeometry, Group, Mesh } from 'three';
import { CHUNK_SIZE, resolveWorldSettings } from '../../src/world/worldConfig';
import { CityHorizon } from '../../src/world/cityHorizon';
import { districtFoundations } from '../../src/world/hybrid/foundations';
import { createFlightState, NEUTRAL_INPUT } from '../../src/flight/flightModel';
import { chooseFlow, type FlowWorld } from '../../src/flight/flowAssist';
import { enterFork, routedWorld, skyFork } from '../../src/game/skyRoutes';

const origin = {x:0,y:0,z:0};
const flight = createFlightState({position:{...origin,y:6},yaw:0});
const normal = {...origin,y:1};
const heading = {...origin,z:-1};

describe('Flow Assist', () => {
  const deck: FlowWorld = {
    isGlideVolumeCovered: () => true,
    queryNearest: () => null,
    queryGlideAhead: p => ({point:{...p,y:0},distance:p.y,chunkId:'a',surfaceId:'deck',
      contact:{normal,velocity:origin,localPoint:origin,triangle:0,geometryId:'deck'}}),
    glideChordClear: (a,b,r) => r + Math.hypot(b.x-a.x,b.z-a.z)*.5 < 6,
  };
  test('keeps a straight deck clear under conservative capsule tests and respects stick direction', () => {
    const straight=chooseFlow(deck,flight,normal,heading,NEUTRAL_INPUT,3.2);
    expect(straight?.turn).toBe(0);
    expect(straight?.support).toBeGreaterThan(7);
    for(const yaw of [-1,1]){
      const route=chooseFlow(deck,flight,normal,heading,{...NEUTRAL_INPUT,yaw},3.2);
      expect(Math.sign(route!.turn)).toBe(yaw);
    }
  });
  test('an obstacle diverts the plan before contact and missing cells never win', () => {
    const lane = {...deck,glideChordClear: (_a:typeof origin,b:typeof origin) => b.z > -35 || b.x > 3};
    expect(chooseFlow(lane,flight,normal,heading,NEUTRAL_INPUT,3.2)?.turn).toBeLessThan(0);
    expect(chooseFlow({...deck,isGlideVolumeCovered:()=>false},flight,normal,heading,NEUTRAL_INPUT,3.2)).toBeNull();
  });
});

test('each sail leads to a different world and the crossing is swept, directional and optional',()=>{
  const settings=resolveWorldSettings({seed:'334458'});
  for(const theme of ['city','kinetic-city','worldforge','dragonspine','silk-expanse','luminous-subterra','celestial-archipelago'] as const){
    const fork=skyFork(origin,routedWorld(settings,theme));
    const a={x:fork.x-35,y:fork.y,z:fork.z+10},b={...a,z:fork.z-10};
    expect(enterFork(a,b,fork)).toBe(fork.destinations[0]);
    expect(enterFork({...a,x:a.x+70},{...b,x:b.x+70},fork)).toBe(fork.destinations[1]);
    expect(enterFork(b,a,fork)).toBeUndefined();
    expect(enterFork({...a,y:a.y+170},b,fork)).toBeUndefined();
    expect(new Set([theme,...fork.destinations]).size).toBe(3);
  }
});

test('the Subterra fork stays below the low crystal vault and above the glide deck',()=>{
  const fork=skyFork({x:112,y:110,z:192.5},routedWorld(resolveWorldSettings(),'luminous-subterra'));
  expect(fork.y+fork.ry).toBeLessThan(180);
  expect(fork.y-fork.ry).toBeGreaterThan(110);
});

test('whole skyline tiles exchange visibility on activation, revision and rebase',()=>{
  const horizon=new CityHorizon(resolveWorldSettings());
  horizon.cover(origin,key=>key==='0:0',()=>0);
  const get=()=>horizon.group.getObjectByName('skyline-0:0')!;
  expect(get().visible).toBe(false);
  horizon.swap('0:0',false,1);
  expect(get().visible).toBe(true);
  expect(get().userData.revision).toBe(1);
  horizon.shiftOrigin({...origin,x:CHUNK_SIZE});
  expect(horizon.group.position.x).toBe(-CHUNK_SIZE);
  horizon.swap('0:0',true,1);
  expect(get().visible).toBe(false);
  horizon.dispose();
  expect(horizon.group.children).toHaveLength(0);
});

test('the district substructure touches datum and has a closed underside',()=>{
  const tower=new Mesh(new BoxGeometry(18,80,25));
  tower.position.y=40;
  const base=districtFoundations(new Group().add(tower));
  const box=base.geometry.boundingBox!;
  expect([box.min.y,box.max.y]).toEqual([-77,0]);
  base.geometry.dispose();base.material.dispose();tower.geometry.dispose();if(!Array.isArray(tower.material))tower.material.dispose();
});
