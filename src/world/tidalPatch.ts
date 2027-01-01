import {parseTidalRepair, repairedTidalTile, type TidalRepair} from '#v2w-mnemosyne/repair-tile';
import {readTidalKey, tidalKey} from '#v2w-tidal/tidal';

// A flight never changes its geometry. Transfer just the validated edits, not
// the player's recorded positions, to a fresh document in the URL fragment.
export function checkedPatch(value:unknown,key:unknown,seed:number):TidalRepair {
  const base=readTidalKey(key);
  const patch=base && parseTidalRepair(value,base.theme,seed);
  if(!patch || patch.opening!==base!.opening)throw Error('Mismatched Tidal revision');
  patch.edits.sort((a,b)=>a.cell-b.cell || a.side-b.side || a.rib-b.rib);
  return patch;
}
export function patchFromFile(value:unknown):TidalRepair {
  const input=value as Partial<TidalRepair>;
  if(!input || typeof input.seed!=='number' || !input.theme || input.opening===undefined)throw Error('Invalid revision');
  return checkedPatch(value,tidalKey(input.theme,input.opening),input.seed);
}
export function patchUrl(base:string,patch:TidalRepair,restore=false) {
  const url=new URL(base);
  url.search=new URLSearchParams({theme:tidalKey(patch.theme,patch.opening),gen:'4',seed:String(patch.seed)}).toString();
  url.hash=restore?'':new URLSearchParams({repair:JSON.stringify(patch)}).toString();
  return url.href;
}
export function readPatch(hash:string,key:unknown,seed:number) {
  if(!hash.startsWith('#repair='))return;
  if(hash.length>10000)throw Error('Excessive patch');
  const params=new URLSearchParams(hash.slice(1));
  if(params.size!==1)throw Error('Ambiguous patch');
  return checkedPatch(JSON.parse(params.get('repair')!),key,seed);
}
export function patchTile(patch:TidalRepair,x:number,z:number,far=false){
  return repairedTidalTile(patch.theme,patch.seed,x,z,far,patch);
}
