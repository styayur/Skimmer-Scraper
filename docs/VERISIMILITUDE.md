# Verisimilitude flight guide and verification

The route names below describe space a pilot can fly through. In each world, the two halves of a split sail connect to other destinations. The ordered pairs and local height fields live in [spatialTopology.ts](../src/world/spatialTopology.ts). Height samples drive daylight and ambience. In v0.16.0 a directed aperture crossing or Sky Inversion could trigger a transfer. Later builds also let you [follow a flock](EMERGENCE.md#first-crossing).

| World | Route to try | Structural checks |
| --- | --- | --- |
| Sakura Megacity | Follow the street, pass below the high span and climb into inversion | Building plinths, road markings, far lots and bridge feet |
| Kinetic City | Descend under a helix and rejoin the elevated spine | Bearings, junction clearances and boundary sockets |
| WorldForge | Fly the bore and roll along a saddle | Buried arch feet and adjoining bedrock |
| Dragonspine | Stay low in the gorge and exit under a rock arch | Arch ends, continuous valley floor and island undersides |
| Celestial Archipelago | Climb around a keel toward the solar ring | Descending causeways, abutments, ring and tidal bed |
| Silk Expanse | Switch between warp and weft or bank into a return | Joined tails, solid twisting profiles and contours below |
| Luminous Subterra | Climb from the gallery, cross the divide and dive back through the second well | Bed, vault, rock lip, skylights, natural surface and transverse bores |
| Vertical Core | Follow the tideway beneath the twin keels | Approach supports, caissons, channel and bank clearance |
| Verdant Abyss | Cross the waterfall line and follow the river out of the rift | Profiled foothills and river basin beyond the authored folds |

## Ownership

The streamed scene keeps a world-space terrain grid around the resident cells. Each cell hands off in one operation when its collision and full render packet are available. V2Wpro supplies common profiles at the limits of both resolutions. The two packaged districts add an independently owned collision mesh for the surrounding terrain. Original package bytes and solver identities remain intact. The chase camera checks the path back from the aircraft and retracts when a wall crosses it.

## Reproduce in PowerShell

Use a clean checkout, Node 24, Python 3.11 or later and a local production preview. The current recorder needs FFmpeg on PATH or its executable path in `FFMPEG`. Omit SKIMMER_D3D11 on software CI.

```powershell
npm ci
npx playwright install chromium
npm run typecheck
npm test
npm run build
python -m unittest discover -s tests/release
$env:SKIMMER_D3D11 = '1'
$env:SKIMMER_SPATIAL_REPORT = Join-Path $env:TEMP 'skimmer-spatial-16'
npm run test:e2e
```

Serve the same dist directory with `npm run preview -- --port 5168 --strictPort`. Run the following in the original terminal.

```powershell
node scripts/survey-verisimilitude.mjs
$env:OUT = Join-Path $env:TEMP 'skimmer-flights-16'
node scripts/fly-verisimilitude.mjs
```

### Staged checks

The [unit tests](../tests/unit/verisimilitude.test.ts) sample height fields and signed tile edges, trace both sides of terrain, check both fork destinations and replay a fixed-step climb and dive. The [browser suite](../tests/e2e/verisimilitude.spec.ts) samples sustained glide from launch, low and high views, the underside, four perimeter views, a pass across z = 0 and an actual crossing from a staged approach. The survey script sets the camera and pose. Its stills are diagnostic only.

### Continuous flights

[Download the nine original WebM files and telemetry](https://github.com/styayur/Skimmer-Scraper/releases/download/v0.16.0/skimmer-scraper-v0.16.0-flight-evidence.zip). [Watch the two-well flight](https://github.com/styayur/Skimmer-Scraper/releases/download/v0.16.0/luminous-subterra.webm).

The [recorder](../scripts/fly-verisimilitude.mjs) starts a fresh browser context on the normal title screen, clicks Start, then supplies axes and buttons through a virtual controller exposed by the Gamepad API. It calls only the read-only snapshot method. The simulation runs on its normal clock. The capture includes loading and the opening menu. Each JSON pairs a SHA-256 digest with renderer, build, elapsed time, controls, position and shield history. The cave check requires separate upward and downward passages in rows 0 and −2. Other flights require sustained glide. No clip is stitched or accelerated.

These are automated Chromium runs. They sample a generation and specific routes. They cannot establish physical controller feel, fleet-wide performance or exhaustive coverage of every seed. See [release limits](../release-notes/v0.16.0.md).
