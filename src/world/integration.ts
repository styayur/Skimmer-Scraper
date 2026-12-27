import { tidalTile, tidalSpawn, readTidalKey, type TidalKey } from '#v2w-tidal/tidal';
import * as flight from '#v2w-integration/flight';
// Versions are part of the share URL, saved identity and worker protocol.
// No GLB metadata or arbitrary URL can select an executable dependency.
import * as legacy from '#v2w-stream';
import * as current from '#v2w-integration';

const prefix = 'v2w091-';
type Name = current.Theme | current.GeoTheme;
export type Tidal=TidalKey;
export const isTidal = (key:unknown):key is Tidal => !!readTidalKey(key);
export const tidalName = (key:Tidal) => readTidalKey(key)!.theme;
export const tidalOpening = (key:Tidal) => readTidalKey(key)!.opening;
export type Integrated = `v2w091-${Name}` | Tidal;
export type Theme = legacy.Theme | Integrated;
export function integrated(value: unknown): value is Integrated {
  if (isTidal(value)) return true;
  if (typeof value !== 'string' || !value.startsWith(prefix)) return false;
  const name = value.slice(prefix.length);
  return current.isStreamTheme(name) || current.isGeo(name);
}
export function isStreamTheme(value: unknown): value is Theme {
  return legacy.isStreamTheme(value) || integrated(value);
}
// Only explicitly versioned worlds use this provider. Keep the review build
// separate from production in saved scores and terrain fingerprints.
export function usesRigidStream(theme: unknown, mode = import.meta.env.MODE) {
  return !isTidal(theme) && (mode === 'production' || mode === 'convergence') && integrated(theme);
}
export function rigidStreamId(mode = import.meta.env.MODE) {
  return mode === 'production' ? 'rigid-070-release' : 'rigid-070';
}
export const recipe = legacy.recipe;
export const size = legacy.size;
export const nameOf = (key: Theme) => isTidal(key) ? tidalName(key) : integrated(key) ? key.slice(prefix.length) as Name : key;
export const finish = (key: Theme) => {
  const name = nameOf(key);
  return current.isGeo(name) ? 'river' : name;
};
export function streamSpawn(key: Theme, seed: number) {
  if (isTidal(key)) return tidalSpawn(tidalName(key),seed);
  if (!integrated(key)) return legacy.streamSpawn(key, seed);
  const name = nameOf(key);
  return current.isGeo(name) ? flight.crossingSpawn(name, seed) : current.streamSpawn(name, seed);
}
export function generateTile(key: Theme, seed: number, x: number, z: number, far = false) {
  if (isTidal(key)) return tidalTile(tidalName(key),seed,x,z,far,tidalOpening(key));
  if (!integrated(key)) return (far ? legacy.generateOutlook : legacy.generateTile)(key, seed, x, z);
  const name = nameOf(key);
  return current.isGeo(name) ? flight.crossingTile(name, seed, x, z, far)
    : (far ? current.generateOutlook : current.generateTile)(name, seed, x, z);
}
export const generateOutlook = (key: Theme, seed: number, x: number, z: number) =>
  generateTile(key, seed, x, z, true);
export const { tileSignature } = flight;
