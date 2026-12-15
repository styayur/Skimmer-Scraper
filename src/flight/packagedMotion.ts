import * as surfaceFlow from 'jielliuq';
import * as aperture from 'jielliuq-aperture';
import * as morph from 'jielliuq-morph';
import * as continuity from 'jielliuq-continuity';

export const streamEngine = ('jielliuq/' + morph.VERSION) as `jielliuq/${typeof morph.VERSION}`;
export const continuityEngine = 'jielliuq/0.6.0-alpha.1' as const;

export function packagedMotion(engine: string) {
  if (engine === streamEngine) return morph;
  if (engine === continuityEngine) return continuity;
  if (engine === 'jielliuq/0.5.0') return surfaceFlow;
  if (engine === 'jielliuq/0.4.0') return aperture;
  throw new Error('Unsupported packaged motion engine: ' + engine);
}

export function inspectActiveMotion(engine: string, state: surfaceFlow.GlideState, speed: number) {
  if (engine === streamEngine) return {engine:streamEngine, ...morph.inspectMotionState(state,speed)};
  if (engine === continuityEngine) return {engine:continuityEngine, ...continuity.inspectMotionState(state,speed)};
  if (engine === 'jielliuq/0.5.0') {
    return { engine: 'jielliuq/0.5.0' as const, ...surfaceFlow.inspectMotionState(state, speed) };
  }
  if (engine === 'legacy' || engine === 'jielliuq/0.4.0') {
    return { engine, ...aperture.inspectMotionState(state, speed) } as const;
  }
  throw new Error('Unsupported motion diagnostics: ' + engine);
}
