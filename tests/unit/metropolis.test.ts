import {describe, it, expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {readDistrictManifest} from '../../src/world/hybrid/package';
import {backdropOffset} from '../../src/render/districtSkyline';

const bytes = readFileSync('public/worlds/metropolis/manifest.json','utf8');
const encoded = (m: unknown) => new TextEncoder().encode(JSON.stringify(m)).buffer;
describe('finite Metropolis district', () => {
  it('preserves authored 3D headings and rejects ambiguous framing or provenance', () => {
    const m = JSON.parse(bytes);
    m.spawn.toward[1] += 5;
    expect(readDistrictManifest(encoded(m)).spawn.toward).toEqual(m.spawn.toward);
    expect(() => readDistrictManifest(encoded({...m,spawn:{position:m.spawn.position,toward:m.spawn.position}}))).toThrow();
    m.assets[0].source = {message:'untyped'};
    expect(() => readDistrictManifest(encoded(m))).toThrow();
  });
  it('retains authored placement throughout the district and bounds directional parallax on long flights', () => {
    for (const eye of [-171,-40,0,168]) expect(backdropOffset(eye,-171,168)).toBe(0);
    for (const eye of [-1000000,-800,800,1000000]) {
      const effective = eye - backdropOffset(eye,-171,168);
      expect(effective).toBeGreaterThan(-203);
      expect(effective).toBeLessThan(200);
    }
    expect(backdropOffset(168.001,-171,168)).toBeLessThan(0.00001);
  });
});
