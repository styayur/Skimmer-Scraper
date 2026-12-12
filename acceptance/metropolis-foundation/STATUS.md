# Phase 1 status

Work continues from the existing architecture branches. The release targets remain untagged by this phase. The vertical slice is one finite district.

| Work | Checkpoint |
| --- | --- |
| Contracts | The three architecture PRs carry the reconciled contract. V2Wpro owns package declarations, Jielliuq owns solver semantics, and Skimmer owns final admission, input, epochs and collision. See INTERFACE_CONTRACT.md. |
| Main audit | Run 48811753910 produced complete Cargo and npm reports for 8f6a6ce79bb3d8c0d672fea48f246019803d4d83. Three RustSec findings refer to serde_json 1.0.154. npm reported zero. The remediation changes the exact dependency pin and resolved checksum. Preserve the original reports in evidence/run-48811753910. |
| Existing PR 111 | Independent two-line framebuffer change. At the reviewed head the scene renders into the composer's offscreen targets. The final screen pass writes a full-screen quad. Performance and hardware approval belong to that PR. |
| Producer | V2Wpro #13, revision 272c0135. The final seed 11 district has six hashed assets, 72 collision nodes, five authored routes and 7,030 skyline splats. Three seeds passed geometry checks. Verify, 300-second endurance, Windows and macOS compatibility passed. |
| Solver | Jielliuq #6, revision 5f3c9907. The registered stock static-surface trace covers 360 steps, with gliding from tick 59 and flight again at tick 151. Dynamic and infinite-world motion remain outside its capability. |
| Game | Skimmer #114. Pinned build 9d86d1d includes Spark 2.4.0, offline district admission, exact layout, separate visual/physical lifetimes, stale load cleanup and real Sky Inversion. Browser occlusion queries verified visible skyline samples. |
| Windows | Run 48933177900 built an x64 installer and exercised the installed WebView2 game in Mesh-only and Hybrid. Local hardware measurements, artifact identities and replay commands are recorded in PHASE1_REPORT.md. |
| Hardware | The physical 780M Web panel preserved the Hybrid p95 miss and the Sakura first-pair regression. One district remains in scope while repeat-order tests and an isolated Spark optimization examine the gate. |
| Evidence | The stacked qualification PR #115 carries tools, compressed chronological frames, digests and per-attempt outcomes. Read PHASE1_REPORT.md for current gate decisions and package access. |

Historical baselines are in evidence/*-baseline.json. Updating the audit of a new commit must produce new evidence.
