import type { WorldManifest } from './worldManifest';
import { assessMotionCompatibility as assessSurfaceFlow } from '#jielliuq';
import { assessMotionCompatibility as assessAperture } from '#jielliuq-aperture';
import { assessMotionCompatibility as assessMorph } from '#jielliuq-morph';
import { morphTrial } from '../../flight/packagedMotion';
import continuum from '../continuum/upstream.json';

const staticAssets = new Set([
  'fae558777456ce914e1fb0a74cec3eb2f7cc7aa26b5ef3a2b19784ddf7a7e445',
  'af8e104b5bdc5ca998b012e511973b6a473268c9209a8f6ff22aa90114eaece9',
]);

export function motionCompatibility(manifest: WorldManifest, forceLegacy = false) {
  if (forceLegacy) return { engine: 'legacy', reason: 'requested' } as const;
  const surfaceFlow = manifest.id === continuum.asset.sha256;
  const regression = morphTrial && manifest.id === '74d0528b124f07781d8883764dbd6ade07edfb98d5a102f3417eb23139fbe075';
  if (!regression && !surfaceFlow && !staticAssets.has(manifest.id)) return { engine: 'legacy', reason: 'unverified-asset' } as const;
  if (manifest.animations.length || manifest.meshRoles.some(mesh => mesh.motion)
    || manifest.options.motion || manifest.variant) {
    return { engine: 'legacy', reason: 'dynamic-or-variant' } as const;
  }
  const { scale, yaw, up } = manifest.options;
  if (scale !== 1 || yaw !== 0 || up !== 'y' || manifest.meshRoles.some(mesh => mesh.role !== mesh.inferred)) {
    return { engine: 'legacy', reason: 'modified-geometry' } as const;
  }
  const compatibility = (regression ? assessMorph : surfaceFlow ? assessSurfaceFlow : assessAperture)({
    geometry: 'finite-static', coordinates: 'RH-Y-up-meters', fixedHz: 120, bodyRadius: 3.2,
    assetVerified: true, geometryUnchanged: true,
  });
  if (surfaceFlow && (compatibility.version !== continuum.motion.version || compatibility.source !== continuum.motion.source)) {
    return { engine: 'legacy', reason: 'capability-mismatch' } as const;
  }
  return {
    engine: compatibility.supported ? `jielliuq/${compatibility.version}` : 'legacy',
    reason: compatibility.reason,
  };
}
