import * as surfaceFlow from '#jielliuq';
import * as aperture from '#jielliuq-aperture';
import * as continuity from '#jielliuq-continuity';
import * as morph from '#jielliuq-morph';

import * as dynamis from '#jielliuq-dynamis';
export const dynamisEngine = 'jielliuq/0.12.0' as const;
if (dynamis.VERSION !== '0.12.0' ||
    dynamis.SOURCE !== '181e1562bdf255486804d6356372825402822ce34c71e139b7b2e95ab7f145d8')
  throw Error('Unqualified Dynamis archive');
import * as geodesia from '#jielliuq-geodesia';
export const geodesiaEngine = 'jielliuq/0.11.0' as const;
if (geodesia.VERSION !== '0.11.0' ||
    geodesia.SOURCE !== '041b33439fbeb6396392875d6851c0e4b364404388b05c19462c5ef24ff03e6f')
  throw Error('Unqualified Geodesia archive');
import * as frontier from '#jielliuq-frontier';
export const frontierEngine = 'jielliuq/0.10.0' as const;
import * as rigid from '#jielliuq-rigid';
export const rigidEngine = 'jielliuq/0.7.0' as const;
export const morphTrial = import.meta.env.MODE === 'morphogenesis';
if ((morph.VERSION !== '0.6.0' ||
    morph.SOURCE !== 'a979610adef2a5d4e4e42e570b7ba1ca76dfddc9fcd39fd0fe04338b33ec8e18'))
  throw Error('Unqualified motion archive');
export const morphEngine = 'jielliuq/0.6.0' as const;
export const continuityEngine = 'jielliuq/0.6.0-alpha.1' as const;

export function advancePackagedStream(engine: typeof rigidEngine | typeof morphEngine | typeof frontierEngine | typeof geodesiaEngine | typeof dynamisEngine,
    ...args: Parameters<typeof morph.advanceStreamMotion>) {
  if (engine === dynamisEngine) return dynamis.advanceStreamMotion(...args);
  if (engine === geodesiaEngine) return geodesia.advanceStreamMotion(...args);
  if (engine === frontierEngine && frontier.VERSION === '0.10.0' &&
      frontier.SOURCE === 'ce21e0a98abc4c20c6c9dbffb4fab484e179f5e41cbb7e5bb4041c9441bfc73c') {
    return frontier.advanceStreamMotion(...args);
  }
  if (engine === rigidEngine && rigid.VERSION === '0.7.0' &&
      rigid.SOURCE === 'b115482756a571bd9aba412c862fcc5686e96726690babcaec1f1cd702f1f715') {
    return rigid.advanceStreamMotion(...args);
  }
  if (engine === morphEngine) return morph.advanceStreamMotion(...args);
  throw Error('Unqualified stream motion archive');
}

export function packagedMotion(engine: string) {
  if (engine === dynamisEngine) return dynamis;
  if (engine === geodesiaEngine) return geodesia;
  if (engine === frontierEngine) return frontier;
  if (engine === rigidEngine) return rigid;
  if (engine === morphEngine && morph.VERSION === '0.6.0') return morph;
  if (engine === continuityEngine) return continuity;
  if (engine === 'jielliuq/0.5.0') return surfaceFlow;
  if (engine === 'jielliuq/0.4.0') return aperture;
  throw new Error('Unsupported packaged motion engine: ' + engine);
}

export function inspectActiveMotion(engine: string, state: surfaceFlow.GlideState, speed: number) {
  if (engine === dynamisEngine) return {engine:dynamisEngine,...dynamis.inspectMotionState(state,speed)};
  if (engine === geodesiaEngine) return {engine:geodesiaEngine,...geodesia.inspectMotionState(state,speed)};
  if (engine === frontierEngine) return {engine:frontierEngine,...frontier.inspectMotionState(state,speed)};
  if (engine === rigidEngine) return {engine:rigidEngine,...rigid.inspectMotionState(state,speed)};
  if (engine === morphEngine) return {engine:morphEngine, ...morph.inspectMotionState(state,speed)};
  if (engine === continuityEngine) return {engine:continuityEngine, ...continuity.inspectMotionState(state,speed)};
  if (engine === 'jielliuq/0.5.0') {
    return { engine: 'jielliuq/0.5.0' as const, ...surfaceFlow.inspectMotionState(state, speed) };
  }
  if (engine === 'legacy' || engine === 'jielliuq/0.4.0') {
    return { engine, ...aperture.inspectMotionState(state, speed) } as const;
  }
  throw new Error('Unsupported motion diagnostics: ' + engine);
}
