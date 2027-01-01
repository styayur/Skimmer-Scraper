import { hashString } from './deterministic';
import { atlasIdentity, atlasKey, makeAtlas, readAtlas, readAtlasKey, reviseAtlas,
  type Atlas, type AtlasKey } from '#v2w-mnemosyne/memory';

export const isContinuum = (value:unknown): value is AtlasKey => readAtlasKey(value) !== null;

/** The editor owns imported geometry. Add the two regional brush strokes
 * only to new coasts. A visit, a flight or the director cannot repaint them. */
export function coastAtlas(key: AtlasKey, seed: number, imported?: Atlas) {
  if (imported) {
    const atlas=readAtlas(imported);
    if (atlasKey(atlas.theme)!==key || seed!==atlas.seed) throw Error('Mismatched world memory');
    return atlas;
  }
  const theme=readAtlasKey(key)!.theme;
  const season=((seed%13)+1)/14;
  const origin={kind:'style' as const,x:0,z:0,radius:10,watershed:1,season,
    age:theme==='shipyard' ? .62 : .18,verticality:theme==='highport' ? 1.35 : 1};
  const inland={kind:'style' as const,x:theme==='strait'?1:-1,z:-13,radius:9,watershed:.8,
    season:1-season,canopy:.87,industry:.39,age:.65,warmth:-.25,mist:.82,storm:.18};
  return reviseAtlas(reviseAtlas(makeAtlas(theme,seed),origin),inland);
}

// Keep score keys under the portable pilot save's 1,200-character limit.
// This is a local label. Worker packets still compare the complete identity.
export function compactIdentity(value:string) {
  const reverse=value.split('').reverse().join('');
  return [value.length,hashString(value),hashString(reverse),hashString(value+'|'+reverse)]
    .map(n=>n.toString(36)).join('-');
}

/** The moving actors also depend on the initial clock and traffic. */
export const coastIdentity=(atlas:Atlas)=>[compactIdentity(atlasIdentity(atlas)),atlas.tick,atlas.traffic].join('|');
