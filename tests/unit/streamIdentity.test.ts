import { afterEach, expect, it, vi } from 'vitest';
import { ChunkedWorldAdapter as RigidAdapter } from '#jielliuq-rigid/three';
import { ChunkedWorldAdapter as MorphAdapter } from '#jielliuq-morph/three';
import { ChunkedWorldAdapter } from '../../src/world/chunkedWorldAdapter';
import { WorldStreamer } from '../../src/world/worldStreamer';
import { buildWorldShareUrl, worldSettingsFromSearch } from '../../src/world/worldConfig';
import { bestStorageKey, scoreContextFor } from '../../src/game/storage';

afterEach(() => { vi.unstubAllEnvs(); });

function identity(url: string, mode: string) {
  vi.stubEnv('MODE', mode);
  const settings = worldSettingsFromSearch(url);
  const legacyMotion = new URLSearchParams(url).get('motion') === 'legacy';
  const source = { generate: async () => { throw Error('No requests expected'); }, dispose() {} };
  const world = new WorldStreamer(settings, { legacyMotion, source });
  try {
    return {
      adapter: world.adapter.constructor,
      score: bestStorageKey(scoreContextFor(settings, undefined, legacyMotion)),
      fingerprint: world.getFingerprint(),
      spawn: world.getDefaultSpawn(),
      share: buildWorldShareUrl('https://example.org/', settings),
    };
  } finally { world.dispose(); }
}

it('partitions the effective adapter, fingerprint and score, including an explicit motion rollback', () => {
  const base = '?theme=v2w091-estuary&seed=8131';
  const production = identity(base, 'production');
  const experiment = identity(base, 'convergence');
  const rollback = identity(base + '&motion=legacy', 'convergence');
  const development = identity(base, 'development');
  expect(development.adapter).toBe(MorphAdapter);
  expect(production.adapter).toBe(RigidAdapter);
  expect(production.score).toContain('rigid-070-release');
  expect(experiment.adapter).toBe(RigidAdapter);
  expect(rollback.adapter).toBe(ChunkedWorldAdapter);
  expect(identity(base + '&motion=legacy', 'production')).toEqual(rollback);
  expect(identity(base + '&motion=kinematogenesis', 'production')).toEqual(production);
  const variants = [production, experiment, rollback, development];
  expect(new Set(variants.map(v => v.score)).size).toBe(4);
  expect(new Set(variants.map(v => v.fingerprint)).size).toBe(4);
  expect(new Set(variants.map(v => v.share)).size).toBe(1);
  for (const variant of variants) expect(variant.spawn).toEqual(production.spawn);
});

it.each(['?seed=8131&preset=neon', '?theme=silk-expanse&seed=8131&world=ephemeral',
  '?theme=luminous-subterra&seed=987', '?theme=celestial-archipelago&seed=冰'])(
  'keeps the previous shared world and save key for %s', url => {
    const previous = identity(url, 'production');
    expect(previous.adapter).toBe(ChunkedWorldAdapter);
    expect(identity(url, 'convergence')).toEqual(previous);
    expect(identity(url + '&motion=legacy', 'convergence')).toEqual(previous);
    expect(identity(new URL(previous.share).search, 'production')).toEqual(previous);
  });
