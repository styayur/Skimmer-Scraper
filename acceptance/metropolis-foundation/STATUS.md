# Phase 1 status

Work continues from the existing architecture branches. The release targets remain untagged by this phase. The vertical slice is one finite district.

| Work | Checkpoint |
| --- | --- |
| Contracts | The three architecture PRs carry the reconciled contract. V2Wpro owns package declarations, Jielliuq owns solver semantics, and Skimmer owns final admission, input, epochs and collision. See INTERFACE_CONTRACT.md. |
| Main audit | Run 48811753910 produced the original complete reports and three serde_json 1.0.154 advisories; npm reported zero. #113 merged on 2026-12-12 at 13:47 Shanghai under normal branch protection. The protected merge revision is 4e75a6c5872194c1b4a11f8309c9dd31f2c38f5c. The original failed job and unchanged rerun are preserved. |
| Existing PR 111 | Independent two-line framebuffer change. At the reviewed head the scene renders into the composer's offscreen targets. The final screen pass writes a full-screen quad. Performance and hardware approval belong to that PR. |
| Producer | V2Wpro #13, revision 272c0135. The final seed 11 district has six hashed assets, 72 collision nodes, five authored routes and 7,030 skyline splats. Three seeds passed geometry checks. Verify, 300-second endurance, Windows and macOS compatibility passed. |
| Solver | Jielliuq #6, revision 5f3c9907. The registered stock static-surface trace covers 360 steps, with gliding from tick 59 and flight again at tick 151. Dynamic and infinite-world motion remain outside its capability. |
| Game | Skimmer #114. Build 9d86d1d established offline admission, exact layout, separate lifetimes and active Sky Inversion. Build f32e53a retired the private Spark compute material. The final candidate b4a8406215aeb7ee331589bc241f96620b0374b2 also clears its two Three r187 render-list slots; six physical-device off checkpoints counted zero retained compute materials. All three builds share the same six district assets. |
| Windows | Run 48939830036 built and installed the final b4a8406 x64 package. The independently matched executable on a physical Radeon 780M reached 102.99 FPS / 10.70 ms p95 in Mesh-only and 106.12 FPS / 13.90 ms p95 in Hybrid. Earlier installs remain in the report. |
| Hardware | On the same Radeon 780M, ordinary Chrome measured 119.26/93.38 FPS in the 60-second Mesh-only/Hybrid flights and 103.33 FPS / 16.80 ms p95 over five minutes of Hybrid. The lower-cadence Web run reached 53.86 FPS over five minutes; even its empty foreground tab ranged from 52.30 to 56.80 FPS. A later automated launch also reached 112.74 FPS. The Web minimum remains open under the low-cadence condition. |
| Evidence | The stacked qualification PR #115 carries tools, compressed chronological frames, digests and per-attempt outcomes. Read PHASE1_REPORT.md for current gate decisions and package access. |

Historical baselines are in evidence/*-baseline.json. Updating the audit of a new commit must produce new evidence.
