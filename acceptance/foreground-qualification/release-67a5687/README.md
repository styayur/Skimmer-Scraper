# Repaired main foreground qualification

This run compares v0.10.0 stock `991138b8c67c188bd47731d6c193142750225818` with merged main `67a568705cd0cabe18d467f465ae745e784aa245` on the same physical Radeon 780M. Each flight must cover 901 seconds of wall and simulation time on the controlled Sakura route. The 1920 × 1080 drawing buffer, DPR 1, High quality, three companions, default music, seeds, 72 circuit placements, two scheduled inversions and real foreground checks come from the six-file runner sealed in the registration. [Exact registration](protocol.json) · [Registration posted before the first flight](https://github.com/styayur/Skimmer-Scraper/pull/93#issuecomment-7238982687)

| Period | First pair | Second pair |
| --- | --- | --- |
| 1 | Web stock → main | Windows main → stock |
| 2 | Windows stock → main | Web main → stock |

Each invocation begins after 120 seconds of rest. The runner then admits the machine after its separate 60-second CPU check, with median ≤ 15% and p95 ≤ 25%. The interval from the end of the first measurement to the start of the second may be at most 240 seconds. For each platform, both orders must independently meet mean FPS ≥ 95% of stock and p95 frame time ≤ 110% of stock. The desktop reservation gives the maintainer the interval between periods for portable startup and audio. [Original collection and replacement rules](../final-repeat.md#cross-period-abba-follow-up) · [Interperiod reservation](interperiod-reservation.json)

The Linux Node 24 staged release contains 105 files. The Windows executable matches both the installed build receipt and portable extraction. Stock and main Web inventories and both native executables were checked before the first rest. The repaired main and combined probe have the same Git tree and separate build receipts. [Build IDs and digests](inputs.json) · [Main served-file inventory](served-files.json) · [Git tree comparison](source-trees.json) · [Windows installer and lifecycle receipts](https://github.com/styayur/Skimmer-Scraper/blob/f801104b3b697b17288c558de33dfac42651c069/acceptance/v011/windows-lifecycle/official-67a5687/receipts.json)

## Hardware outcome

The repaired main failed the Windows mean-FPS gate. The candidate-first order met both limits. In stock-first order mean FPS fell 6.49%, beyond the permitted 5%. Both Windows p95 measurements passed. The 119.646-second maintainer desktop handoff separated the periods. [Paired results](results.json) · [Exact period boundary](period-boundary.json)

| Windows run order | Stock FPS | Main FPS | FPS change | Stock p95 | Main p95 | p95 change | Measured gap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Main → stock | 101.793 | 103.277 | +1.46% | 10.6 ms | 10.5 ms | −0.94% | 195.619 s |
| Stock → main | 106.302 | 99.405 | −6.49% | 10.2 ms | 10.9 ms | +6.86% | 195.476 s |

The equal-weight descriptive Windows changes were −2.60% FPS and +2.89% p95. The matched-draw GPU timer ratio medians were 0.989 across 313 groups in period 1 and 1.108 across 315 groups in period 2. In the failing order script CPU per frame went from 4.315 to 4.010 ms. GPU clocks and temperature were unavailable during these flights. [Period 1 frames and per-seed telemetry](pairs/period-1-windows.json) · [Period 2 frames and per-seed telemetry](pairs/period-2-windows.json)

Web supplied one complete unpaired stock flight at 104.476 FPS and 16.7 ms p95. The adjacent main admission failed at 31.41% CPU p95. In period 2 the main client had three zero-frame CPU rejections. The maintainer ended the fourth admission before any game launch to reserve the next GPU experiment. Both Web orders are incomplete. The deferred forward replacement requires a separate reservation. Five complete flights, four rejected admissions and one scheduling cutoff are preserved. [All original attempts](attempts.json) · [Deferred replacement](web-forward-replacement-deferred.json)

## Replay the measurements

Run the shared foreground driver from the qualification checkout. Set `$StockWeb` and `$MainWeb` to extracted official Web roots. Set `$MainExe` and `$MainNativeMetadata` to the matching extracted executable and Windows build metadata. Set `$EdgeExe` to the measured Edge executable. Give each attempt a new output path. Verify both distributions before the first rest of a pair.

```powershell
$Evidence = 'acceptance/foreground-qualification'
$Release = Get-Content "$Evidence/release-67a5687/inputs.json" -Raw | ConvertFrom-Json
node scripts/qualification/dist-manifest.mjs --verify $StockWeb $Release.stock.source "$Evidence/v0.10.0/official-dist-sha256.json"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
node scripts/qualification/dist-manifest.mjs --verify $MainWeb $Release.source "$Evidence/release-67a5687/served-files.json"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
```

For each row in the registered order, collect the preflight power, graphics and display identity. Record the fixed rest immediately before each invocation. These are the two main client commands. Use the command corresponding to the current leg and assign a fresh `$Attempt` each time. The stock commands use the stock SHA, Web root and matching stock native executable, digest and Windows metadata. [Stock input receipt](../controlled-repeat/inputs.json)

```powershell
$Route = @('--route', 'controlled', '--seconds', '901')
python -B scripts/qualification/host_cpu.py 120 > "$Attempt.rest-cpu.json"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
# For a Web leg
node scripts/qualify-foreground.mjs --sha $Release.source --dist $MainWeb --edge $EdgeExe @Route --output $Attempt
```

```powershell
$Route = @('--route', 'controlled', '--seconds', '901')
python -B scripts/qualification/host_cpu.py 120 > "$Attempt.rest-cpu.json"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
# For a Windows leg
node scripts/qualify-foreground.mjs --sha $Release.source --dist $MainWeb --exe $MainExe --exe-sha256 $Release.windows.installedAndPortableSha256 --native-build-info $MainNativeMetadata @Route --output $Attempt
```

Replay an accepted pair with stock first, including when it flew second. The comparator recalculates FPS and p95 from every positive frame interval, verifies the route, settings, runner, CPU screen and measured runtime, and emits per-seed and matched-draw diagnostics. A numerical threshold failure yields exit status 1 and a JSON result.

```powershell
node scripts/compare-foreground.mjs --regression $StockAttempt $MainAttempt
```

The earlier release candidate and original merged main retain their separate results. [Initial merged-main ledger](../controlled-repeat/results.json) · [Combined short diagnostic](../diagnostic-33c3162/README.md)
