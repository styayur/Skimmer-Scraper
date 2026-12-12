# Hybrid world foundation qualification

This evidence tracks the single finite Vertical Core district. The reviewed compiler, solver and host changes are in [V2Wpro #13](https://github.com/styayur/V2Wpro/pull/13), [Jielliuq #6](https://github.com/styayur/Jielliuq/pull/6) and [Skimmer #114](https://github.com/styayur/Skimmer-Scraper/pull/114).

The first hardware panel runs the published v0.13.0 site and the earlier 3f26b77 game build using Chrome on an actual Radeon 780M. Inspect hardware/index.json for source identity, frame percentiles, resource counters, checksums and limitations per attempt. Compressed samples contain chronological frame intervals and per-second measurements. The initial measurements predate the geometric coverage, lease and artwork revisions.

On Windows, install the tested game checkout's locked dependencies with npm ci. The harness launches a fresh browser profile. It obtains renderer identity from the game canvas, checks the game entry hash against the selected distribution and checks foreground focus throughout the measured interval. The skyline toggle test visits both modes repeatedly and verifies physical identity before unloading the world. World placement during the two-lane district circuit uses the game's QA pose control. The intervals spent placing the aircraft are excluded from the timing distribution. The flight engine and renderer run normally between placements. Windows process memory counters include browser overhead.

Supply absolute paths to the game checkout and its built dist. The output directory must be new. The case changes to Mesh-only when visual=mesh.

```powershell
node measure-flight.mjs --repo $Game --dist $Dist --sha $Source --query 'district=vertical-core&visual=hybrid' --city --seconds 60 --cycles 12 --output $FreshOutput
python verify-exchange.py $ProducerPackage $BundledPackage $SolverEvidence
```

The solver evidence folder contains qualification.json, replay.json and evidence.json. The exchange check independently reads both copies of every asset, recalculates the collision and spawn identities, resolves route surface IDs and checks the replay byte hash.
