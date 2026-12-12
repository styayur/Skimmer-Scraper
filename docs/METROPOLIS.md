# Kinetic Metropolis integration

The development baseline is Skimmer-Scraper v0.13.0, commit `a05b8f24cf75f668ab3f5bcc5d53cff20bbedd67`. On 2026-12-12, remote main was `8f6a6ce79bb3d8c0d672fea48f246019803d4d83`. The official release contains source, static Web, Windows NSIS, manifest, SHA-256 sums and a waiver. The previous waiver applies to its own release. The project retains AGPL-3.0-only. [Release](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.13.0)

## Flight client contract

The client will package an immutable V2Wpro city locally. The manifest describes metres, right-handed Y up, an authored spawn, district ownership, explicit structural geometry and optional skyline splats. The base geometry supplies bounded GLB analysis, collision and semantic indexing through the existing world importer. All required assets must pass byte-length, SHA-256 and format checks before admitting flight. The finite city holds base collision resident until world replacement. Progressive skyline resources acquire separate leases. Expired asynchronous loads must release their resources without changing the active world.

The optional renderer uses Spark 2.4.0 and the game's existing Three 0.187.0 WebGL2 renderer. Spark declares a Three peer range of at least 0.180.0. Draw and lifecycle checks in the composed game remain necessary. Distant assets use the same import transform as the explicit city and stay outside collision queries. Mesh-only mode uses the same city, spawn, contacts and player settings. [Spark 2.4.0](https://github.com/sparkjsdev/spark/releases/tag/v2.4.0)

The existing Jielliuq 0.5.0 package handles its verified finite-static world. A new asset requires validation against actual imported geometry and host capabilities. Original layouts, saved visits, Continuum and Aperture pins remain independently addressable. Semantic anchors are bounded data. The flight client checks what a companion can actually reach before accepting a route.

## Open work on main

| Work | Class | Acceptance still required |
| --- | --- | --- |
| [#70](https://github.com/styayur/Skimmer-Scraper/issues/70) | World Generation / Performance | Connected seeded layouts and long-life retirement, collision, resource and platform evidence |
| [#76](https://github.com/styayur/Skimmer-Scraper/issues/76) | Motion Engine | Occupied moving-panel handoff, clearance and recovery across geometry classes, speeds and aircraft |
| [#96](https://github.com/styayur/Skimmer-Scraper/issues/96) | Motion Engine / Product Experience | Actual first safe free-flight tick by the original 2.300 s gate on the fixed oblique S-curve, with positive and negative controls |
| [Draft #111](https://github.com/styayur/Skimmer-Scraper/pull/111) | Performance | Independent framebuffer change awaiting its owner's decision |

Main's browser shards and aggregate CI passed at the audited SHA. Its Cargo and npm lockfile audit reported failure. Keep each result with the workflow and commit that produced it. [Checks](https://github.com/styayur/Skimmer-Scraper/commit/8f6a6ce79bb3d8c0d672fea48f246019803d4d83/checks)

## Release evidence

The previous candidate records finite-static checks, software-browser integration and unresolved S-curve timing in `acceptance/continuum`. Metropolis requires its own seed and route panel, 0–3 companions, hybrid/mesh coverage, lifecycle and offline checks, Windows build, paired 1080p High Radeon 780M timing and memory, live controller and human city assessment. Keep unexecuted checks marked `NOT_EXECUTED`. A release uses published upstream pins, passing exact-main CI, manual Pages deployment with `expected_sha`, and verified Windows and itch.io artifacts.
