# Local runtime packages

The three Jielliuq snapshots (including the aperture and continuity import aliases) and V2Wpro stream are private npm workspaces. Root workspace discovery links them without registry version requests. The manifests expose their real registry dependencies, including each solver's nested three-mesh-bvh. Keep security updates enabled.

Use npm ci with Node 24 and tar on PATH. Root postinstall checks each archive against vendor/pins.json and validates upstream identity, exports, dependency versions, lock links and licenses before unpacking under ignored runtime directories. No upstream lifecycle script runs. With lifecycle scripts disabled, run node scripts/local-packages.mjs before building.

For an upgrade, reproduce npm pack from the reviewed upstream revision. Update the checked-in archive, SHA-512 pin, matching workspace manifest and relevant release provenance together. Regenerate the lock with npm install --package-lock-only --ignore-scripts, then run npm ci, npm run licenses:update and npm run test:all. Review workspace dependency bumps against the upstream archive before merging. CI still compares packed terrain bytes and checks hybrid motion provenance.
