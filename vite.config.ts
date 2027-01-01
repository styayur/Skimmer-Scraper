import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import packageInfo from './package.json' with { type: 'json' };
const { version } = packageInfo;

// Build provenance is a separate asset: documentation/evidence commits do not
// alter the flight bundle. Never import or spread process.env into client code.
const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim();
interface Revision { sourceCommit: string; sourceCommitTime: string; dirty: boolean }
const revision: Revision = existsSync('.git')
  ? { sourceCommit: git('rev-parse', 'HEAD'), sourceCommitTime: git('show', '-s', '--format=%cI', 'HEAD'), dirty: spawnSync('git', ['diff', '--quiet', 'HEAD']).status !== 0 }
  : JSON.parse(readFileSync('SOURCE_REVISION.json', 'utf8')) as Revision;
const { sourceCommit, sourceCommitTime, dirty } = revision;
const buildInfo = { version, sourceCommit, sourceCommitTime, dirty,
  sourceUrl: `https://github.com/styayur/Skimmer-Scraper/tree/${sourceCommit}`,
  toolchain: { node: process.version, platform: process.platform, architecture: process.arch },
};

export default defineConfig(({ mode }) => ({
  // Keep the installed recipe and world URLs untouched in the normal build.
  resolve: mode === 'morphogenesis' ? { alias: {
    '#v2w-stream': fileURLToPath(new URL('./vendor/v2w-stream-morph/runtime/index.js', import.meta.url)),
  }} : undefined,
  base: './',
  worker: { format: 'es' },
  plugins: [{
    name: 'release-provenance-and-notices',
    transformIndexHtml: html => html.replaceAll('%SKIMMER_VERSION%', version).replaceAll('%SKIMMER_SOURCE_URL%', buildInfo.sourceUrl),
    generateBundle: { order: 'post', handler(_options, bundle) {
      // Vite rewrites preload references after transformIndexHtml. Hash the final JS bytes.
      const html = bundle['index.html'];
      const entry = Object.values(bundle).find(item => item.type === 'chunk' && item.isEntry && item.facadeModuleId?.endsWith('/index.html'));
      if (html?.type !== 'asset' || typeof html.source !== 'string' || entry?.type !== 'chunk') throw Error('Missing game entry');
      const binary = { url: entry.fileName, bytes: Buffer.byteLength(entry.code),
        sha256: createHash('sha256').update(entry.code).digest('hex') };
      const metadata = JSON.stringify({ version, sourceCommit, dirty, binary }).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
      html.source = html.source.replace('</head>', `<meta name="skimmer-flight-build" content="${metadata}">\n  </head>`);
      for (const file of ['LICENSE', 'CREDITS.md', ...readdirSync('licenses').sort().map(name => `licenses/${name}`)]) {
        this.emitFile({ type: 'asset', fileName: file, source: readFileSync(file) });
      }
      this.emitFile({ type: 'asset', fileName: 'build-info.json', source: `${JSON.stringify(mode === 'morphogenesis' ? {...buildInfo, experiment:mode} :
        mode === 'convergence' || mode === 'production' ? {
          ...buildInfo, ...(mode === 'convergence' ? { experiment: mode } : {}),
          streamPrefix: 'v2w091-', streamEngine: 'jielliuq/0.7.0', provider: 'v2w-stream/0.9.1',
          continuum: { prefix: 'v2w015-', provider: 'v2w-stream/0.15.0', engine: 'jielliuq/0.12.0' },
          horizons: { prefix: 'v2w014-', provider: 'v2w-stream/0.14.0', engine: 'jielliuq/0.11.0' },
          tidal: { prefix: 'v2w013-', provider: 'v2w-stream/0.13.0', engine: 'jielliuq/0.10.0' },
        } : buildInfo, null, 2)}\n` });
    } },
  }],
  // The complete source is linked above. Asset modules can emit different
  // synthetic references in their source maps across identical builds.
  build: { target: 'es2022', sourcemap: false },
}));
