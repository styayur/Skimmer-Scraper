import {createHash} from 'node:crypto';
import {readFile, readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import Ajv from 'ajv';
import {negotiateMotionCapabilities, observeStaticIdentity} from '#jielliuq-continuity';

const root = new URL('../', import.meta.url);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const schema = await readFile(new URL('public/contracts/hybrid-world-1.schema.json', root));
const validate = new Ajv().compile(JSON.parse(schema));
const vendor = await readFile(new URL('vendor/jielliuq-0.6.0-alpha.1.tgz', root));
for (const [folder, prefix, worldId] of [['metropolis', '', 'kinetic-metropolis'], ['verdant-abyss', 'verdant-', 'verdant-abyss']]) {
  const pkg = new URL('public/worlds/' + folder + '/', root);
  const reference = name => new URL('src/world/hybrid/' + prefix + name + '.json', root);
  const pin = JSON.parse(await readFile(reference('pin')));
  assert.match(pin.recipeSource, /^https:\/\/github\.com\/styayur\/V2Wpro\/tree\/[0-9a-f]{40}\/examples\//);
  assert.match(pin.qualificationSource, /^https:\/\/github\.com\/styayur\/Jielliuq\/blob\/[0-9a-f]{40}\/acceptance\/colorful-worlds\//);
  assert.equal(hash(vendor), pin.vendorSha256);
  assert.equal(hash(schema), pin.schemaSha256);
  const bytes = await readFile(new URL('manifest.json',pkg));
  assert.equal(hash(bytes),pin.manifestSha256,'Bundled manifest differs from reviewed layout');
  const manifest = JSON.parse(bytes);
  assert(validate(manifest),JSON.stringify(validate.errors));
  assert.equal(manifest.worldId, worldId);
  const assets = new Map();
  for (const asset of manifest.assets) {
    assert.match(asset.uri, /^assets\/[a-f0-9]{64}\.(glb|splat|json)$/);
    const content = await readFile(new URL(asset.uri,pkg));
    assert.equal(content.byteLength,asset.byteLength,asset.id);
    assert.equal(hash(content),asset.sha256,asset.id);
    assert(!assets.has(asset.role));
    assets.set(asset.role, {content, descriptor: asset});
  }
  assert.deepEqual((await readdir(new URL('assets/',pkg))).sort(), manifest.assets.map(a => a.uri.slice(7)).sort());
  const record = await readFile(reference('qualification'));
  assert.equal(hash(record), pin.qualificationSha256);
  const identity = await observeStaticIdentity({...manifest, transform: assets.get('collision').descriptor.transform,
    collisionBytes: assets.get('collision').content, motionBytes: assets.get('motion').content});
  const decision = negotiateMotionCapabilities({identity, geometry: 'finite-static', coordinates: 'RH-Y-up-meters',
    profile: manifest.motion.profile, required: manifest.motion.required, fixedHz: 120, bodyRadius: 3.2}, [JSON.parse(record)]);
  assert(decision.supported, decision.reason);
  if (prefix) assert.equal(hash(await readFile(new URL('tests/fixtures/verdant-schedules.json', root))), pin.schedulesSha256);
  console.log('Verified ' + worldId + ' schema, ' + assets.size + ' assets and motion record.');
}
