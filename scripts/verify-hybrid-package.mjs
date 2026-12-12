import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import Ajv from 'ajv';

const root = new URL('../', import.meta.url);
const pkg = new URL('public/worlds/metropolis/', root);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const pin = JSON.parse(await readFile(new URL('src/world/hybrid/pin.json', root), 'utf8'));
const bytes = await readFile(new URL('manifest.json',pkg));
assert.equal(hash(bytes),pin.manifestSha256,'Bundled manifest differs from reviewed layout');
const schema = JSON.parse(await readFile(new URL('public/contracts/hybrid-world-1.schema.json', root),'utf8'));
const validate = new Ajv().compile(schema), manifest = JSON.parse(bytes);
assert(validate(manifest),JSON.stringify(validate.errors));
for (const asset of manifest.assets) {
  const content = await readFile(new URL(asset.uri,pkg));
  assert.equal(content.byteLength,asset.byteLength,asset.id);
  assert.equal(hash(content),asset.sha256,asset.id);
}
console.log('Verified district schema and '+manifest.assets.length+' immutable assets.');
