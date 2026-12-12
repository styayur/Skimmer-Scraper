# Hybrid world foundation qualification

The [joint acceptance report](PHASE1_REPORT.md) records the tested compiler, solver and game revisions, the [shared contract](INTERFACE_CONTRACT.md) and the outstanding gates for Vertical Core. Build the exact game source identified by the report. Submit findings against [V2Wpro #13](https://github.com/styayur/V2Wpro/pull/13), [Jielliuq #6](https://github.com/styayur/Jielliuq/pull/6) or [Skimmer #114](https://github.com/styayur/Skimmer-Scraper/pull/114).

The first hardware panel runs the published v0.13.0 site and the earlier 3f26b77 game build using Chrome on an actual Radeon 780M. Inspect hardware/index.json for source identity, frame percentiles, resource counters, checksums and limitations per attempt. Compressed samples contain chronological frame intervals and per-second measurements. The initial measurements predate the geometric coverage, lease and artwork revisions.

On Windows, install the tested game checkout's locked dependencies with npm ci. The harness launches a fresh browser profile. It obtains renderer identity from the game canvas, checks the game entry hash against the selected distribution and checks document visibility and browser-reported focus on every timed callback. The skyline toggle test visits both modes repeatedly and verifies physical identity before unloading the world. World placement during the two-lane district circuit uses the game's QA pose control. The intervals spent placing the aircraft are excluded from the timing distribution. The flight engine and renderer run normally between placements. Windows process memory counters include browser overhead.

Supply absolute paths to the game checkout and its built dist. The output directory must be new. Create its parent first. The case changes to Mesh-only when visual=mesh. Use Python 3.10 or later with assertions enabled and PowerShell 7 on Windows.

```powershell
node measure-flight.mjs --repo $Game --dist $Dist --sha $Source --query 'district=vertical-core&visual=hybrid' --city --seconds 60 --cycles 12 --output $FreshOutput
python verify-exchange.py $ProducerPackage $BundledPackage $SolverEvidence
```

The solver evidence folder contains qualification.json, replay.json and evidence.json. The exchange check independently reads both copies of every asset, recalculates the collision and spawn identities, resolves route surface IDs and checks the replay byte hash.

## Play the district offline

Use the [current Web ZIP](packages/Metropolis-Phase1-Web-eee5c1a.zip). The [previous package](packages/Metropolis-Phase1-Web-b4a8406.zip) reproduces a hidden-button focus race. Run these commands in this directory. The game loads its runtime, motion, meshes and splats from the local package. No GitHub login or package manager is needed to play.

```powershell
$ExtractedWeb = Join-Path $env:TEMP ("vertical-core-" + [guid]::NewGuid())
Expand-Archive -LiteralPath ./packages/Metropolis-Phase1-Web-eee5c1a.zip -DestinationPath $ExtractedWeb
$ExtractedWeb
python -m http.server 8765 --bind 127.0.0.1 --directory $ExtractedWeb
```

[Play Hybrid](http://127.0.0.1:8765/?district=vertical-core&visual=hybrid) · [Play Mesh-only](http://127.0.0.1:8765/?district=vertical-core&visual=mesh)

For Windows use the x64 NSIS artifact from the recorded Windows desktop workflow. Its displayed version follows the current application version. Use the installer SHA-256 and source commit to identify this development build. The installed game's world picker includes Vertical Core.

## Check the playable package

Use a second PowerShell window in this directory. Set `$ExtractedWeb` to the path printed above and `$Game` to a clean checkout of the full source SHA below with `npm ci` completed. Set `$ProducerPackage` to V2Wpro's `examples/vertical-core` at `272c0135` and `$SolverEvidence` to Jielliuq's `acceptance/vertical-core-phase1` at `5f3c9907`. Keep the reviewed archive in place. Only supply the optional `--original` argument for the exact dist from which the ZIP was made. Rebuilding on another machine can change the build metadata.

```powershell
$Source = 'eee5c1aad687e174492a7d265807f48c5ee2ee2b'
$Evidence = Join-Path $env:TEMP ("vertical-core-evidence-" + [guid]::NewGuid())
$null = New-Item -ItemType Directory -Path $Evidence
python verify-bundle.py $ProducerPackage $SolverEvidence $ExtractedWeb
node verify-playable.mjs --repo $Game --output "$Evidence/controls.json"
node check-close-focus.mjs $Game "$Evidence/rapid-close.json"
```

The first input test visits all eight combinations of companion count and display mode. It uses the flight controls, switches the skyline during a glide, saves, releases and revisits the saved district. The second uses trusted input to press Space immediately after closing world settings. The [original and corrected records](records/zip-entry) include the timeout, the successful retry with a pause between inputs and the original hidden-button click. The fixed build requires no artificial delay between closing the panel and pressing Space. The browser test in `tests/e2e/metropolis.spec.ts` also inspects focus synchronously within the close task.

## Repeat hardware checks on the input fix

Use the same variables and extracted Web build. Browser-reported focus does not prove Windows foreground ownership. Inspect the independent window log before drawing conclusions about system focus. Run from the qualification checkout with its full Git history, including the source above. The Windows verifier reads the candidate's tracked assets using Git. The Windows workflow needs an authenticated GitHub CLI to download artifacts. Install WebView2 and put 7-Zip on PATH or pass `-SevenZipPath` to the extractor. Use a separate output name for each retry. The measurement plan requires a physical Radeon 780M in the foreground.

```powershell
$env:SKIMMER_HEAP_REPO = $Game
$BaseArgs = @('--repo', $Game, '--dist', $ExtractedWeb, '--sha', $Source, '--city')
node measure-flight.mjs @BaseArgs --query 'district=vertical-core&visual=mesh' --seconds 60 --cadence --output "$Evidence/final-focus-web-mesh-retry"
node measure-flight.mjs @BaseArgs --query 'district=vertical-core&visual=hybrid' --seconds 60 --cadence --cycles 50 --output "$Evidence/final-focus-web-hybrid"
node measure-flight.mjs @BaseArgs --query 'district=vertical-core&visual=hybrid' --seconds 30 --materials --cycles 6 --output "$Evidence/final-focus-material-probe"
node measure-flight.mjs @BaseArgs --query 'district=vertical-core&visual=hybrid' --seconds 300 --cadence --plainChrome --output "$Evidence/final-focus-direct-endurance"
python verify_windows.py 48945892465 $Source
./extract_verified_client.ps1 -EvidenceDirectory ./evidence/windows-48945892465
python qualify-build.py --repo $Game --dist $ExtractedWeb --windows ./evidence/windows-48945892465 --series focus --output $Evidence
```

The first 300-second run showed sustained one-second gaps despite its mean and p95. The sampler now retains every callback timestamp including repositioning. For the second run, launch the first command below in another PowerShell window immediately before the second command. Set `$Evidence` to the same output directory in both. The observer checks whether the isolated QA Chrome process owns the Windows foreground window. It records no window titles or other application identities.

```powershell
./observe-window.ps1 -OutputFile "$Evidence/focus-foreground.json" -Seconds 440
node measure-flight.mjs @BaseArgs --query 'district=vertical-core&visual=hybrid' --seconds 300 --cadence --plainChrome --output "$Evidence/final-focus-direct-full"
```

The original Mesh-only run completed its route and both cadence controls, then timed out while a separate CPU profile waited for a visible skyline. The profiling step now checks the requested mode. Retain the failed attempt in the archive. Timing samples exclude the repositioning frames, the blank-page controls and CPU profiling. The frame callback rate on the empty page is a comparison point and does not change the 55 FPS threshold.

For a separate launch that asks Windows to activate the QA Chrome window once, use `-ActivateOnce` on the observer. The third run used `focus-activation.json` and `final-focus-direct-activation` as its observation file and measurement directory. Windows can deny this request. Check the recorded foreground flags throughout the run. The observer never switches the foreground again.

Run `python verify-records.py` to check recorded file digests, source identity, 1080p measurements, offline input, installed client identity, visual retirement and recomputed percentiles. A zero exit code confirms archive integrity and the recorded functional checks. Read each individual performance verdict, long gap and retained failure when deciding qualification. The archive includes out-of-budget and failed experiments by design.

## Reproduce earlier measurements

Run the commands below from this directory with a clean game checkout and an authenticated GitHub CLI for Actions artifacts. Install Python, the project's Node version, Chrome, Playwright's project dependencies, WebView2 and 7-Zip. Set the path variables to the local files or checkouts. Use `$Dist` for b4a8406, `$PreRepairDist` for 9d86d1d, `$ScopedExperimentDist` for 0682ed8 and `$StableDist` for the v0.13.0 release. The GPU harness requires a foreground Windows desktop and an actual Radeon 780M. Keep the foreground available until all cases finish.

```powershell
$Source = 'b4a8406215aeb7ee331589bc241f96620b0374b2'
$null = New-Item -ItemType Directory -Path $Evidence -Force
python archive-web.py $Dist $NewZip $Source
python run-panel.py --repo $Game --stable $StableDist --candidate $PreRepairDist --output $Evidence
python repeat-panel.py --repo $Game --stable $StableDist --candidate $PreRepairDist --output $Evidence
python quiet-panel.py --repo $Game --stable $StableDist --candidate $PreRepairDist --experiment $ScopedExperimentDist --output $Evidence
python qualify-build.py --repo $Game --stable $StableDist --dist $Dist --series quad --output $Evidence
node measure-flight.mjs --repo $Game --dist $Dist --sha $Source --query 'district=vertical-core&visual=hybrid' --city --seconds 300 --cadence --output $NewEnduranceEvidence
node measure-flight.mjs --repo $Game --dist $Dist --sha $Source --query 'district=vertical-core&visual=hybrid' --city --seconds 300 --cadence --plainChrome --output $NewDirectChromeEvidence
python verify_windows.py 48939830036 b4a8406215aeb7ee331589bc241f96620b0374b2
./extract_verified_client.ps1 -EvidenceDirectory ./evidence/windows-48939830036
python qualify-build.py --repo $Game --dist $Dist --windows ./evidence/windows-48939830036 --series quad --output $Evidence
```

Use unique output directories to retain every attempt. Run `python verify-panel.py hardware` to verify every stored file digest and independently reconstruct the FPS and frame percentiles from the compressed samples. The [measurement plan](PERFORMANCE_BASELINE.md) defines the thresholds and procedure for reverse-order comparisons. Prior CIM-based Windows memory samples remain in the archive. New captures use PSAPI process working sets and PDH per-GPU-process dedicated/shared gauges. Set `METROPOLIS_PYTHON` to a Python executable to select the interpreter for those counters.
