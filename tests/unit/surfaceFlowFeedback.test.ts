import { describe, expect, it } from 'vitest';
import type { GlideState } from '#jielliuq';
import { inspectActiveMotion } from '../../src/flight/packagedMotion';
import { surfaceFlowCue } from '../../src/game/surfaceFlowFeedback';

const state = (phase: GlideState['phase'], logicalSurfaceId = 'ribbon'): GlideState =>
  ({ phase, time: 0, logicalSurfaceId });

describe('observed Surface Flow feedback', () => {
  it('distinguishes capture, handoff, active release and lost support', () => {
    expect(surfaceFlowCue(state('ARMED'), state('ATTACHING'))).toBe('capture');
    expect(surfaceFlowCue(state('GLIDING'), state('TRANSFER'))).toBe('transfer');
    expect(surfaceFlowCue(state('GLIDING'), state('GLIDING', 'wall'))).toBe('transfer');
    expect(surfaceFlowCue(state('GLIDING'), state('DETACHING'))).toBe('release');
    expect(surfaceFlowCue(state('GLIDING'), state('REACQUIRE'))).toBe('lost');
    expect(surfaceFlowCue(state('GLIDING'), state('RECOVERY'))).toBe('lost');
  });

  it('does not repeat pulses while holding a phase or invent a safe release after contact loss', () => {
    for (const phase of ['ATTACHING', 'GLIDING', 'TRANSFER', 'DETACHING', 'RECOVERY'] as const) {
      expect(surfaceFlowCue(state(phase), state(phase))).toBeNull();
    }
    expect(surfaceFlowCue(state('RECOVERY'), state('FLIGHT'))).toBeNull();
    expect(surfaceFlowCue(state('ARMED'), state('FLIGHT'))).toBeNull();
    expect(surfaceFlowCue(state('GLIDING'), state('FLIGHT'))).toBeNull();
  });

  it('keeps package diagnostics and legacy identity distinct', () => {
    const glide = { ...state('GLIDING'), normalAcceleration: 120, turnRate: -0.7 };
    expect(inspectActiveMotion('jielliuq/0.5.0', glide, 66)).toMatchObject({
      engine: 'jielliuq/0.5.0', normalAccelerationMps2: 120, turnRateRadps: -0.7,
    });
    expect(inspectActiveMotion('jielliuq/0.4.0', glide, 66)).not.toHaveProperty('turnRateRadps');
    expect(inspectActiveMotion('legacy', glide, 66).engine).toBe('legacy');
    expect(() => inspectActiveMotion('unverified', glide, 66)).toThrow();
  });
});
