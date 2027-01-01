# Release acceptance

For 0.22.0, see [Horizons](HORIZONS.md), [flight recordings](EMERGENCE.md#recording-horizons), [Windows installer checks](windows-desktop.md) and [deployment](DEPLOYMENT.md). The reports below describe earlier builds. Check [GitHub Releases](https://github.com/styayur/Skimmer-Scraper/releases) for published versions.

## v0.7.0

The hardware report covers the release candidate, all eight native quality and wingmate combinations, CPU throttling, concurrent Kokoro speech and sustained flight. The release attachment `v0.7.0.json` records the deployed revision, public browser checks, hosted file digests and independent source rebuild. [Hardware and flight results](V070-ACCEPTANCE.md) · [Matched camera views](../evidence/v0.7/visual-comparison.jpg)

## v0.6.0

[Integrated verification](../acceptance/v0.6/integrated.json) records the
tested feature tree, five world crossings, GLB replay, browser voice behavior
and 18-minute native flight. The stable GitHub Release includes the public
Pages verification and the source and archive hashes in `v0.6.0.json`.
[GitHub Releases](https://github.com/styayur/Skimmer-Scraper/releases)

## v0.5.0

The release requires full Chromium regression, native moving-flight GPU
measurements, two complete Sky Inversion journeys, import and disposal checks,
and a flight of at least 15 minutes. Ordinary CI uses simulated audio input and
provider responses. Native DeepSeek evidence separately records the official
ASR, model and TTS calls. [Voice acceptance](../acceptance/v0.5/pr8-voice.json)

| Phase | Evidence |
| --- | --- |
| Input and physical gamepad | [PR1](../acceptance/v0.5/pr1-navigation.json) |
| Defaults, cameras and migration | [PR2](../acceptance/v0.5/pr2-experience.json) |
| Unified dense generator | [PR3](../acceptance/v0.5/pr3-city.json) |
| Continuous inversion and mirror scene | [PR4](../acceptance/v0.5/pr4-sky.json) |
| Local GLB worlds | [PR5](../acceptance/v0.5/pr5-world.json) |
| Dynamic collisions | [PR6](../acceptance/v0.5/pr6-motion.json) |
| Live model dialogue | [PR7](../acceptance/v0.5/pr7-radio.json) |
| Voice radio | [PR8](../acceptance/v0.5/pr8-voice.json) |
| Candidate integration and hardware QA | [PR9](../acceptance/v0.5/pr9-integration.json) |

The candidate's `v0.5.0-rc.1.json` binds merged source, browser and hardware
evidence, archive hashes and the deployment gate. The stable `v0.5.0.json`
also requires a production smoke test and the exact Pages deployment run.
[GitHub Releases](https://github.com/styayur/Skimmer-Scraper/releases)

## v0.3 candidate acceptance

The final candidate report is [acceptance/v0.3.0.json](../acceptance/v0.3.0.json).
Local verification passed 132 unit tests and 26 Playwright tests. Moving-flight
measurements on a Radeon 780M, five-world resource checks, three-browser v0.2 migration,
live model calls and the replay of a recorded Relay decision are
documented in [V030-QA.md](V030-QA.md). The release manifest records the required CI runs and source SHA.

At the time of this report, controls, art, AI teamwork and transition pacing
still awaited human review. The longest WORLD_SWAP frame in the measurement
window took 58.3 ms. Earlier captures included PNG readback. Physical gamepad
acceptance was unverified. The candidate left v0.2.0 in production.

## v0.1.0 acceptance

Status: **release candidate accepted for source/GitHub Pages preview** on 2026-11-08. Cloudflare Pages
was never published. That deployment path is cancelled and is not claimed as complete.

### Requirement matrix

| Requirement | Implementation | Evidence | State |
| --- | --- | --- | --- |
| Original 3D close-surface flight game | Fixed-step arcade flight, chase camera, procedural city | `tests/unit/flightModel.test.ts`, `tests/e2e/flight.spec.ts` | PASS |
| Buildings, roofs, ground, islands, bridges are surfaces | Merged world collision geometry + per-chunk BVH | `src/world/proceduralCity.ts`, `tests/unit/chunkedWorldAdapter.test.ts` | PASS |
| 5 second grace, proximity reset, collision failure | Pure run-rule state machine | `tests/unit/runRules.test.ts`, `tests/e2e/proximity.spec.ts` | PASS |
| Survival time and local best only | localStorage + failure settlement | `tests/unit/storage.test.ts`, `tests/e2e/proximity.spec.ts` | PASS |
| Instant retry | R key and failure button | `tests/e2e/proximity.spec.ts` | PASS |
| Local GLB import, no account/upload | GLB validator + IndexedDB + browser request audit | `tests/e2e/model-import.spec.ts`, `docs/MODELS.md` | PASS |
| TypeScript/Three/Vite/BVH/Vitest/Playwright | Declared stack and automated suites | `package.json`, `package-lock.json` | PASS |
| WebGL2 default rendering | Explicit WebGL2 context creation | `tests/e2e/release.spec.ts` | PASS |
| Fixed timestep and repeatable debug input | FixedStepRunner, ScriptedInputSource, debug advance | `tests/unit/fixedStep.test.ts`, debug bridge | PASS |
| Separate flight, collision, world adapter, render modules | Module boundaries under `src/` | `docs/ARCHITECTURE.md`, source review | PASS |
| Static site | Vite `dist/` published by GitHub Pages | `.github/workflows/deploy-github-pages.yml` | PASS — see public HTTPS row |
| Public HTTPS build | GitHub Pages workflow | `.github/workflows/deploy-github-pages.yml`, `evidence/v0.1.0-live-pages-verification.json` | PASS — HTTP 200 + WebGL2 flight smoke |
| Cloudflare Pages | Dedicated workflow and Wrangler config removed | `docs/DEPLOYMENT.md` | CANCELLED — not a release host |
| Real-GPU performance acceptance | Not performed | Headless report identifies SwiftShader | NOT CLAIMED |

### Browser evidence

- `evidence/phase-4-v0.1.0-title.png` — desktop title.
- `evidence/phase-4-v0.1.0-flight.png` — active WebGL2 flight and HUD.
- `evidence/phase-4-v0.1.0-mobile.png` — 390 px responsive title.
- `evidence/phase-4-v0.1.0-webgl2-error.png` — explicit unsupported-renderer state.
- `evidence/phase-4-v0.1.0-runtime.json` — WebGL vendor/version, renderer statistics and snapshot.
- `acceptance/phase-4.json` — command results, test counts, deliverables and evidence hashes.
- `acceptance/v0.1.0.json` — final release summary with deployment status.
- `evidence/v0.1.0-live-pages-verification.json` and `evidence/v0.1.0-live-pages-*.png` — public HTTPS verification.

### Runtime snapshot

The release test records the environment instead of asserting a GPU target. On the CI/headless path,
WebGL2 may use SwiftShader. Browser tests prove page integration, rule behavior and visual output; they
do not prove real-hardware frame rate, thermal behavior or mobile GPU performance.

### Manual/blocked gates

1. **Cloudflare Pages:** cancelled. Do not configure API tokens, an account ID, or a Pages project.
   GitHub Pages is the release host. No Cloudflare deployment is claimed.
2. **Real-GPU benchmark:** must run on named hardware/browser with frame-time capture and quality
   settings recorded. This release deliberately does not substitute software rendering for that gate.
3. **Subjective visual QA on target hardware:** desktop screenshots were inspected in Chromium; a final
   human pass on representative displays remains advisable.

## v0.2 acceptance progress

Each phase PR updated the status. The reports under `acceptance/v0.2/` use
command exit codes and Playwright evidence from `scripts/run-v02-acceptance.mjs`.

| Phase | Automated checks | Browser evidence | State |
| --- | --- | --- | --- |
| 1 — Flight Experience | cockpit/chase, FOV bounds, proximity preferences | `evidence/v0.2/phase-1-*` | PASS |
| 2 — Seeded Procedural City | seed determinism, ordering, terrain seams, share URLs | `evidence/v0.2/phase-2-*` | PASS |
| 3 — Infinite World Streaming | 15-minute simulated flight, cancellation, BVH/active bounds, geometry disposal, floating origin, stream-buffer timer pause | `evidence/v0.2/phase-3-*` | PASS |
| 4 — Ephemeral World | stable/ephemeral round trip, bounded LRU revisions, revision-free boundaries, mode-isolated scores | `evidence/v0.2/phase-4-*` | PASS |
| 5 — Final QA / Release | 30/60/144 FPS consistency, software frame proxy, real AMD 780M benchmark, live GitHub Pages verification | `acceptance/v0.2.0.json`, `evidence/v0.2.0-*` | PASS |

Phase 3 browser counters are integration evidence from headless Chromium. The run environment may use
SwiftShader, so `evidence/v0.2/phase-3-runtime.json` is not a real-GPU frame-time or GPU-memory
certification. GPU reclamation still requires a named hardware/browser performance pass in the final
phase.

The streaming design, lifetime rules and resource ownership are documented in
[STREAMING.md](STREAMING.md). World-memory rules and their bounded-history guarantee are documented
in [EPHEMERAL.md](EPHEMERAL.md).

### v0.2.0 real-GPU performance

A headed Chrome run on the target-class Windows machine recorded hardware rendering, not SwiftShader:

- GPU: AMD Radeon 780M Graphics
- Driver: 32.0.21030.1005
- WebGL: WebGL 2 via ANGLE D3D11
- Resolution: 1920 x 1080
- Balanced: 791 samples, p50 8.4 ms, p95 25.0 ms, average 79.0 FPS
- High: 814 samples, p50 8.4 ms, p95 16.8 ms, average 81.3 FPS
- Result: both presets met the p95 <= 33.3 ms and approximate-60-FPS targets

Method and raw counters are in `evidence/v0.2.0-real-gpu.json`. This certificate applies only to the
named hardware, driver, browser, resolution and paused-simulation measurement method. The separate
headless QA proxy remains recorded as software-rendered evidence and is not mixed into this result.

### v0.2.0 public deployment

GitHub Pages returned HTTP 200 for the deployed commit `e56b034492f71ee7f1d3a51468df13c1850fa13d`.
Playwright verified WebGL2, both camera modes, project-subpath assets, the Stable/Ephemeral selector,
share-link parameters and an Ephemeral flight. Evidence is in
`evidence/v0.2.0-live-pages-verification.json` and the three live-pages screenshots. Cloudflare Pages
was not part of the v0.2.0 release claim, and that deployment path has since been cancelled.
