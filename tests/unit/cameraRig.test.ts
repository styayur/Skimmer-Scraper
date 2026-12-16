import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Quaternion } from 'three';
import { EXPERIENCE_CONFIG } from '../../src/config/experience';
import { createFlightState } from '../../src/flight/flightModel';
import { FlightCameraRig, targetFovForMode } from '../../src/render/cameraRig';

describe('camera FOV configuration', () => {
  it('keeps a panorama in front of a thin obstacle and restores distance gradually', () => {
    const state = createFlightState({position:{x:0,y:60,z:0},yaw:0});
    const rig = new FlightCameraRig(new PerspectiveCamera());
    rig.setMode('panorama',true);
    rig.update(1/60,state,0,0,undefined,p=>Math.abs(8-p.z));
    const near = rig.getSnapshot().position.z;
    expect(near).toBeLessThan(8);
    expect(near).toBeGreaterThan(6);
    rig.update(1/60,state,0,0,undefined,(_,reach)=>reach);
    expect(rig.getSnapshot().position.z).toBeGreaterThan(near);
    expect(rig.getSnapshot().position.z).toBeLessThan(12);
  });
  it('keeps chase and cockpit FOV inside independent bounds', () => {
    for (const mode of ['chase', 'cockpit'] as const) {
      const settings = EXPERIENCE_CONFIG.camera[mode];
      const low = targetFovForMode(mode, 0, false);
      const high = targetFovForMode(mode, 200, true);
      expect(low).toBeGreaterThanOrEqual(settings.minFov);
      expect(high).toBeLessThanOrEqual(settings.maxFov);
      expect(high).toBeGreaterThan(low);
    }
  });

  it('smoothly varies with speed and boost without unbounded growth', () => {
    const cruise = targetFovForMode('chase', 66, false);
    const fast = targetFovForMode('chase', 105, false);
    const boost = targetFovForMode('chase', 105, true);
    expect(fast).toBeGreaterThan(cruise);
    expect(boost).toBeGreaterThan(fast);
    expect(boost - cruise).toBeLessThanOrEqual(15);
  });

  it('reduces dynamic FOV in comfort mode while retaining speed response', () => {
    const standard = targetFovForMode('cockpit', 110, true, false);
    const comfort = targetFovForMode('cockpit', 110, true, true);
    const comfortCruise = targetFovForMode('cockpit', 66, false, true);
    expect(comfort).toBeLessThan(standard);
    expect(comfort).toBeGreaterThan(comfortCruise);
  });

  it('bounds surface anticipation and removes it in comfort and cockpit views', () => {
    const flight = createFlightState({ position: { x: 0, y: 60, z: 0 }, yaw: 0 });
    const cameraFor = (turn: number, comfort = false, cockpit = false) => {
      const camera = new PerspectiveCamera();
      const rig = new FlightCameraRig(camera);
      rig.setComfortMode(comfort);
      if (cockpit) rig.setMode('cockpit', true);
      rig.snapTo(flight);
      for (let frame = 0; frame < 120; frame++) {
        rig.update(1 / 60, flight, 0, 1, { normal: { x: 0, y: 1, z: 0 }, turnRateRadps: turn });
      }
      return camera.quaternion;
    };
    const center = cameraFor(0);
    expect(center.angleTo(cameraFor(1))).toBeGreaterThan(0.01);
    expect(center.angleTo(cameraFor(100))).toBeLessThan(0.12);
    expect(cameraFor(-1).angleTo(cameraFor(1))).toBeGreaterThan(0.02);
    expect(cameraFor(0, true).angleTo(cameraFor(100, true))).toBeLessThan(1e-6);
    expect(cameraFor(0, false, true).angleTo(cameraFor(100, false, true))).toBeLessThan(1e-6);
  });

  it('converges continuously after surface release and resets anticipation at respawn', () => {
    const flight = createFlightState({ position: { x: 0, y: 60, z: 0 }, yaw: 0 });
    const camera = new PerspectiveCamera();
    const rig = new FlightCameraRig(camera);
    rig.snapTo(flight);
    const initial = camera.quaternion.clone();
    for (let frame = 0; frame < 60; frame++) {
      rig.update(1 / 60, flight, 0, 0.5, { normal: { x: 0, y: 1, z: 0 }, turnRateRadps: 1 });
    }
    const before = camera.quaternion.clone();
    rig.update(1 / 60, flight, 0, 0.5);
    expect(before.angleTo(camera.quaternion)).toBeLessThan(0.01);
    for (let frame = 0; frame < 180; frame++) rig.update(1 / 60, flight, 0, 0.5);
    expect(initial.angleTo(camera.quaternion)).toBeLessThan(1e-5);
    rig.snapTo(flight);
    expect(new Quaternion(...rig.getSnapshot().orientation).angleTo(initial)).toBeLessThan(1e-6);
  });
});
