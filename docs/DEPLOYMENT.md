# Deployment

## GitHub Pages

The repository publishes the public static site through `.github/workflows/deploy-github-pages.yml`:

**https://styayur.github.io/Skimmer-Scraper/**

GitHub Pages is the only production web host. The [Windows installer](windows-desktop.md) has a separate build and test workflow. v0.2.0 was verified on 2026-11-09 for deployed main commit
`e56b034492f71ee7f1d3a51468df13c1850fa13d`: HTTP 200, WebGL2, both camera modes, project-subpath
assets, the world-mode selector, share-link parameters and an Ephemeral flight. That result belongs
to the deployed commit above. It is not evidence that a later commit is live.

The production deploy job runs only for `workflow_dispatch` on
`refs/heads/main`. The `github-pages` environment uses its existing `main`
branch rule for every release.

After the release PR merges, set `verified_main_sha` to the full SHA of the merged `main` commit and require CI on that commit. An automatic
merge performed with `GITHUB_TOKEN` may not trigger push CI. In that case, run:

```sh
gh workflow run ci.yml --ref main -f "expected_sha=$verified_main_sha"
```

This dispatch checks the requested SHA against both the workflow revision and
current `main`, then runs the complete suite. A PR run cannot substitute for
merged-source qualification. The deployment gate accepts successful push or
explicit main dispatch CI for the exact source; a newer failed or unfinished
qualifying run blocks an older success.

## Qualify the 0.22.0 candidate

Use Node.js 24, Python 3.11 or later, GitHub CLI and Playwright Chromium.
Install the browser with `npx playwright install chromium` after `npm ci`.
Keep the packaging checkout clean. Run tests that write evidence in a separate
checkout of the same revision.

