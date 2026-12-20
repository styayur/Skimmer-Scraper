import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const pins = json('vendor/pins.json');
const lock = json('package-lock.json').packages;
const manifest = json('package.json');
const imports = {};
for (const [alias, pin] of Object.entries(pins)) {
  assert.match(alias, /^[a-z0-9-]+$/);
  assert.match(pin.archive, /^vendor\/[a-z0-9.-]+\.tgz$/);
  const bytes = readFileSync(pin.archive);
  assert.equal('sha512-' + createHash('sha512').update(bytes).digest('base64'), pin.integrity);
  const original = JSON.parse(execFileSync('tar', ['-xzOf', pin.archive, 'package/package.json']));
  for (const key of ['name', 'version', 'license', 'repository'])
    assert.equal(original[key], pin[key], alias + ' ' + key);
  assert.equal(original.type, 'module');
  for (const [name, version] of Object.entries(original.dependencies ?? {})) {
    // The three solvers share the client's patch release, as proposed by Dependabot #135.
    const expected = name === 'three-mesh-bvh' && version === '0.10.0' ? '0.10.1' : version;
    assert.equal(manifest.dependencies[name] ?? manifest.devDependencies[name], expected);
    assert.equal(lock['node_modules/' + name].version, expected);
  }
  for (const parent of ['vendor', 'vendor/' + alias])
    assert(!existsSync(parent + '/node_modules'), 'Remove stale workspace dependencies under ' + parent);
  const runtime = 'vendor/' + alias + '/runtime';
  for (const [key, conditions] of Object.entries(original.exports)) {
    const entry = imports['#' + alias + key.slice(1)] = {};
    for (const [condition, path] of Object.entries(conditions))
      entry[condition] = './' + runtime + '/' + path.slice(2);
  }
  rmSync(runtime, { recursive: true, force: true });
  mkdirSync(runtime, { recursive: true });
  execFileSync('tar', ['-xzf', pin.archive, '--strip-components=1', '-C', runtime]);
}
assert.deepEqual(manifest.imports, imports);
