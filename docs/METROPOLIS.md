# Kinetic Metropolis integration

The development baseline for this study was Skimmer-Scraper v0.13.0, commit `a05b8f24cf75f668ab3f5bcc5d53cff20bbedd67`. On 2026-12-12, remote main was `8f6a6ce79bb3d8c0d672fea48f246019803d4d83`. That release contains source, static Web, Windows NSIS, manifest, SHA-256 sums and a waiver. The previous waiver applies to its own release. The project retains AGPL-3.0-only. [Release](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.13.0)

## Flight client contract

The host uses the V2Wpro `v2w-hybrid-world` version 1 schema. A release of a recipe identifies the world by `worldId`, `worldVersion` and uint32 `seed`. The frame is right-handed, Y up, in metres. All transforms in the first district equal the 4×4 column-major identity. Authored spawn position and toward are two world points. Bounds are closed world-space min/max AABBs. Import preserves authored coordinates.

Regions own chunks. Each chunk references resource IDs. Within one manifest each ID resolves to exactly one role, local content-addressed URI, lowercase SHA-256, byte length, MIME type, transform, bounds, provenance, license, dependencies, LOD, geometric error and required status. The host validates required resources and their dependency references before flight. Mesh GLB supplies appearance. The independent collision GLB supplies authoritative static geometry and authored surface IDs. Host collision queries use only its decoded triangles. Semantic and motion resources describe intended uses. Optional splats use an independent decode, upload and disposal lifetime.

V2Wpro declares the requested capability. Jielliuq interprets and solves it. Skimmer owns world lifetime, input and impact resolution. The host binds verified bytes to `{worldId,worldVersion,seed,collisionSha256,motionSha256,transformSha256,spawnSha256}`. The last two digests hash respectively 16 and six finite little-endian float64s in matrix order and position-then-toward order. Encode negative zero as positive zero. A trusted client qualification binds the observed identity to engine source and version, 120 Hz, 3.2 m radius, stock profile, static-surface capability and a reviewed replay digest. An incoming package cannot add a trusted qualification. Missing witnesses select Legacy. Missing, invalid or unsupported mandatory physics prevents admission.

Surface identity includes world epoch, collision chunk, generation, source digest and collider surface ID. A resident base lease pins the finite district. Query and trajectory leases delay disposal until release. World replacement cancels pending work, discards trajectory and capture state, revokes the old epoch and retires its resources before admitting new queries. A late visual load disposes its own result. Visual failure degrades to mesh flight with exactly the same collision, spawn and saved layout.

The optional renderer uses Spark 2.4.0 and the game's existing Three 0.187.0 WebGL2 renderer. Spark declares a Three peer range of at least 0.180.0. Draw and lifecycle checks in the composed game remain necessary. Distant assets use the same import transform as the explicit city and stay outside collision queries. Mesh-only mode uses the same city, spawn, contacts and player settings. [Spark 2.4.0](https://github.com/sparkjsdev/spark/releases/tag/v2.4.0)

The existing Jielliuq 0.5.0 package handles its verified finite-static world. A new asset requires validation against actual imported geometry and host capabilities. Original layouts, saved visits, Continuum and Aperture pins remain independently addressable. Semantic anchors are bounded data. The flight client checks what a companion can actually reach before accepting a route.

## Open questions at the 2026-12-12 baseline

For the later district measurements and their limits, see [Vertical Core qualification](../acceptance/metropolis/STATUS.md), the [historical review](../acceptance/colorful-history.md) and the [Colorful Worlds Alpha release notes](../release-notes/v0.14.0-alpha.1.md).

The Phase 1 package contains every physical surface of one finite district. The host can query the known-empty exterior while all collision triangles remain resident. Failure to decode the complete physical file blocks admission. Disposal revokes coverage. A trajectory must own a valid lease before the host accepts its step.

The skyline is a distant backdrop. With the camera inside the physical district bounds it uses the original world transform exactly. Outside those bounds its effective observation point approaches a 32-metre margin per axis, continuously in both directions. Each Gaussian must remain at least 128 m beyond that envelope, accounting for a three-standard-deviation extent. Camera position is sampled for this visual effect alone. Meshes, collision, spawn, motion, input and save identity retain the authored coordinates in the exterior as well.

| Work | Class | Acceptance still required |
| --- | --- | --- |
| [#70](https://github.com/styayur/Skimmer-Scraper/issues/70) | World Generation / Performance | Connected seeded layouts and long-life retirement, collision, resource and platform evidence |
| [#76](https://github.com/styayur/Skimmer-Scraper/issues/76) | Motion Engine | Occupied moving-panel handoff, clearance and recovery across geometry classes, speeds and aircraft |
| [#96](https://github.com/styayur/Skimmer-Scraper/issues/96) | Motion Engine / Product Experience | Actual first safe free-flight tick by the original 2.300 s gate on the fixed oblique S-curve, with positive and negative controls |
| [Draft #111](https://github.com/styayur/Skimmer-Scraper/pull/111) | Performance | Independent framebuffer change awaiting its owner's decision |

The browser shards and aggregate CI passed on `8f6a6ce`. Its Cargo and npm lockfile audit reported failure. Keep each result with the workflow and commit that produced it. [Checks](https://github.com/styayur/Skimmer-Scraper/commit/8f6a6ce79bb3d8c0d672fea48f246019803d4d83/checks)

## Original release requirements

The previous candidate records finite-static checks, software-browser integration and unresolved S-curve timing in `acceptance/continuum`. Metropolis requires its own seed and route panel, 0–3 companions, hybrid/mesh coverage, lifecycle and offline checks, Windows build, paired 1080p High Radeon 780M timing and memory, live controller and human city assessment. Keep unexecuted checks marked `NOT_EXECUTED`. A release uses published upstream pins, passing exact-main CI, manual Pages deployment with `expected_sha`, and verified Windows and itch.io artifacts.
