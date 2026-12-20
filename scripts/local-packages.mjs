import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const pins = json('vendor/pins.json');
const lock = json('package-lock.json').packages;
assert.deepEqual(json('package.json').workspaces, Object.keys(pins).map(name => 'vendor/' + name));
for (const [name, pin] of Object.entries(pins)) {
  const dir = 'vendor/' + name;
  const local = json(dir + '/package.json');
  const bytes = readFileSync(pin.archive);
  assert.equal('sha512-' + createHash('sha512').update(bytes).digest('base64'), pin.integrity);
  const original = JSON.parse(execFileSync('tar', ['-xzOf', pin.archive, 'package/package.json']));
  assert.equal(original.name, pin.name);
  assert.equal(local.name, name);
  assert.equal(local.private, true);
  for (const key of ['version', 'license', 'type', 'repository', 'dependencies'])
    assert.deepEqual(local[key], original[key], name + ' ' + key);
  const exports = structuredClone(original.exports);
  for (const conditions of Object.values(exports))
    for (const key of Object.keys(conditions))
      conditions[key] = conditions[key].replace(/^\.\//, './runtime/');
  assert.deepEqual(local.exports, exports);
  assert.deepEqual(lock['node_modules/' + name], { resolved: dir, link: true });
  for (const key of ['version', 'license', 'dependencies']) assert.deepEqual(lock[dir][key], local[key]);
  const runtime = dir + '/runtime';
  rmSync(runtime, { recursive: true, force: true });
  mkdirSync(runtime);
  execFileSync('tar', ['-xzf', pin.archive, '--strip-components=1', '-C', runtime]);
}
