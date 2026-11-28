# Indexed combined-screen hardware diagnostic

This comparison binds official v0.10.0 stock and the installed Windows build of `fa5c71467cb5ee9baae0389e1b0031374509cf80`. Each member ran a controlled 120-second Sakura flight on the Radeon 780M, three companions, default music and two scheduled inversions. Its parent `be3440c` ended during passive rest with zero measured frames. [Registered protocol](protocol.json) · [Verified inputs](inputs.json) · [Renderer and indexing source](https://github.com/styayur/Skimmer-Scraper/pull/101) · [Earlier source's scheduling receipt](../diagnostic-be3440c/results.json)

| Windows run order | Stock FPS | Candidate FPS | FPS change | Stock p95 | Candidate p95 | p95 change | Measured gap |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stock → candidate | 95.682 | 104.356 | +9.07% | 11.7 ms | 10.6 ms | −9.40% | 133.213 s |
| Candidate → stock | 100.327 | 102.908 | +2.57% | 11.1 ms | 10.9 ms | −1.80% | 132.340 s |

Both orders passed both short-run limits. The equal-weight geometric differences were +5.77% FPS and −5.68% p95. The official merged-release endurance gate requires separate 901-second flights. [Both orders and all frame and sensor hashes](windows-results.json) · [Acquisition ledger](ledger.json) · [Raw frame intervals, scene costs and CPU samples](attempts/)

The four independent ADLX captures each emitted all 82 slots on AMD adapter `1002:1900` at 2,000 ms intervals. The measured windows contained 65, 65, 64 and 64 samples in flight order. Each capture began four samples before its measured window and retained 13, 13, 14 and 14 after it. All four had a median core clock of 2,600 MHz and median temperature of 69°C. The respective median powers were 44, 45, 45 and 45 W and median activities were 91%, 92%, 92% and 90%. The report retains missing values, boundary-straddling counts and raw checksums. [Offline ADLX report](adlx-report.json) · [Pinned read-only reporter](https://github.com/styayur/Skimmer-Scraper/blob/39774fc16189fe94451a9a1838db2cbdfc0899a4/scripts/qualification/adlx/pair.mjs)

Replay an order with stock first regardless of flight order.

```powershell
node scripts/compare-foreground.mjs --diagnostic $StockAttempt $CandidateAttempt
```

The separately registered Web stock-first pair uses the same product source and independently verified official Linux build. [Web protocol](web/protocol.json)

The Web stock-first pair measured 105.994 to 112.208 FPS (+5.86%) and 16.7 to 16.6 ms p95 (−0.60%) across a 130.682-second gap. Both limits passed. The completed pair released the desktop for merged-main preparation. [Web results](web/results.json) · [Web raw comparison](web/pair.json) · [Web sensor windows](web/adlx-report.json) · [Windows ordered replay details](pairs/)
