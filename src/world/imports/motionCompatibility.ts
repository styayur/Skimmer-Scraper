import type { WorldManifest } from './worldManifest';
import { assessMotionCompatibility } from 'jielliuq';

const staticAssets = new Set([
  'fae558777456ce914e1fb0a74cec3eb2f7cc7aa26b5ef3a2b19784ddf7a7e445',
  'af8e104b5bdc5ca998b012e511973b6a473268c9209a8f6ff22aa90114eaece9',
]);

export function motionCompatibility(manifest: WorldManifest, forceLegacy = false) {
  if (forceLegacy) return { engine: 'legacy', reason: 'requested' } as const;
  if (!staticAssets.has(manifest.id)) return { engine: 'legacy', reason: 'unverified-asset' } as const;
  if (manifest.animations.length || manifest.meshRoles.some(mesh => mesh.motion)
    || manifest.options.motion || manifest.variant) {
    return { engine: 'legacy', reason: 'dynamic-or-variant' } as const;
  }
  const { scale, yaw, up } = manifest.options;
  if (scale !== 1 || yaw !== 0 || up !== 'y' || manifest.meshRoles.some(mesh => mesh.role !== mesh.inferred)) {
    return { engine: 'legacy', reason: 'modified-geometry' } as const;
  }
  const compatibility = assessMotionCompatibility({
    geometry: 'finite-static', coordinates: 'RH-Y-up-meters', fixedHz: 120, bodyRadius: 3.2,
    assetVerified: staticAssets.has(manifest.id), geometryUnchanged: true,
  });
  return {
    engine: compatibility.supported ? `jielliuq/${compatibility.version}` : 'legacy',
    reason: compatibility.reason,
  };
}
