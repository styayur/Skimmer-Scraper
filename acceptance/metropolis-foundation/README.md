# Hybrid world foundation qualification

The [joint acceptance report](PHASE1_REPORT.md) records the tested compiler, solver and game revisions, the [shared contract](INTERFACE_CONTRACT.md) and the outstanding gates for Vertical Core. Build the exact game source identified by the report. Submit findings against [V2Wpro #13](https://github.com/styayur/V2Wpro/pull/13), [Jielliuq #6](https://github.com/styayur/Jielliuq/pull/6) or [Skimmer #114](https://github.com/styayur/Skimmer-Scraper/pull/114).

The first hardware panel runs the published v0.13.0 site and the earlier 3f26b77 game build using Chrome on an actual Radeon 780M. Inspect hardware/index.json for source identity, frame percentiles, resource counters, checksums and limitations per attempt. Compressed samples contain chronological frame intervals and per-second measurements. The initial measurements predate the geometric coverage, lease and artwork revisions.

On Windows, install the tested game checkout's locked dependencies with npm ci. The harness launches a fresh browser profile. It obtains renderer identity from the game canvas, checks the game entry hash against the selected distribution and checks foreground focus throughout the measured interval. The skyline toggle test visits both modes repeatedly and verifies physical identity before unloading the world. World placement during the two-lane district circuit uses the game's QA pose control. The intervals spent placing the aircraft are excluded from the timing distribution. The flight engine and renderer run normally between placements. Windows process memory counters include browser overhead.

Supply absolute paths to the game checkout and its built dist. The output directory must be new. The case changes to Mesh-only when visual=mesh.

```powershell
node measure-flight.mjs --repo $Game --dist $Dist --sha $Source --query 'district=vertical-core&visual=hybrid' --city --seconds 60 --cycles 12 --output $FreshOutput
python verify-exchange.py $ProducerPackage $BundledPackage $SolverEvidence
```

The solver evidence folder contains qualification.json, replay.json and evidence.json. The exchange check independently reads both copies of every asset, recalculates the collision and spawn identities, resolves route surface IDs and checks the replay byte hash.

## Play the district offline

Extract the [reviewed offline Web ZIP](packages/Metropolis-Phase1-Web-b4a8406.zip) into an empty directory. Start a server bound to loopback and open the district URL in a WebGL2 browser. The game loads its runtime, motion, meshes and splats from the local package.

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory $ExtractedWeb
```

[Play Hybrid](http://127.0.0.1:8765/?district=vertical-core&visual=hybrid) · [Play Mesh-only](http://127.0.0.1:8765/?district=vertical-core&visual=mesh)

For Windows use the x64 NSIS artifact from the recorded Windows desktop workflow. Its displayed version follows the current application version. Use the installer SHA-256 and source commit to identify this development build. The installed game's world picker includes Vertical Core.

## Reproduce Web, desktop and device measurements

Run the commands below from this directory with a clean game checkout and an authenticated GitHub CLI for Actions artifacts. Install Python, the project's Node version, Chrome, Playwright's project dependencies, WebView2 and 7-Zip. Set the path variables to the local files or checkouts. Use `$Dist` for b4a8406, `$PreRepairDist` for 9d86d1d, `$ScopedExperimentDist` for 0682ed8 and `$StableDist` for the v0.13.0 release. The GPU harness requires a foreground Windows desktop and an actual Radeon 780M. Keep the foreground available until all cases finish.

```powershell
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
