# Local runtime packages

Node package imports point directly to four local archives after extraction. The three Jielliuq snapshots and V2Wpro stream are versioned in pins.json. No local names or workspace paths are npm dependencies. The registry graph remains visible to npm audit and Dependabot.

Use Node 24 with tar on PATH and run npm ci. Remove old vendor/*/node_modules from the previous workspace layout first. Root postinstall authenticates the archives against SHA-512 pins and checks package identity, licenses, export paths and external dependencies. No upstream script runs. With scripts disabled run node scripts/local-packages.mjs before building.

The three Jielliuq snapshots declare three-mesh-bvh 0.10.0. They now share the client's 0.10.1 patch as proposed in #135. A further version change requires compatibility review of the collision and imported-world tests. The lock contains one implementation. The notice manifest covers every registry package and each original archive, with separate digests for both dependency sources.

For upgrades reproduce npm pack from the reviewed upstream revision. Update archives, pins, package imports and provenance together. Regenerate the lock for registry changes. Run npm ci, npm run licenses:update and npm run test:all. Review notices before merge. CI also compares packed terrain bytes and checks hybrid motion provenance.
