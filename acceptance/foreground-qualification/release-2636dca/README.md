# Main 2636dca hardware qualification

All four 901-second Sakura comparisons and both independent 180-second Kinetic City resource budgets passed on the AMD Radeon 780M. The official source was `2636dcaa7a807c978d745938744dfcfa00758907`, with Git tree `bfaa43091b4ca4c26b6b50c9d1e490dd0e1cbd93`. The comparison used the sealed v0.10.0 build at `991138b8c67c188bd47731d6c193142750225818`. The last game client exited at 17:59:15.642 UTC on 28 November 2026. The final telemetry capture ended and the desktop was released at 18:00:27.960 UTC. [Machine-readable results](results.json) · [Official input hashes](inputs.json) · [Byte inventory](inventory.json)

## Sakura paired measurements

| Period | Platform | Flight order | Stock FPS | Main FPS | FPS change | Stock p95 | Main p95 | P95 change | Measured gap |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Web | Stock → main | 103.213 | 108.070 | +4.706% | 16.7 ms | 16.7 ms | 0.000% | 193.938 s |
| 1 | Windows | Main → stock | 100.594 | 106.316 | +5.688% | 10.7 ms | 10.2 ms | −4.673% | 195.708 s |
| 2 | Windows | Stock → main | 105.689 | 106.278 | +0.558% | 10.3 ms | 10.2 ms | −0.971% | 194.398 s |
| 2 | Web | Main → stock | 112.215 | 108.064 | −3.699% | 16.6 ms | 16.7 ms | +0.602% | 193.414 s |

Each order required main FPS to reach 95% of stock, main p95 to stay within 110% of stock, and the measured gap to stay within 240 seconds. Each side used a fresh synthetic profile, 1920 × 1080 at DPR 1 and High quality, three companions, default music, 72 circuit placements, two scripted inversions and zero natural inversions. All eight flights exceeded 901 wall and simulation seconds. The monitors recorded 780,035 frames and 73,113 foreground checks. Both orders on each platform used Edge or WebView2 158.0.4370.45 and the same D3D11 driver. [Registration](protocol.json) · [Individual results, raw frame archives and CPU samples](attempts/) · [Per-pair replays and resource timings](pairs/)

Each Sakura invocation began with a 120-second rest and a separate 60-second CPU admission. Five first-arm Web admissions ended before any timed frame. Their complete measurements and sensor statuses are retained. The sixth admission started the first flight. All four adjacent pairs completed in their original reservations. [Original supervisor ledger](original-ledger.json) · [Attempt index](attempts.json) · [Handoffs and period boundaries](boundaries/)

The Windows comparisons had 269 and 259 groups with matched draws and resource counts. Median main-to-stock GPU timer ratios were 0.934 and 1.032. The Web comparisons had 293 and 295 matched groups, with ratios of 0.989 and 1.080. The ordered pairs, per-seed observations and renderer-thread CPU measurements are available for component analysis. [Web period 1](pairs/period-1-web.json) · [Web period 2](pairs/period-2-web.json) · [Windows period 1](pairs/period-1-windows.json) · [Windows period 2](pairs/period-2-windows.json)

## Kinetic City resource budgets

| Platform | FPS | p95 | Peak resident / limit | Peak cumulative retirements within a world | Stale targets | Peak playback events | Scripted / natural inversions |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Web | 107.903 | 16.7 ms | 36 / 41 | 255 | 0 | 32 | 2 / 6 |
| Windows | 107.718 | 11.0 ms | 36 / 41 | 118 | 0 | 32 | 2 / 10 |

Both reference flights used the same initial world fingerprint, 603677033. The resource checks cover residency, actual retirement, mission history, live and stale mission targets, queued speech and playback. Both original frame archives passed an independent replay of the budget comparator. [Preregistered budget](kinetic-protocol.json) · [Cross-platform verification](kinetic/comparison.json) · [Raw files and individual observations](kinetic/attempts/)

## GPU telemetry and replay

The read-only ADLX helper sampled adapter 1002:1900 every two seconds. Across eight Sakura legs it emitted 4,000 records, with 3,673 complete reads inside measured windows, 28 before and 299 after. Across the Kinetic budgets it emitted 240 records, with 217 inside, four before and 19 after. All captures terminated normally. Every scheduled slot and in-window metric returned data. All ten legs had a median GPU clock of 2,600 MHz. Each report retains the original JSONL, timestamps, adapter identity, read duration, tail counts and field statistics. [Sakura sensor report](adlx/report.json) · [Kinetic sensor report](kinetic/adlx/report.json) · [Pinned reader and driver method](https://github.com/styayur/Skimmer-Scraper/tree/39774fc16189fe94451a9a1838db2cbdfc0899a4/scripts/qualification/adlx)

Run the following commands from the evidence checkout. Each regression command takes the stock and main raw directories in that order. The sensor report command takes either the `adlx` directory or `kinetic/adlx` from this snapshot.

```powershell
$qaEvidence = 'acceptance/foreground-qualification/release-2636dca'
node scripts/compare-foreground.mjs --regression "$qaEvidence/attempts/p1-b1-r1-l1-a6-web-stock" "$qaEvidence/attempts/p1-b1-r1-l2-a1-web-final"
node scripts/compare-foreground.mjs --regression "$qaEvidence/attempts/p1-b2-r1-l2-a1-windows-stock" "$qaEvidence/attempts/p1-b2-r1-l1-a1-windows-final"
node scripts/compare-foreground.mjs --regression "$qaEvidence/attempts/p2-b1-r1-l1-a1-windows-stock" "$qaEvidence/attempts/p2-b1-r1-l2-a1-windows-final"
node scripts/compare-foreground.mjs --regression "$qaEvidence/attempts/p2-b2-r1-l2-a1-web-stock" "$qaEvidence/attempts/p2-b2-r1-l1-a1-web-final"
node scripts/compare-foreground.mjs --budget "$qaEvidence/kinetic/attempts/kinetic-web-a1" "$qaEvidence/kinetic/attempts/kinetic-windows-a1"
```

The main-push Linux Web archive contains 105 served files. Its inventory tree is `c65cf3973d807e43c526b1a1f5b4b0e8de23c6e7c69493483b09f0a439811bf7`. The Windows executable verified against the hosted installed client is `977fad501c068f463ea6aa262a76398578797e3ff9014a58fa83c741009c01cb`. [Web archive receipt](web-archive.json) · [Served files](served-files.json) · [Windows installer and migration receipts](https://github.com/styayur/Skimmer-Scraper/blob/02284e3e9889c100967bc90fa2868f7175aeb8f8/acceptance/v011/windows-lifecycle/official-2636dca/receipts.json)
