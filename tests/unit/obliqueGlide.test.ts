import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { DEFAULT_CONTROLS, shapeInput } from '../../src/flight/controlSettings';
import { createFlightState, FLIGHT, NEUTRAL_INPUT, stepFlight } from '../../src/flight/flightModel';
import { freeGlide, glideRange, needsGlideContact, stepGlide, toggleGlide } from '../../src/flight/surfaceGlide';
import { COLLISION_RADIUS } from '../../src/game/runRules';
import { flightWouldCollide, resolveShield } from '../../src/game/shield';
import { WorldImporter } from '../../src/world/imports/worldImporter';
import { defaultWorldImportOptions } from '../../src/world/imports/worldManifest';

const dt = FLIGHT.fixedDt;
const completedSteps = (frame: number) => Math.floor(frame * 64 * 120 / 1000);
const name = 's-curve-661077278-cruise.glb';
const fingerprint = '74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075';

// The archived 0.45 approach and four neighbouring stick positions share the
// entry pose, LB edges and 16-frame observation window from the third panel.
it.each([0.45, 0.4, 0.425, 0.475, 0.5])('exits the finite S-curve before LB at axis %f', async axis => {
  const bytes = await readFile(new URL('../fixtures/ribbon-bridge/' + name, import.meta.url));
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(fingerprint);
  const world = await new WorldImporter().load(Uint8Array.from(bytes).buffer, name,
    defaultWorldImportOptions, () => {}, { fingerprint, variant: 0, exact: true });
  try {
    let flight = createFlightState(world.getDefaultSpawn()), glide = freeGlide();
    const approach = shapeInput({ ...NEUTRAL_INPUT, yaw: -axis }, DEFAULT_CONTROLS, true);
    const releaseStep = completedSteps(36) + 1;
    const phases: string[] = [];
    for (let step = 1; step <= completedSteps(36 + 16); step++) {
      const input = step <= completedSteps(4) ? approach : NEUTRAL_INPUT;
      const context = { world, worldUp: world.root.up, bodyRadius: COLLISION_RADIUS, input, settings: DEFAULT_CONTROLS };
      if (step === releaseStep) {
        expect(phases).toEqual(['ATTACHING', 'GLIDING', 'REACQUIRE', 'RECOVERY', 'FLIGHT']);
        expect(glide.phase).toBe('FLIGHT');
      }
      // The second edge is still delivered. After an automatic exit it arms
      // a new approach, so this is a safe exit and never a manual detachment.
      if (step === completedSteps(4) + 1 || step === releaseStep) glide = toggleGlide(glide);
      const free = stepFlight(flight, input, dt, DEFAULT_CONTROLS);
      const hit = needsGlideContact(glide) && !glide.trajectory ? world.queryGlide(flight.position, glideRange) : null;
      const next = stepGlide(glide, flight, free, hit, dt, context);
      if (step === releaseStep) expect(next.state.phase).toBe('ARMED');
      if (step > completedSteps(4) && next.state.phase !== phases.at(-1)) phases.push(next.state.phase);
      expect(world.glideChordClear(flight.position, next.flight.position, 5.5, 0, dt), 'swept clearance at ' + step).toBe(true);
      world.stepMotion(dt);
      expect(flightWouldCollide(flight, next.flight, world), 'Challenge collision at ' + step).toBe(false);
      const shield = resolveShield(flight, next.flight, world);
      expect(shield.impact, 'shield impact at ' + step).toBe(false);
      flight = shield.flight;
      glide = next.state;
    }
  } finally {
    world.dispose();
  }
});

it.each(['moving deck', 'unloaded volume', 'obstructed departure', 'interrupted coast'])(
  'keeps the full recovery for %s', reason => {
    const flight = createFlightState({ position: { x: 0, y: 6, z: 0 }, yaw: 0 });
    flight.elapsed = 1;
    const normal = { x: 0, y: 1, z: 0 };
    const free = stepFlight(flight, NEUTRAL_INPUT, dt);
    const next = stepGlide({
      phase: 'REACQUIRE', time: 10 * dt, normal, contactPoint: { x: 0, y: 0, z: 0 },
      surfaceVelocity: { x: reason === 'moving deck' ? 1 : 0, y: 0, z: 0 },
      coast: { distance: 5.8, since: flight.elapsed - 10 * dt, last: reason === 'interrupted coast' ? 1 - dt : 1 },
    }, flight, free, null, dt, {
      worldUp: normal, bodyRadius: COLLISION_RADIUS,
      world: {
        queryNearest: () => null,
        isGlideVolumeCovered: () => reason !== 'unloaded volume',
        glideChordClear: (_a, _b, _r, _begin, end) => reason !== 'obstructed departure' || end < 0.3,
      },
    });
    expect(next.state).toMatchObject({ phase: 'RECOVERY', time: dt });
  });
