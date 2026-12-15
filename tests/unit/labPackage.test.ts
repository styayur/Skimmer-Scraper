import { expect, it } from 'vitest';
import { matchesLabBounds, readLabFolder } from '../../src/world/hybrid/labPackage';
import { readFileSync } from 'node:fs';
import { sha256 } from '../../src/world/hybrid/package';

it('admits only a small outward pad for lab collision',()=>{
  expect(matchesLabBounds([2],[1.95],'min')).toBe(true);
  expect(matchesLabBounds([2],[1.95],'max')).toBe(false);
  expect(matchesLabBounds([2],[2.051],'max')).toBe(false);
});

it('keeps experimental identity local and rejects wrong bytes and directory ambiguity',async()=>{
  const m=JSON.parse(readFileSync('public/worlds/verdant-abyss/manifest.json','utf8'));
  m.generator.name='V2Wpro Morphogenesis Lab';
  m.assets=m.assets.filter((a:{required:boolean})=>a.required);
  m.chunks[0].assetIds=m.assets.map((a:{id:string})=>a.id);
  const file=(p:string,data:string|ArrayBuffer)=>Object.assign(new File([data],'local'),{webkitRelativePath:'root/'+p});
  const manifest=file('manifest.json',JSON.stringify(m));
  const a=m.assets[0], changed=file(a.uri,new ArrayBuffer(a.byteLength));
  const folder=await readLabFolder([manifest,changed]);
  expect(folder.entry.hash).toBe(await sha256(await manifest.arrayBuffer()));
  await expect(folder.asset(a,new AbortController().signal)).rejects.toThrow('Changed');
  await expect(readLabFolder([manifest,manifest])).rejects.toThrow('Duplicate');
});
