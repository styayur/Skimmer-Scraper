import { describe, expect, it } from 'vitest';
import { readWorldCatalogMetadata } from '../../src/world/imports/worldCatalogMetadata';

const catalog = {
  id: 'canopy', version: '1', author: 'V2Wpro contributors', source: 'examples/canopy.json',
  license: 'MIT', seed: 42, geometry: 'static', coordinates: 'RH-Y-up-meters',
  environment: { sky: '#ffaaaa', stone: '#334455', accent: '#abcdef', light: 1 },
};

describe('optional world catalog metadata', () => {
  it('retains bounded credits and independent environment without unknown fields', () => {
    expect(readWorldCatalogMetadata({ ...catalog, untrusted: '<script>' })).toEqual(catalog);
  });
  it('ignores absent, oversized or invalid identity without rejecting old geometry', () => {
    for (const value of [null, {}, { ...catalog, license: '' }, { ...catalog, author: 'a'.repeat(161) },
      { ...catalog, seed: -1 }, { ...catalog, geometry: 'dynamic' }, { ...catalog, id: '../canopy' }]) {
      expect(readWorldCatalogMetadata(value)).toBeUndefined();
    }
  });
  it('discards invalid environment independently of valid credits', () => {
    const { environment, ...credits } = catalog;
    expect(readWorldCatalogMetadata({ ...catalog, environment: { ...environment, light: Infinity } })).toEqual(credits);
  });
});