1. Download `release-web-<full-main-sha>` from the first Chromium shard of the successful main CI run. Extract it into `STAGING/web`. Record its inventory outside the site with `node scripts/qualification/dist-manifest.mjs --record STAGING/web FULL_SHA STAGING/web-inventory.json`.
2. Dispatch a regular [Windows desktop build](../.github/workflows/windows-desktop.yml) at that same commit. Extract `windows-x64-<full-main-sha>` to `STAGING/windows`. Follow the [installer checks](windows-desktop.md) to qualify the same installer.
3. Complete the [nine-world checks and assembly](EMERGENCE.md#repeat-the-checks) and the [Horizons recordings](EMERGENCE.md#recording-horizons). Use the same clean Web build for all candidate captures and the [0.21.1 reference](../acceptance/v0.22.0.json) for the baseline. Supply the CI and regular Windows build run IDs to `scripts/assemble-verisimilitude.py`. It verifies the pre-deployment bundle in `STAGING/release`.
4. Check the project subpath with `npm run preview -- --base /Skimmer-Scraper/` on the extracted Web build in `dist/`. Open the preview URL ending in `/Skimmer-Scraper/`. Exercise the [three coastal routes](HORIZONS.md), controls, audio and guide in the browser and on the installed client.

## Publish and compare

After qualification, dispatch Pages with the same `verified_main_sha`.

```sh
gh workflow run deploy-github-pages.yml --ref main -f "expected_sha=$verified_main_sha"
```

The workflow checks the SHA against both the dispatch revision and current
`main` before building. A dispatch with `restore_latest=true` instead restores
the latest stable static ZIP after validating the tag, build identity and
download digest. The restored site identifies the release commit, so the
new-release checks below apply only to a normal deployment.

Check the public version and commit in [build-info.json](https://styayur.github.io/Skimmer-Scraper/build-info.json). Repeat the browser checks on the public site. Complete the file comparison below before tagging.

For the complete deployment receipt, run `python scripts/verify-pages-release.py <run-id> <full-main-sha> <new-directory>` with authenticated GitHub CLI access. The command checks the GitHub artifact digest, extracts the site, and compares every file with the public response. Run `node scripts/qualification/dist-manifest.mjs --verify <new-directory>/site <full-main-sha> <qualified-manifest>` to compare it with the foreground build. Require `site/` to match the qualified static release input and keep `live-proof.json` as deployment evidence.

For 0.22.0, keep the original CI and Windows artifacts. The assembled bundle includes
the Web and source ZIPs, Windows installer, video, flight evidence and versioned
report. `npm run release:package -- OUTPUT` alone produces only the two ZIPs,
manifest and checksums.

- Add a deployment evidence ZIP with the qualified `web-inventory.json` and `live/live-proof.json`. Include `build-info.json`, `LICENSE`, `CREDITS.md` and `licenses/PROJECT-MIT-v0.2.0.txt` from the same site. Register the archive as `deployment-evidence` in the manifest with its name, size in bytes and SHA-256.
- In the versioned report, populate `deployment` with the verified `url` and `workflow`, file count (`verifiedFiles`) and `treeSha256`. Save the comparison image as `visual-comparison.jpg` and its SHA-256 as `visualComparisonSha256`. Recompute `SHA256SUMS.txt` for the manifest, its assets, the report and the comparison image.
- Run `python scripts/verify-release-package.py STAGING/release --published` on the completed directory and again on a fresh download from GitHub Releases. The [verification code](../scripts/stream_evidence.py) compares the static ZIP with the CI inventory, Pages artifact and public responses.

On Windows, use `git -c core.autocrlf=false worktree add --detach DIRECTORY COMMIT` for the packaging checkout. Keep the recorded toolchain and lockfile. Rebuild the extracted source ZIP outside Git using `SOURCE_REVISION.json`, then run `python scripts/verify-source-rebuild.py STATIC_ZIP REBUILT_DIST REPORT_JSON` to compare every file.

Once the deployment, public browser checks, assembly and source rebuild pass for the same version and commit, create the stable tag on that commit and publish the GitHub Release with its archives and checksums. Repeat the published checks on a fresh download.

The distribution links to its complete corresponding source. It omits
bundler source maps because their synthetic asset references can differ
between builds from the same files.

## Earlier release checks

The v0.6 browser verifier (`node scripts/verify-v060.mjs`) expects 19 tutorial chapters. The [current navigation test](../tests/e2e/navigation.spec.ts) expects 21. Use it with the corresponding checkout on Windows with headed Chrome and D3D11. Set `SKIMMER_URL` to the project-subpath preview, `SKIMMER_EXPECTED_VERSION` and `SKIMMER_EXPECTED_COMMIT` to the build identity and `SKIMMER_EVIDENCE_DIR` to a writable directory. Set `SKIMMER_FULL_JOURNEY=1` for all five worlds. HTTPS verification also needs `SKIMMER_DEPLOY_ARTIFACT_DIR` pointing to the extracted Pages site. The verifier compares the served metadata and entry bundle with that artifact.

For city baselines, run `node scripts/benchmark-world-art.mjs LOCAL_PREVIEW_URL matrix 4` on a real GPU. For Windows Dragonspine qualification, run `node scripts/desktop-smoke.mjs EXE EVIDENCE_DIR pack UNPACKED_TERRAIN_DIR` with `SKIMMER_SOAK_SECONDS=901` and `SKIMMER_QA_SHA` set to the tested revision. Check the three character previews and music on both installed WebView2 and production Web clients.

The [v0.3.0-rc.1 prerelease](V030-QA.md) included static and source ZIPs with SHA-256 manifests. It left the public site and the latest stable release unchanged while controls, artwork, transitions and AI teamwork awaited human review.

For v0.2.0, see `evidence/v0.2.0-live-pages-verification.json` and `evidence/v0.2.0-live-pages-*.png`.

## Cloudflare Pages

Cloudflare Pages deployment is cancelled. The dedicated workflow, Wrangler project config, and
`deploy:cf` script have been removed. Do not add Cloudflare API tokens, an account ID, a Pages
project, or a replacement deploy workflow for this repository. No Cloudflare Pages URL or deployment
success is claimed.

## Static host portability

`dist/` is platform-neutral and can be served by any HTTPS static host. No server-side runtime is
required. Keep the `_headers` file when a host supports response-header configuration.
