import { expect, it } from 'vitest';
import { worldSettingsFromSearch, buildWorldShareUrl } from '../../src/world/worldConfig';
import { MorphChunkGenerator } from '../../src/world/morphChunk';
import { integrated } from '../../src/world/integration';

it('pins the generator to the URL and rejects stale or divergent worker packets', () => {
  expect(integrated('v2w092-estuary')).toBe(false);
  expect(integrated('unknown.glb')).toBe(false);
  for (const theme of ['snowmelt','estuary','celestial-archipelago','silk-expanse','luminous-subterra']) {
    const settings = worldSettingsFromSearch('?theme=v2w091-'+theme+'&seed=8131');
    expect(integrated(settings.theme)).toBe(true);
    expect(buildWorldShareUrl('https://example.org/',settings)).toContain('theme=v2w091-'+theme);
    const gen=new MorphChunkGenerator(settings);
    const p=gen.prepare(0,-1,0);
    const chunk=gen.assemble(p);
    expect(chunk.stats.collisionTriangles).toBe(chunk.stats.renderTriangles);
    expect(() => gen.assemble({...p,seed:1})).toThrow(/binding/);
    const broken=structuredClone(p);
    broken.collision.attributes[0].array=broken.collision.attributes[0].array.slice();
    broken.collision.attributes[0].array[0]+=1;
    expect(() => gen.assemble(broken)).toThrow(/binding/);
    gen.dispose();
  }
});
