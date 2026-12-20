import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import release from '../../src/world/kinetic/upstream.json';
import { KINETIC_CATALOG_SHA256 } from '../../src/world/kinetic/recipe';
import { downloadPartnerWorld, partnerFromSearch, partnerWorlds } from '../../src/platform/partnerWorlds';
import { WORLD_IMPORT_LIMITS } from '../../src/world/imports/worldManifest';
import desktop from '../../src-tauri/tauri.conf.json';
import continuum from '../../src/world/continuum/upstream.json';
import { MOTION_CAPABILITIES } from '#jielliuq';

const world = partnerWorlds[0]!;
const signal = new AbortController().signal;
afterEach(() => vi.unstubAllGlobals());

describe('confirmed partner downloads', () => {
  it('binds the public protocol, six-module library and downloadable worlds to the producer manifest', () => {
    const bytes = readFileSync(new URL('../../' + release.manifest, import.meta.url));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(release.manifestSha256);
    const manifest = JSON.parse(bytes.toString()) as {
      version: string; files: { path: string; bytes: number; sha256: string }[];
    };
    expect(manifest.version).toBe(release.version);
    const files = new Map(manifest.files.map(file => [file.path, file]));
    expect(files.get('examples/kinetic-flight-modules.json')?.sha256).toBe(KINETIC_CATALOG_SHA256);
    for (const world of partnerWorlds) {
      if (world.id === 'continuum') continue;
      const name = new URL(world.source).pathname.split('/').at(-1);
      expect(files.get('examples/' + name)).toMatchObject({bytes: world.bytes, sha256: world.sha256});
    }
  });
  it('binds the original Continuum asset and engine bytes to the producer capability contract', () => {
    const manifestBytes = readFileSync(continuum.manifest);
    const manifest = JSON.parse(manifestBytes.toString());
    const runtimeCapabilities = JSON.parse(readFileSync('public/contracts/jielliuq-surface-flow.json', 'utf8'));
    const bytes = readFileSync('tests/fixtures/v2w-continuum.glb');
    const packageBytes = readFileSync('vendor/jielliuq-0.5.0.tgz');
    const world = partnerFromSearch('?catalog=continuum')!;
    expect(world.source).toContain('/' + continuum.sourceCommit + '/');
    expect(bytes.length).toBe(world.bytes);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(world.sha256);
    expect(manifest.assets.glb).toEqual({ bytes: world.bytes, sha256: world.sha256 });
    expect(createHash('sha256').update(manifestBytes).digest('hex')).toBe(continuum.manifestSha256);
    expect(manifest.capabilities).toEqual({ ...MOTION_CAPABILITIES, source: continuum.generationMotionSource });
    expect(runtimeCapabilities).toEqual(MOTION_CAPABILITIES);
    expect(MOTION_CAPABILITIES.source).toBe(continuum.motion.source);
    expect(manifest.ruleRevision).toBe(continuum.ruleRevision);
    expect(createHash('sha256').update(packageBytes).digest('hex')).toBe(continuum.motion.packageSha256);
  });
  it('limits the desktop connection permission to the pinned producer repository path', () => {
    const repository = new URL('https://raw.githubusercontent.com/styayur/V2Wpro/');
    const directives = desktop.app.security.csp.split(';').map(value => value.trim().split(/\s+/));
    const connections = directives.filter(([name]) => name === 'connect-src');
    expect(connections).toHaveLength(1);
    expect(connections[0]!.slice(1).sort()).toEqual([
      "'self'", 'ipc:', 'http://ipc.localhost', 'https://ipc.localhost', 'blob:', 'data:',
      'https://api.deepseek.com', 'https://api.openai.com', repository.href,
    ].sort());
    for (const world of partnerWorlds) {
      const source = new URL(world.source);
      expect(source.origin).toBe(repository.origin);
      expect(source.pathname).toMatch(/^\/styayur\/V2Wpro\/[a-f0-9]{40}\/examples\/[a-z0-9-]+\.glb$/);
    }
  });
  it('resolves only catalog IDs and never dereferences a URL from a link', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(partnerFromSearch('?catalog=contact-deck')?.id).toBe('contact-deck');
    expect(partnerFromSearch('?catalog=https%3A%2F%2Fexample.com')).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(0);
  });

  it('bounds each decoded chunk, including responses with a missing or misleading length', async () => {
    for (const [body, headers] of [
      [world.bytes - 1, {}], [world.bytes + 1, {}], [world.bytes, { 'Content-Length': '1' }],
      [world.bytes + 1, { 'Content-Length': String(world.bytes) }],
    ] as const) {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array(body), { headers: { ...headers } })));
      await expect(downloadPartnerWorld(world, signal)).rejects.toThrow();
    }
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(downloadPartnerWorld({ ...world, bytes: WORLD_IMPORT_LIMITS.bytes + 1 }, signal)).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(0);
  });

  it('gets exactly the confirmed bytes without credentials, referrer or redirects', async () => {
    const bytes = new Uint8Array(world.bytes).fill(37);
    const fetch = vi.fn(async () => new Response(bytes));
    vi.stubGlobal('fetch', fetch);
    expect(new Uint8Array(await downloadPartnerWorld(world, signal))).toEqual(bytes);
    expect(fetch).toHaveBeenCalledWith(world.source, { signal, credentials: 'omit',
      method: 'GET', redirect: 'error', referrerPolicy: 'no-referrer' });
  });
});
