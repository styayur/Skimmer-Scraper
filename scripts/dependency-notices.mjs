import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const lockText = (await readFile(new URL('package-lock.json', root), 'utf8')).replaceAll('\r\n', '\n');
const lock = JSON.parse(lockText);
const packages = Object.entries(lock.packages).filter(([path, entry]) => {
    if (!entry.link) return !!path;
    // Count each private workspace at its canonical location, never omit its license.
    if (!lock.packages[''].workspaces.includes(entry.resolved) ||
        path !== 'node_modules/' + entry.resolved.split('/').at(-1) ||
        !lock.packages[entry.resolved]?.license) throw new Error('Unexpected link: ' + path);
    return false;
  })
  .sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)
  .map(([path, metadata]) => {
    if (!metadata.license) throw new Error(`Missing dependency license: ${path}`);
    return { path, version: metadata.version, license: metadata.license, optional: !!metadata.optional };
  });
const inventory = JSON.stringify({
  packageLockSha256: createHash('sha256').update(lockText).digest('hex'),
  packageLockNormalization: 'LF',
  packages,
}, null, 2) + '\n';
const destination = new URL('licenses/DEPENDENCIES.json', root);
if (process.argv.includes('--check')) {
  const existing = (await readFile(destination, 'utf8')).replaceAll('\r\n', '\n');
  if (existing !== inventory) throw new Error('Dependency notices are stale. Run npm run licenses:update.');
} else {
  await writeFile(destination, inventory);
}
console.log(`Dependency notices verified: ${packages.length} packages.`);
