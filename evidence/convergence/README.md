# V2Wpro streaming review

This branch stacks on #142 at d570d292abc00c86909fa1c418d4f0b598fd2482. It does not authorize a deployment. The default build keeps the Jielliuq 0.6.0 streaming integration. Only a separate Vite build in convergence mode selects the pinned 0.7.0 runtime and matching chunk adapter for v2w091 worlds. A different score and fingerprint namespace prevents mixing runs. Rebuild normally to roll back. The legacy query switch remains available. The V2Wpro provider remains 0.9.1. The consumer accepts no new remote code or project payload.

## Reproduction

From a clean checkout of 8a4c36f172e2f477ad00469fd6cb3fd63e887296, run npm ci, npm run typecheck, npm test -- --maxWorkers=2, npm run build and npm run test:e2e. Build the review site before the browser suite writes screenshots to tracked paths. Use node node_modules/vite/bin/vite.js build --mode convergence --outDir ../review-build.

Run the following from the matching V2Wpro codex/convergence checkout with Playwright Chromium installed. Use new output directories. The scripts check the source commit, dirty flag, provider stamp and in-game engine and capture telemetry and video.

~~~powershell
$env:REVIEW_HEAD='8a4c36f172e2f477ad00469fd6cb3fd63e887296'
$env:RECORD=1
node tools/stream-contact.js ../review-build estuary 8131 review/contact 10000
node tools/stream-pilot.js ../review-build v2w091-estuary 8131 review/flight 10000
node tools/stream-pilot.js ../review-build v2w091-luminous-subterra 8131 review/shaft 1000
~~~

## Evidence

Real browser clock, Chromium on Windows with D3D11. The default build passed 434 unit tests with one skipped and 96 browser tests. Two deterministic tests timed out under concurrent load with unrestricted worker count. They passed at the same deadlines with two workers. The release provenance test rejected the initial dirty build. A clean independent checkout passed. The additional review-mode measurements below all used the clean build and reported zero impacts, no buffering or missing coverage. The shaft script uses altitude and exit criteria, ignoring the distance argument.

| Route | Distance (m) | Game seconds | Generated | Retired |
| --- | ---: | ---: | ---: | ---: |
| Estuary surface segment with departure | 10004.59 | 153.38 | 535 | 499 |
| Estuary turns and boost | 10007.31 | 109.57 | 432 | 398 |
| Luminous Subterra shaft | 655.43 | 21.27 | 76 | 43 |

The estuary uses the designed crossing lane. This does not qualify arbitrary relief, the complete Alpha world generator, automatic migration, mobile performance or production adoption.

## Follow-up verification

The review branch now includes the merged #142 worker and collision fixes. For a versioned stream, `motion=legacy` uses the legacy collision adapter and a separate score key and fingerprint in both builds. This switch leaves the generator, shared world URL and existing saved records intact. Run `npm test -- tests/unit/streamIdentity.test.ts tests/unit/streamWorker.test.ts` to check the rollback, old links and worker fault handling. The table above records the original build only.
