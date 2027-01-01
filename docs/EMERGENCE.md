# Emergence · field guide

## First crossing

[Launch in Luminous Subterra](https://styayur.github.io/Skimmer-Scraper/?theme=luminous-subterra&gen=4&seed=334458) in Free Flight. Fly straight along the causeway until two flocks appear. Pull up before the next turn. After gaining 60 m, tap **J**, the gamepad confirmation button or **Cross** to follow the flock to Silk Expanse. Let the counter expire to keep exploring. The launch sails and Sky Inversion still work independently.

The second choice is to turn 55° from the course at first contact with the flock. Finish close to a surface. A wall, roof or underside works just as well as the floor. The trigger reads the same 32 m proximity sample as the flight rules. A metre close adds a metre to the 150 m threshold and each metre outside subtracts two. The next 760 m give you time to finish a figure. A discovered passage remains available for 850 m. Impacts scatter the flock. Challenge, imported personal models used as worlds, and legacy mission scores have no migration transfer.

## Reading the terrain

Open **G → Flyway atlas**. The pilot is the white arrow. The orange point marks a landmark in the current sky. Pin it, close the panel and fly towards the bearing. The second HUD number is the height difference. Choose an entry for this world and seed to revisit a previous sighting. A pin clears within 25 m. The dashed straight line may cross stone. Use the view out of the cockpit to choose a safe approach.

| Sky | Where to look | What the chart samples |
| --- | --- | --- |
| Sakura Megacity | Skim a tower face, then level out among rooftop gardens | Seeded building lots, with the current ephemeral revision |
| Kinetic City | Transfer from the high spine to a side ramp at a junction | Approximate route bands and a real boundary socket |
| WorldForge | Turn at the saddle where two erosion cuts meet | The shared valley floor and crossing axes |
| Dragonspine | Enter the barrel vault below the ridge | Meandering gorge, watershed and vault centre |
| Celestial Archipelago | Slip off a causeway, turn below the island keels and head north along the jade trench | Tidal bed and a real arch throat |
| Silk Expanse | Leave the lowest spiral and fly west under an amber rib | Transposed channel system and arch throat |
| Luminous Subterra | Climb out of a river gallery and roll over the rim of a well | Upper karst and a skylight from the survey mesh |
| Vertical Core | Descend into the tidal race under the twin foundations | Basin height and the central channel |
| Verdant Abyss | Continue past the falls and follow the river around its bend | Outer drainage field and a point near the river mouth |

## Reproducibility and ownership

Each sky has three habitats. The surface point that completes a skim fixes both the habitat and a region on a warped 1,320 m grid. A regional permutation distributes the six other skies beyond the two launch sails across the three pairs of choices. A manoeuvre keeps its initial pair even if it ends over the next region. A different region can repeat a particular choice. There are 54 habitat and manoeuvre combinations. The latest sighting for each is stored locally in `skimmer-scraper.flyways.v1` and included in pilot exports. Coordinates are rounded to metres. The map is a survey, omitting moving objects, vertical occlusion and most elevated structures. A changed generator, different journey palette or retired ephemeral tile may change an approach.

[V2Wpro 3777488](https://github.com/styayur/V2Wpro/tree/37774889552adbe57819d9e9a801b6b5c24ffabe/stream) supplies the lower relief function, rib triangles and throat hints. The client samples a bed shared between collision, the render mesh and the horizon. The existing district packages still come from [d5d1008](https://github.com/styayur/V2Wpro/tree/d5d1008af76b35d05ab81d88a893243ff86732a2). CI rebuilds the new stream archive and the frozen [Jielliuq package](https://github.com/styayur/Jielliuq/tree/f38334290db98c8ee86570d8d3882f360dfbf39c), compares their bytes with the client vendor files, verifies both district identities, and replays their qualified inputs. The migration rules observe accepted flight steps. They do not steer the aircraft, grant surface contact, or change the solver.

## Repeat the checks

Use Node 24, Python 3.11 or newer and Playwright Chromium. Put FFmpeg on PATH or set `FFMPEG` to the executable. Build a clean checkout. In PowerShell run the following, omitting SKIMMER_D3D11 on a software runner.

```powershell
npm ci
npx playwright install chromium
npm run typecheck
npm test -- --maxWorkers=3
npm run build
python -m unittest discover -s tests/release
$env:SKIMMER_D3D11 = '1'
$env:SKIMMER_SPATIAL_REPORT = Join-Path $env:TEMP 'emergence-matrix'
npm run test:e2e
```

For release captures, first check that the build matches the [qualified Web artifact](DEPLOYMENT.md#qualify-the-0220-candidate). Keep `atlas.png`, `discovery.png` and `atlas-mobile.png` from the Playwright results before starting a new test run.

Serve the exact same distribution with `npm run preview -- --port 5168 --strictPort` in a second shell. Run the following in the original terminal.

```powershell
$env:BASE='http://127.0.0.1:5168/'
node scripts/survey-verisimilitude.mjs
$env:OUT=Join-Path $env:TEMP 'emergence-flights'
node scripts/fly-verisimilitude.mjs
node scripts/fly-emergence.mjs
$env:OUT=Join-Path $env:TEMP 'emergence-frames.json'
node scripts/sample-emergence.mjs
```

The survey stages poses. All 63 screenshots are decoded after postprocessing, sampled on a 64 by 36 grid and checked for brightness and contrast. A separate test injects one non-finite HDR sample before bloom extraction. During qualification an actual collapsed cap produced a zero normal in a far tile. The original south view at (0, 620, 446), pitch −0.76 in Celestial Archipelago could go black on the v0.16.0 build and the initial candidate. The far renderer now skips these triangles and the brightness filter discards non-finite samples before blurring. The collision packets and near surfaces are unchanged.

The seven procedural generators accept the URL seed. Vertical Core and Verdant Abyss keep the seed from the installed district manifest, respectively 11 and 630317. Repeat those two with different URL seeds to verify that their layouts and flight traces remain fixed.

The flight scripts measure two kinds of input. The Playwright passage tests inject fixed-step inputs. The two recorders start at the title, supply a virtual controller through the Gamepad API and read telemetry without changing flight state. Expedition climbs through the first well, heads north beyond 12 km, then turns east, south and west. Its checks require continuous motion, no shield impacts, at least one floating-origin shift, more than 500 retired cells and at least 21 km. A migration explicitly accepts a discovered route. Time during the world handoff is excluded from the survival clock. The frame sampler uses keyboard input, reports actual requestAnimationFrame intervals between seconds 1 and 8, and includes streaming stalls. These are automated observations. No human controller impressions are inferred.

## Release and recovery

Require successful merged-source CI, Windows desktop dispatch, an installed WebView2 smoke including the atlas, matching clean source stamps, and the Web flight checks. Assemble with `python scripts/assemble-verisimilitude.py STAGING --windows-run WINDOWS_RUN --ci-run CI_RUN`. The assembler expects extracted `web` and `windows` artifacts, `matrix` and `flights` output, the three `ui` screenshots and the reference and candidate samples in `baseline.json` and `candidate.json`. Verify the staged package, follow [the Pages procedure](DEPLOYMENT.md), and compare the live inventory to the staged Web tree before tagging.

For the original v0.17.0 rollout, keep the v0.16.0 static ZIP, checksums and installer available. While that version is latest, the deployment workflow can restore it with `restore_latest=true`. After a newer release is latest, revert the release changes through a protected PR, qualify the restored commit on main and redeploy. Do not move the historical tag. Save the pre-upgrade pilot export and local worlds separately. Earlier versions may reject an export containing the new atlas key.

## Versioned stream worlds in v0.18.0

Production uses Jielliuq 0.7.0 only for the explicit `v2w091-` links. An existing world URL keeps its original generator. Add `&motion=legacy` on the new links to return to the legacy solver. Production, review and rollback store separate scores. The integrated routes use seed 8131 and designed terrain. Their results give no collision guarantee for other paths or arbitrary edits.

Keep all nine original surveys, both missions, the installed WebView2 checks and the frame comparison. For this release use v0.17.0 as the baseline and rollback version. In addition, check out [V2Wpro](https://github.com/styayur/V2Wpro/tree/5a49b6ae672bf5c99593f9b9e1ff0c6429c3ba19) at that revision with LF line endings and install its locked dependencies and Playwright Chromium. Put FFmpeg on PATH or set FFMPEG to its executable. Run these commands against the clean production site before assembly. Use a fresh output directory for each route.

```powershell
python scripts/record-stream.py ../V2Wpro STAGING/web STAGING/streams/contact contact
python scripts/record-stream.py ../V2Wpro STAGING/web STAGING/streams/turns turns
python scripts/record-stream.py ../V2Wpro STAGING/web STAGING/streams/shaft shaft
```

The verifier decodes the three recordings and recomputes distances from browser samples. Contact uses gliding distance in three dimensions. Turns and the vertical shaft use horizontal distance and exclude origin shifts. Inspect the shaft ascent and return separately. Retain any failed attempts outside the release directory.

For v0.18.0 run `python scripts/verify-release-package.py DIRECTORY --published` on the final assets and the new download. This also requires the comparison sheet, the deployment evidence ZIP with `web-inventory.json` and `live/live-proof.json`, and matching file hashes for the CI build, static ZIP, Pages artifact and public responses. The pre-deployment assembly omits that flag.

## Recording Horizons

Keep the commands above. Starting with 0.22.0 the producer is
[V2Wpro e3a5727](https://github.com/styayur/V2Wpro/tree/e3a5727581f1423fe53da084f8491d99aaf467d0).
Use v0.21.1 as the [frame comparison baseline](../acceptance/v0.22.0.json) for 0.22.0.
Configure LF before checkout, run `npm ci` in each checkout, install the locked
Playwright Chromium and put FFmpeg and FFprobe on PATH. Use a new output directory
for each recording. The three recording commands still test the 0.9.1 terrain and
0.7.0 flight rules. For the three coastal worlds, see the separate [Horizons tests](HORIZONS.md#reproduction-and-limits).

Windows checked out the old pilot as CRLF. Reapplying the index after checkout can
leave these bytes in place. A separate failure on Linux and Windows involved the gap
between the last observed start input and the next usable observation. In the failed
Windows capture the clock jumped from about 0.2 to 5.07 s. The first collision had
already occurred. The unfinished recording then outlived the control loop.
The old combined diagnostic cannot identify whether the original working tree,
the destination, or both caused the initial refusal.

The recorder now samples each rendered frame in the page and sends key transitions
via Playwright. It observes trusted key events, checks instantaneous coverage, and
uses elevation feedback on the oblique leg. A missing sample interval over 0.5 s
invalidates the run. Raw Chromium video is finalized before VP9 encoding. The
transcoder retains all frames in presentation order, resolving equal timestamps
at millisecond precision. A stalled phase, dropped frame, invalid glide or impact
fails the capture. Use the recorded WebGL renderer to interpret timings.

### Foreground recording on software WebGL

A slow rendered frame may move the simulation by at most 100 ms. Treating a fixed amount of wall time as proof of a frozen game gave no evidence of whether the underground route was progressing. Both Gamepad recorders now send an observation from the existing frame callback every three wall seconds. After a separate 60-second limit for the first moving frame, the independent Node process checks for a quarter second of simulation progress and more than one metre of motion within 35 wall seconds. It also enforces a cumulative budget of 60 seconds plus ten seconds per second of verified progress, capped per route. A stalled renderer cannot suspend that clock. The original crossing, continuity, collision, distance and frame-count checks still apply. Use `node --test scripts/qualification/watch-flight.test.mjs` to exercise the clock independently of the renderer.

软件渲染时，单帧最多推进 100 毫秒模拟。录制器在原有手柄回调中上报时间和位置，Node 在页面之外核对进度。首个运动帧须在 60 秒内到达，此后 35 秒内若未推进至少 0.25 秒模拟并移动超过 1 米，则判定停滞。累计时限还受实际进度与航线长度约束。原有穿越、碰撞、连续性、里程和逐帧核对保持不变。
