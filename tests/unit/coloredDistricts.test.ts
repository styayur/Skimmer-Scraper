import {expect, it} from 'vitest';
import {clearDistrict, districts, hybridEnabled, saveDistrict, startingDistrict} from '../../src/world/hybrid/districts';

it('restores historical district saves and keeps each layout, explicit URL and visual override separate', () => {
  const [canyon, city] = districts;
  const data = new Map([['skimmer-scraper.metropolis.v1', city.hash]]);
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  } as unknown as Storage;
  const visit = (query = '') => startingDistrict(new URLSearchParams(query), storage);
  expect(visit()).toBe(city);
  expect(visit('district=verdant-abyss')).toBe(canyon);
  expect(visit('district=unknown')).toBeUndefined();
  expect(visit('theme=city')).toBeUndefined();
  expect(visit('catalog=continuum')).toBeUndefined();
  expect(visit('seed=11')).toBeUndefined();
  saveDistrict(storage, canyon.hash, false, false);
  expect(visit()).toBe(city);
  saveDistrict(storage, canyon.hash, false, true);
  expect(visit()).toBe(canyon);
  expect(hybridEnabled(canyon, new URLSearchParams(), storage)).toBe(false);
  expect(hybridEnabled(city, new URLSearchParams(), storage)).toBe(true);
  expect(hybridEnabled(canyon, new URLSearchParams('visual=hybrid'), storage)).toBe(true);
  expect(() => saveDistrict(storage, 'wrong', true, true)).toThrow();
  clearDistrict(storage);
  expect(visit()).toBeUndefined();
});
