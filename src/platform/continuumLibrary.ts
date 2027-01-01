import { atlasIdentity, readAtlas, type Atlas } from '#v2w-mnemosyne/memory';

const shelf='skimmer-scraper.continuum.v1';
export const maximumAtlasBytes=256*1024;
type Entry={id:string;atlas:Atlas};

export function playableAtlas(input:unknown){
  const atlas=readAtlas(input);
  // Reserve exact integer headroom for the advancing simulation and edits.
  if(atlas.tick>2**43||atlas.revision>2**43)throw Error('Atlas clock out of range');
  return atlas;
}
const defaultSlot=(a:Atlas)=>a.theme+'-'+a.seed;

export class ContinuumLibrary {
  private entries:Entry[]=[];
  private storage?:Storage;
  private active='';
  missing=false;
  current?:Atlas;

  private refresh() {
    if(!this.storage)return;
    try{
      const value=JSON.parse(this.storage.getItem(shelf)??'[]');
      const entries:Entry[]=[];
      if(Array.isArray(value))for(const row of value.slice(0,8)){
        try{
          if(typeof row?.id==='string'&&/^[a-z0-9-]{1,48}$/.test(row.id)&&!entries.some(e=>e.id===row.id))
            entries.push({id:row.id,atlas:playableAtlas(row.atlas)});
        }catch{/* Retain other valid maps. */}
      }
      this.entries=entries;
    }catch{/* Preserve the last readable shelf. */}
  }
  constructor(base?:Atlas,slot?:string|null,storage?:Storage){
    try{this.storage=storage??window.localStorage}catch{/* Storage is optional. */}
    this.refresh();
    if(!base)return;
    const regular=defaultSlot(base);
    this.active=slot||regular;
    const stored=this.entries.find(e=>e.id===this.active)?.atlas;
    if(stored&&base.theme===stored.theme&&base.seed===stored.seed&&
      (this.active!==regular||atlasIdentity(stored)===atlasIdentity(base)))this.current=stored;
    else {
      this.active=regular;
      const prior=this.entries.find(e=>e.id===regular)?.atlas;
      this.current=prior&&atlasIdentity(prior)===atlasIdentity(base)?prior:base;
      this.missing=!!slot;
    }
  }
  get currentSlot(){return this.active}
  list(){this.refresh();return this.entries.slice()}
  private write(id:string,atlas:Atlas) {
    // A map may have been opened in a different tab since our last visit.
    this.refresh();
    const next=[{id,atlas},...this.entries.filter(e=>e.id!==id)].slice(0,8);
    if(!this.storage)throw Error('No local storage');
    this.storage.setItem(shelf,JSON.stringify(next));
    this.entries=next;
  }
  add(input:unknown) {
    const atlas=playableAtlas(input);
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
    this.write(id,atlas);
    return {id,atlas};
  }
  save(atlas:Atlas) {
    if(!this.current||atlasIdentity(atlas)!==atlasIdentity(this.current))throw Error('Different coast');
    this.current=atlas;
    this.write(this.active,atlas);
  }
}
