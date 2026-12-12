import { WORLD_IMPORT_LIMITS } from '../imports/worldManifest';

export interface Asset {
  id: string;
  role: 'mesh' | 'collision' | 'splat' | 'semantic' | 'motion' | 'structure';
  uri: string;
  sha256: string;
  byteLength: number;
  mimeType: string;
  required: boolean;
  transform: number[];
  bounds: { min: number[]; max: number[] };
  dependencies: string[];
}
export interface DistrictManifest {
  format: 'v2w-hybrid-world';
  version: 1;
  worldId: string;
  worldVersion: string;
  seed: number;
  coordinateFrame: { units: string; up: string; handedness: string };
  spawn: { position: number[]; toward: number[] };
  regions: Array<{id: string; chunks: string[]}>;
  chunks: Array<{id: string; regionId: string; assetIds: string[]}>;
  assets: Asset[];
  motion: {profile: string; required: string[]};
}

const kinds = {
  mesh: ['model/gltf-binary', 'glb'], collision: ['model/gltf-binary', 'glb'],
  semantic: ['application/json', 'json'], motion: ['application/json', 'json'],
  structure: ['application/json', 'json'], splat: ['application/octet-stream', 'splat'],
} as const;
const id = (v: unknown): v is string => typeof v === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(v);
const exactKeys = (v: unknown, keys: readonly string[]) => !!v && typeof v === 'object' &&
  Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
const refinement = (v: {lod:number; geometricError:number}) => Number.isInteger(v.lod) && v.lod >= 0 && v.lod <= 16 &&
  Number.isFinite(v.geometricError) && v.geometricError >= 0 && v.geometricError <= 12000;
const contains = (outer: Asset['bounds'], inner: Asset['bounds']) =>
  outer.min.every((n,i) => n <= inner.min[i]) && outer.max.every((n,i) => n >= inner.max[i]);
export const point = (v: unknown): v is number[] => Array.isArray(v) && v.length === 3 &&
  v.every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= WORLD_IMPORT_LIMITS.dimension);
const hasBounds = (v: Asset['bounds']) => exactKeys(v,['min','max']) && point(v.min) && point(v.max) && v.min.every((n,i) => n <= v.max[i]!);
export const sha256 = async (data: ArrayBuffer) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
  n => n.toString(16).padStart(2,'0')).join('');

