# Vertical Core qualification

## Handing keyboard control back to flight

While testing the extracted Web package from `b4a8406`, closing world settings and immediately pressing Space reproduced a trusted click on the hidden close button. The menu opened again and paused flight. The overlay manager now blurs its own focused control before hiding the panel. The existing district test checks focus and running mode in the same task as the close. Run `npm run build` followed by `npm run test:e2e -- tests/e2e/metropolis.spec.ts` to repeat the check. The device measurements below identify the earlier builds they exercised.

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

The first 1920 × 1080 High Radeon 780M Web sample measured 85.74 FPS and p95 25.00 ms in Mesh, and 63.66 FPS and p95 33.40 ms in Hybrid. A second Hybrid sample recorded 63.33 FPS and p95 33.30 ms. The two runs straddled the preregistered 33.33 ms gate. A four-run interleaved hardware comparison found no repeatable gain from narrowing Spark's per-frame generator search. [Isolated discovery experiment](https://github.com/styayur/Skimmer-Scraper/actions/runs/48934739782)

## Corrected skyline retirement

The qualified runtime source for material retirement is `b4a8406215aeb7ee331589bc241f96620b0374b2`. The clean Node 26.14.0 Windows-built Web archive has SHA-256 `019006ea742a5832e05613a1978f5740594893b6f6e65f3b0f7fbae9ed664f6b`. Chromium exercised five visual on/off cycles, destruction of a visible district and re-entry in the same document. Each **off** checkpoint, including after unloading and re-entry, had zero reachable compute materials after two explicit GCs. Every submitted material ID received a real disposal event. The exact-source control, intermediate and repaired browser records are attached to the [retirement comparison](https://github.com/styayur/Skimmer-Scraper/actions/runs/48939924454). The [installed Windows workflow](https://github.com/styayur/Skimmer-Scraper/actions/runs/48939830036) records exact installer bytes and WebView2 behavior.

The original `9d86d1d` control retained 1, 2, 3, 4 and 5 material IDs across its first five OFF checkpoints. Seven remained after re-entry. Its heap graph showed Three's shader material cache retained them. The first repair, `f32e53a`, dispatched every disposal and cut the counts to 1, 2, 2, 2 and 2. The remaining two wrappers belonged to the last opaque draw on Spark's full-screen quad at depths zero and one. The final correction releases only draw-item references that match both the retiring material and the quad mesh. [Earlier heap and world-reentry observations](https://github.com/styayur/Skimmer-Scraper/actions/runs/48939011321)

To reproduce from a reviewed checkout, build the application as above and serve `dist/` on loopback port 4173. In another shell run the [Chromium material sampler](../../scripts/qualification/skyline-materials.mjs).

```sh
REQUIRE_ZERO=true node scripts/qualification/skyline-materials.mjs --url http://127.0.0.1:4173 --output materials.json --cycles 5
```

On the physical 780M, six normal OFF checkpoints reached zero materials; fifty visual cycles preserved collision and resident geometry counts. The 60-second High Web runs on the repaired build measured Mesh at 52.06 FPS (p95 22.60 ms) and Hybrid at 53.64 FPS (p95 22.40 ms), below the preregistered 55 FPS mean. Expansion is paused pending the joint hardware gate. Human physical gamepad and subjective flight qualification remain outstanding.
