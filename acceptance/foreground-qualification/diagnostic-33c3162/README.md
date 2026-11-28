# Paired relay and HUD candidate diagnostic

The non-release product source is `33c316263d7bb4e1ed54902bcfc83f4bfec452c1`. The controls are official v0.10.0 stock and merged main `ac943acd6a2c6d21431aa138327bc3e64ed8552f`. Each short flight runs for at least 120 seconds of both simulation and wall time, with inversions at 40 and 80 simulation seconds and nine circuit placements. Each order uses the same Radeon 780M, screen, runner and graphics settings. The original 901-second release failures stay in the formal ledger. A final merged repair requires its own full qualification. [Preregistration](protocol.json) · [Formal release gates](../controlled-repeat/results.json)

| Web control | Control → candidate FPS change | Candidate → control FPS change¹ | Equal-weight FPS change | p95 in all four legs |
| --- | ---: | ---: | ---: | ---: |
| v0.10.0 stock | +0.44% | −0.21% | +0.12% | 16.7 ms |
| ac943acd | −0.50% | −0.17% | −0.34% | 16.7 ms |

¹ Every change uses candidate divided by control, including the reverse run order. Both orders met the prespecified short-run limits for both metrics on Web. The first four paired Web measurements spanned 15 min 12.541 s. Registration to their completion took 31 min 43.391 s, including the retained rejected admissions and unpaired stock flight. [Raw attempt ledger](attempts.json) · [Web pair results](web-summary.json)

Web stock-to-candidate script CPU per frame was 4.637 to 4.210 ms and 4.500 to 4.254 ms in the two orders. Relative to ac943acd it was 4.594 to 4.405 ms and 4.528 to 4.336 ms. Median GPU timer values increased slightly in all four pairs. The combined build measures the two fixes together. [Full pair telemetry](pairs/)

The Linux Node 24 Web workflow used a staging commit that checked out the separately identified product source. The Windows installed-smoke build used the product SHA directly. Both compressed Actions archives matched the API digest. Each client verified its runtime build and loaded entry module. [Web archive](candidate-web-artifact.json) · [Full Web inventory](candidate-served-files.json) · [Windows executable and installer](candidate-windows-artifact.json)

Each successful attempt retains the raw compressed frame intervals, per-second resources and host CPU, idle screen, running identity, timing and screenshot digest. Original screenshots stay in the numbered local attempt directories. The published attempt ledger includes rejected and unpaired samples. The browser requires genuine OS and DOM foreground. AC state and the active power scheme are recorded at each boundary. GPU clocks and temperature are null when the existing read-only sensor provider supplies no value. [Zero-frame admissions](admission-note.json) · [Passive quiet rest](passive-rest-clarification.json)

Replay an adjacent pair from its two numbered directories. Put the control directory first regardless of run order. The comparator independently recalculates the raw checksums, frame statistics, route, CPU, settings and limits.

```powershell
node scripts/compare-foreground.mjs --diagnostic $ControlAttempt $CandidateAttempt
```

### Windows scheduling cutoff

Stock completed a standalone 120-second flight at 103.842 FPS with an 11.0 ms p95. The following candidate failed its 60-second CPU admission with zero measured frames. The replacement stock attempt recorded 446 passive rest samples before the maintainer reassigned the machine during CPU admission. The original logs yield zero adjacent Windows pairs. The repaired merged Windows executable enters its own two-period 901-second qualification. [Short Windows ledger](windows-scheduling-cutoff.json) · [All attempts](attempts.json)
