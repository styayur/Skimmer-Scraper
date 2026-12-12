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
| Windows | Run 48933177900 built an x64 installer and exercised the installed WebView2 game in Mesh-only and Hybrid. Local hardware measurements, artifact identities and replay commands are recorded in PHASE1_REPORT.md. |
| Hardware | The physical 780M panel retains the early Hybrid p95 miss, Sakura order effects, and unsuccessful scope optimization. Final candidate b4a8406 Web measured 52.06 FPS / 22.60 ms p95 (Mesh-only) and 53.64 FPS / 22.40 ms p95 (Hybrid). The 55 FPS Web gate is open. See PHASE1_REPORT.md for the same-window comparisons, desktop measurements, 50-toggle retirement, screenshots and device details. |
| Evidence | The stacked qualification PR #115 carries tools, compressed chronological frames, digests and per-attempt outcomes. Read PHASE1_REPORT.md for current gate decisions and package access. |

Historical baselines are in evidence/*-baseline.json. Updating the audit of a new commit must produce new evidence.
