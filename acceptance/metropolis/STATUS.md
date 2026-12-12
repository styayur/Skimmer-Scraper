# Vertical Core qualification

The Phase 1 district uses V2Wpro seed 11 and the trusted stock static Jielliuq qualification. Open the World Library, select **Kinetic Metropolis · Vertical Core**, then start Free Flight. Direct entry uses `?district=vertical-core&visual=mesh` or `?district=vertical-core&visual=hybrid`.

| Observation | Frozen runtime `9d86d1d` |
| --- | --- |
| Manifest SHA-256 | `5358638989276ef3665b444c9abd0c48c44d645fd4a09769e9c81365056c28ae` |
| Art and collision | 31,316 visual triangles, 7,030 optional Gaussians, 9,772 collision triangles over 72 authored surfaces |
| Same-camera comparison | One nonzero sorted Spark draw with a positive WebGL2 occlusion query in Hybrid. Both modes have layout fingerprint 227248598. |
| Flight | Stock input captures the arrival deck and releases to FLIGHT. Custom solver settings select Legacy. |
| Safe lifetime | Held skyline request, corrupt resources, retired generation and active-district Sky Inversion covered. |
| Reproduction | Offline same-origin Chromium, 376 passing unit cases and one pre-existing skip, typecheck and production build. |

The [flight and rendering evidence](vertical-core/) includes the exact camera pose, both screenshots, physics snapshots and the completed transition. The [earlier experiments](initial-slice/) and [attempt records](attempts.json) are retained. The [Windows installed-client workflow](https://github.com/styayur/Skimmer-Scraper/actions/runs/48933177900) passed both modes. Installed WebView2 submitted 7,030 sorted instances with a positive sample query, and Mesh submitted zero. The [Linux GTK3/native and lockfile audit run](https://github.com/styayur/Skimmer-Scraper/actions/runs/48933158672/attempts/2) passed on retry after the runner package feed returned HTTP 403.

Reproduce on the frozen source using Node 26 and npm.

```sh
npm ci
npm run typecheck
npm test
npm run build
npx playwright install chromium
npx playwright test tests/e2e/metropolis.spec.ts
```

The first 1920 × 1080 High Radeon 780M Web sample measured 85.74 FPS and p95 25.00 ms in Mesh, and 63.66 FPS and p95 33.40 ms in Hybrid. A second Hybrid sample recorded 63.33 FPS and p95 33.30 ms. The two runs straddle the preregistered 33.33 ms gate. The [isolated Spark discovery experiment](https://github.com/styayur/Skimmer-Scraper/actions/runs/48934739782) is being compared against the frozen build on the same device. Expansion is paused pending the complete joint hardware panel. Human physical gamepad and subjective flight qualification remain outstanding.
