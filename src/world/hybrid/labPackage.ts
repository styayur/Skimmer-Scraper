import { readDistrictManifest, sha256, type Asset } from './package';

export type LabEntry = {key:'experiment'; id:string; hash:string; title:string};
export async function readLabFolder(files: readonly File[]) {
  const byPath = new Map<string, File>();
  for (const file of files) {
    const name = file.webkitRelativePath.split('/').slice(1).join('/');
    if (byPath.has(name)) throw Error('Duplicate package path');
    byPath.set(name,file);
  }
  const file = byPath.get('manifest.json');
  if (!file || file.size > 128*1024) throw Error('Select the folder containing manifest.json');
  const raw = await file.arrayBuffer();
  const manifest = readDistrictManifest(raw);
  if (JSON.parse(new TextDecoder().decode(raw)).generator.name !== 'V2Wpro Morphogenesis Lab' ||
      manifest.assets.length !== 5 || manifest.assets.some(a => !a.required))
    throw Error('Expected a static Morphogenesis Lab package');
  const hash = await sha256(raw);
  const entry: LabEntry = {key:'experiment', id:manifest.worldId, hash,
    title:manifest.worldId + ' · ' + manifest.seed + ' · EXPERIMENTAL / Legacy'};
  async function asset(a:Asset, signal:AbortSignal) {
    signal.throwIfAborted();
    const data = byPath.get(a.uri);
    if (!data || data.size !== a.byteLength) throw Error('Missing or truncated ' + a.role);
    const bytes = await data.arrayBuffer();
    if (await sha256(bytes) !== a.sha256) throw Error('Changed ' + a.role);
    signal.throwIfAborted();
    return bytes;
  }
  return {raw,entry,asset};
}

export function matchesLabBounds(decoded:number[], declared:number[], side:'min'|'max') {
  return decoded.every((n,i) => {
    const padding = (side === 'min' ? 1 : -1) * (n-declared[i]);
    return padding >= -0.0001 && padding <= 0.0501;
  });
}