// This reader admits the finite, single-chunk profile supported by this game build.
export function readDistrictManifest(data: ArrayBuffer): DistrictManifest {
  if (data.byteLength > 128 * 1024) throw Error('Manifest exceeds the district budget');
  const m = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(data));
  if (!exactKeys(m,['format','version','worldId','worldVersion','seed','generator','coordinateFrame','spawn','regions','chunks','assets','motion'])
    || m.format !== 'v2w-hybrid-world' || m.version !== 1 || !id(m.worldId) || typeof m.worldVersion !== 'string' || !/^\d+\.\d+\.\d+$/.test(m.worldVersion)
    || !exactKeys(m.generator,['name','version']) || !exactKeys(m.coordinateFrame,['units','up','handedness']) || !exactKeys(m.spawn,['position','toward'])
    || !Number.isInteger(m.seed) || m.seed < 0 || m.seed > 0xffffffff || !m.generator?.name || !m.generator.version
    || m.coordinateFrame?.units !== 'meters' || m.coordinateFrame.up !== 'Y' || m.coordinateFrame.handedness !== 'right'
    || !point(m.spawn?.position) || !point(m.spawn.toward)
    || m.spawn.position.every((v: number,i: number) => v === m.spawn.toward[i])
    || !exactKeys(m.motion,['required','profile']) || m.motion.profile !== 'stock' ||
    m.motion.required?.length !== 1 || m.motion.required[0] !== 'static-surface')
    throw Error('Unsupported world frame, spawn or capability request');
  const chunk = m.chunks?.[0], region = m.regions?.[0];
  if (m.chunks?.length !== 1 || m.regions?.length !== 1 || !id(chunk?.id) || !id(region?.id)
    || region.chunks?.length !== 1 || region.chunks[0] !== chunk.id || chunk.regionId !== region.id
    || !exactKeys(chunk,['id','regionId','bounds','assetIds','lod','geometricError']) || !exactKeys(region,['id','bounds','chunks'])
    || !hasBounds(chunk.bounds) || !hasBounds(region.bounds) || !contains(region.bounds,chunk.bounds) || !refinement(chunk) || !Array.isArray(chunk.assetIds)
    || !Array.isArray(m.assets) || m.assets.length < 5 || m.assets.length > 6)
    throw Error('Unsupported district hierarchy');
  const ids = new Set<string>(), roles = new Set<Asset['role']>();
  let total = 0;
  for (const a of m.assets) {
    const format = Object.hasOwn(kinds, a.role) && kinds[a.role as Asset['role']];
    if (!exactKeys(a,['id','role','uri','sha256','byteLength','mimeType','required','bounds','transform','source','license','dependencies','lod','geometricError'])
      || !format || !id(a.id) || ids.has(a.id) || roles.has(a.role) || typeof a.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(a.sha256)
      || a.uri !== 'assets/' + a.sha256 + '.' + format[1] || a.mimeType !== format[0]
      || !Number.isSafeInteger(a.byteLength) || a.byteLength <= 0 || a.byteLength > 16777216
      || a.required !== (a.role !== 'splat') || typeof a.license !== 'string' || !a.license.trim() || a.license.length > 128
      || typeof a.source !== 'string' || !a.source.trim() || a.source.length > 512 || !hasBounds(a.bounds)
      || !Array.isArray(a.transform) || a.transform.length !== 16 || !a.transform.every((n: unknown,i: number) => n === (i % 5 === 0 ? 1 : 0))
      || !refinement(a) || !contains(chunk.bounds,a.bounds)
      || !Array.isArray(a.dependencies) || !a.dependencies.every(id) || new Set(a.dependencies).size !== a.dependencies.length)
      throw Error('Invalid district asset descriptor');
    ids.add(a.id); roles.add(a.role); total += a.byteLength;
  }
  if (total > WORLD_IMPORT_LIMITS.bytes || chunk.assetIds.length !== ids.size ||
    new Set(chunk.assetIds).size !== ids.size || !chunk.assetIds.every((s: string) => ids.has(s)) ||
    !['mesh','collision','semantic','motion','structure'].every(role => roles.has(role as Asset['role'])))
    throw Error('Incomplete district package');
  const visit = (asset: Asset, path: string[]) => {
    if (path.includes(asset.id)) throw Error('Cyclic asset dependency');
    for (const dependency of asset.dependencies) {
      const required = m.assets.find((a: Asset) => a.id === dependency);
      if (!required || (asset.required && !required.required)) throw Error('Missing required dependency');
      visit(required, [...path, asset.id]);
    }
  };
  for (const asset of m.assets) visit(asset, []);
  return m as DistrictManifest;
}

export async function fetchBytes(url: URL, maxBytes: number, signal: AbortSignal): Promise<ArrayBuffer> {
  const response = await fetch(url, {signal, redirect: 'error', credentials: 'same-origin'});
  if (!response.ok || !response.body) throw Error('District resource unavailable');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) throw Error('District resource exceeds byte budget');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally { reader.releaseLock(); }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const bytes of chunks) { result.set(bytes, offset); offset += bytes.length; }
  return result.buffer;
}

export async function loadAsset(base: URL, asset: Asset, signal: AbortSignal) {
  const data = await fetchBytes(new URL(asset.uri, base), asset.byteLength, signal);
  if (data.byteLength !== asset.byteLength || await sha256(data) !== asset.sha256) throw Error('District asset identity mismatch');
  signal.throwIfAborted();
  return data;
}
