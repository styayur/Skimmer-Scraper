import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { advanceMotion, DEFAULT_CONTROLS, freeGlide, NEUTRAL_INPUT, requestSurface } from 'jielliuq';
import { CompanionTeam, type CompanionWorld } from '../../src/companions/AgentController';
import { normalizeCompanions } from '../../src/companions/settings';
import { createFlightState } from '../../src/flight/flightModel';
import { clamp, distance } from '../../src/core/math';
import { WorldImporter } from '../../src/world/imports/worldImporter';
import { defaultWorldImportOptions } from '../../src/world/imports/worldManifest';

describe('companion surface flight safety', () => {
  it('backs out of a repeated island strike without suppressing either contact', () => {
    const wall: CompanionWorld = {
      settings: { theme: 'celestial-archipelago' },
      queryNearest: (position, radius) => Math.abs(position.z) <= radius
        ? { distance: Math.abs(position.z), point: { ...position, z: 0 }, surfaceId: 'rock', chunkId: 'island' }
        : null,
    };
    const pilot = createFlightState({ position: { x: 0, y: 24, z: -150 }, yaw: 0 });
    const team = new CompanionTeam();
    team.configure(normalizeCompanions({ count: 1 }));
    team.reset(pilot, wall);
    const wing = team.agents[0];
    const approach = () => {
      wing.flight = createFlightState({ position: { x: 0, y: 24, z: 3.55 }, yaw: 0, speed: 65 });
      team.step(pilot, wall, 1 / 120);
    };
    approach();
    expect(wing.impacts).toBe(1);
    expect(wing.retreatFor).toBeUndefined();
    approach();
    expect(wing.impacts).toBe(2);
    for (let tick = 0; tick < 60; tick++) team.step(pilot, wall, 1 / 120);
    expect(wing.flight.position.z).toBeGreaterThan(15);
    expect(wing.impacts).toBe(2);
    expect(wing.task).toBe('RECOVER');
  });

  it('brakes before a thin wall even when the prediction endpoint passes beyond it', () => {
    const wall: CompanionWorld = {
      queryNearest: (position, radius) => Math.abs(position.z) <= radius
        ? { distance: Math.abs(position.z), point: { ...position, z: 0 }, surfaceId: 'wall', chunkId: 'wall' }
        : null,
    };
    const pilot = createFlightState({ position: { x: 0, y: 24, z: 100 }, yaw: 0, speed: 116 });
    const team = new CompanionTeam();
    team.configure(normalizeCompanions({ count: 3 }));
    team.reset(pilot, wall);
    let clearance = Infinity;
    for (let tick = 0; tick < 360; tick++) {
      team.step({ ...pilot, position: { ...pilot.position, z: 100 - tick * 116 / 120 } }, wall, 1 / 120);
      for (const agent of team.agents) clearance = Math.min(clearance, agent.flight.position.z);
    }
    expect(team.agents.every(agent => agent.impacts === 0)).toBe(true);
    expect(clearance).toBeGreaterThan(3.26);
  });

  it('follows the District surface route without using shields to clear buildings', async () => {
    const bytes = readFileSync('tests/fixtures/v2w-continuum.glb');
    const world = await new WorldImporter().load(
      Uint8Array.from(bytes).buffer, 'Continuum District', defaultWorldImportOptions, () => {},
    );
    try {
      let pilot = createFlightState(world.getDefaultSpawn());
      let glide = freeGlide();
      const team = new CompanionTeam();
      team.configure(normalizeCompanions({ count: 3 }));
      team.reset(pilot, world);
      let clearance = Infinity;
      let separation = Infinity;
      let peakAcceleration = 0;
      for (let tick = 0; tick < 3600; tick++) {
        if (tick === 30) glide = requestSurface(glide, 'capture');
        if (tick === 2160) glide = requestSurface(glide, 'release');
        const input = { ...NEUTRAL_INPUT, yaw: tick >= 720 && tick < 960 ? -0.22 : 0 };
        const result = advanceMotion(pilot, glide, input, {
          world, worldUp: { x: 0, y: 1, z: 0 }, bodyRadius: 3.2, settings: DEFAULT_CONTROLS,
        }).candidate;
        pilot = result.flight;
        glide = result.state;
        const previous = team.agents.map(agent => ({ ...agent.flight.position }));
        const velocities = team.agents.map(agent => ({ ...agent.flight.velocity }));
        team.step(pilot, world, 1 / 120);
        for (const [index, agent] of team.agents.entries()) {
          expect(agent.deployed).toBe(true);
          peakAcceleration = Math.max(peakAcceleration, distance(velocities[index], agent.flight.velocity) * 120);
          for (let other = index + 1; other < team.agents.length; other++) {
            const start = {
              x: previous[index].x - previous[other].x,
              y: previous[index].y - previous[other].y,
              z: previous[index].z - previous[other].z,
            };
            const change = {
              x: agent.flight.position.x - team.agents[other].flight.position.x - start.x,
              y: agent.flight.position.y - team.agents[other].flight.position.y - start.y,
              z: agent.flight.position.z - team.agents[other].flight.position.z - start.z,
            };
            const fraction = clamp(-(start.x * change.x + start.y * change.y + start.z * change.z) /
              Math.max(1e-12, change.x ** 2 + change.y ** 2 + change.z ** 2), 0, 1);
            separation = Math.min(separation, Math.hypot(
              start.x + change.x * fraction, start.y + change.y * fraction, start.z + change.z * fraction,
            ));
          }
          for (const fraction of [0, 0.5, 1]) {
            const point = {
              x: previous[index].x + (agent.flight.position.x - previous[index].x) * fraction,
              y: previous[index].y + (agent.flight.position.y - previous[index].y) * fraction,
              z: previous[index].z + (agent.flight.position.z - previous[index].z) * fraction,
            };
            clearance = Math.min(clearance, world.queryNearest(point, 20)?.distance ?? 20);
          }
        }
      }
      expect(team.agents.map(agent => agent.impacts)).toEqual([0, 0, 0]);
      expect(clearance).toBeGreaterThan(3.26);
      expect(separation).toBeGreaterThan(6.4);
      expect(peakAcceleration).toBeLessThanOrEqual(85.000001);
      expect(team.agents.every(agent => !agent.uncovered)).toBe(true);
    } finally { world.dispose(); }
  }, 30000);
});
