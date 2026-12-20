import type { GlideState } from '#jielliuq';

export type SurfaceFlowCue = 'capture' | 'transfer' | 'release' | 'lost';

export const surfaceSupported = (state: GlideState): boolean =>
  ['ATTACHING', 'GLIDING', 'TRANSFER', 'REDIRECT'].includes(state.phase);

export function surfaceFlowCue(previous: GlideState, next: GlideState): SurfaceFlowCue | null {
  if (surfaceSupported(previous) && (next.phase === 'RECOVERY' || next.phase === 'REACQUIRE')) return 'lost';
  if (next.phase === 'DETACHING' && previous.phase !== 'DETACHING') return 'release';
  if (surfaceSupported(next) && !surfaceSupported(previous)) return 'capture';
  if (surfaceSupported(next) && surfaceSupported(previous)
    && ((next.phase === 'TRANSFER' && previous.phase !== 'TRANSFER')
      || (next.logicalSurfaceId && previous.logicalSurfaceId && next.logicalSurfaceId !== previous.logicalSurfaceId))) return 'transfer';
  return null;
}
