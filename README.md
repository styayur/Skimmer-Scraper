# Skimmer-Scraper

## Interworld · Morphogenesis 0.14.0-rc.3

Press G and choose a picture to launch. In Free Flight, start in Silk Expanse and hold Shift to accelerate. Press J or gamepad confirm and fly through the ring to Luminous Subterra. To try the high line instead, tap S two seconds after launch at cruise. Thread all three gold arcs to summon the rays and reroute the gate. Leave it closed to stay. Gates connect all nine built-ins and stay out of challenges and local imports.

F offers reduced effects and a switch for automatic gates. Seeds, favorites and imports are under Library & advanced in G. Use Space or LB to attach or depart. Press F to select chase, cockpit, panorama or wing view. C switches between the chosen external view and cockpit. Try seed 16838 and then 80190 or 507816. Each world streams in both horizontal axes. Flying across a ridge or through a shaft can reveal a second level. Repeating a seed and coordinate reproduces the terrain.

The game bundles [V2W Stream 0.7.0-rc.2](https://github.com/styayur/V2Wpro/tree/026a924bce9fa4560ad7454dbaa5f6091351c9d9/stream) and [Jielliuq 0.6.0-rc.1](https://github.com/styayur/Jielliuq/tree/bd5e2acda08452c635a0095d88233fcc51474dc2). Existing authenticated districts retain their original asset and solver pins. The Lab stays development-only. This candidate is under joint flight acceptance.

[简体中文](README.zh-CN.md) · [Play online](https://styayur.github.io/Skimmer-Scraper/) · [Windows downloads](https://github.com/styayur/Skimmer-Scraper/releases/latest)

## Colorful Worlds Alpha

Choose **Verdant Abyss** or **Kinetic Metropolis** in the World Library. In the canyon, tap Space or LB near the rock shelf and steer toward the amber descent or the coral waterfall ascent. [Download the Alpha](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.14.0-alpha.1) · [How to play offline and known issues](release-notes/v0.14.0-alpha.1.md)

## Continuum candidate

Open World and choose Continuum District to explore its ribbon, helix, sky bowl, branching promenades and aerial courtyard. The exact unchanged district uses Jielliuq 0.5.0 Surface Flow with continuous camera transitions, surface resonance and distinct controller cues. Space/LB still captures and releases; Aperture's immersive HUD and existing shortcuts remain available. [Candidate guide and compatibility](docs/CONTINUUM.md)

This branch is a development candidate. Hardware performance, human flight and physical controller observations require separate qualification. The production site identifies the currently published version.

## Kinetic City

Choose Kinetic City in the World panel. Fly along the elevated spine, turn across an open plaza or drop between decks. Each 220 m cell builds its own part of the route from a pinned V2Wpro module library. Neighboring cells agree on the same endpoints. The Dragonspine canyon also uses a sky-arch from this library. [Start at the junction](https://styayur.github.io/Skimmer-Scraper/?theme=kinetic-city&seed=334458&gen=4) · [City geometry, captures and streaming measurements](docs/KINETIC-CITY.md)

Tap LB or Space near a deck, then tap again to launch. Press T and try **KITE-2 scout the branch** near a junction. The scout checks the live collision geometry before flying the route. Enable Journey Memory in settings to keep visits and completed missions across sessions. You can inspect or erase each entry and choose separately whether a connected model can help recall it. [Wingmate commands](docs/companion-semantics.md) · [Journey Memory](docs/journey-memory.md)

The partner catalog includes Switchyard, Relay District and Contact Deck. Open the source details, confirm the download, and keep the layout to repeat an approach. Download your flight report from the game and read it in V2Wpro with the matching study selected. [Switchyard in the catalog](https://styayur.github.io/Skimmer-Scraper/?catalog=switchyard) · [Motion Inspector](https://styayur.github.io/V2Wpro/?world=topogenesis)

## Flyable Architecture

Import the finite Relay District and capture its transfer wall with LB or Space. The roof leads into a second flight surface. The world library reports launch coordinates and collision cost, and wingmates can use authored route hints. [Worlds, transfer recording and flight results](docs/FLYABLE-ARCHITECTURE.md)

## Surface Instinct

**Make the surface your escape route.** Fly in shielded Free Flight to practice surface maneuvers. Approaching danger? Press LB or Space. For two seconds the aircraft looks for a clear approach along a nearby surface. Press again to cancel or launch with your current momentum. In Surface Challenge, using motion assistance places the score in a separate category. Your original personal best stays available.

The Flight Guide follows your browser language. Chinese regional settings use Simplified Chinese, and other settings use English. Press **T** and try **KITE-2 escort me**. [Wingmate missions](docs/COMPANION-INTELLIGENCE.md)

The game includes its aircraft, generated worlds, collision geometry and local radio. You can fly with three wingmates without an account, API key or world pack. The in-game tutorial covers flight controls, surface maneuvers, wingmates and world changes. [Theme and AI disclosure](docs/GAME-OFF.md)

## Worlds and aircraft

WorldForge adds a seeded world of rock shelves, suspended islands and traversable vaults. Press Space or LB to arm Surface Glide near a wall, roof or overhang. Pick KITE-W or KITE-S in the hangar. The optional companion radio plays local Mandarin or English clips with matching captions. World-specific music starts at 35% volume on first takeoff. Advanced flight settings remember your volume and music switch.

[Surface Glide](docs/SURFACE-GLIDE.md) · [WorldForge generation](docs/WORLDFORGE.md) · [MZK music](docs/MZK.md)

## Flight and desktop world library

The Windows x64 client and GitHub Pages share the flight simulation, renderer, city generator, Sky Inversion and local voice systems. Dragonspine adds seed-driven canyons, stone vaults, traversable floating cities and the animated Crownback dragon. Windows can install independent high-detail world packs into its private asset library.

On Windows, open the world library to install or repair the official Dragonspine High Pack. Desktop settings show the installed WebView2 runtime, check for a stable release and export or import pilot saves. Changing the library location copies the SQLite database and keeps the original.

See [Windows build and installation](docs/windows-desktop.md), [Dragonspine flight guide](docs/dragonspine-realm.md) and [world pack schema](docs/world-pack-v1.md). The published release and production page identify the currently available stable build.


[![CI](https://github.com/styayur/Skimmer-Scraper/actions/workflows/ci.yml/badge.svg)](https://github.com/styayur/Skimmer-Scraper/actions/workflows/ci.yml)
[![WebGL2](https://img.shields.io/badge/renderer-WebGL2-53e5cf)](https://github.com/styayur/Skimmer-Scraper)
[![License: AGPL-3.0-only](https://img.shields.io/badge/code-AGPL--3.0--only-ffb58f)](LICENSE)

A close-surface flight game through a sakura-dusk city. Thread bridges, moving
structures and floating islands in Chase or Cockpit. New pilots take off in
shielded Free Flight with three local wingmates, Precision controls and a
wedge formation. Existing settings, aircraft, seeds and scores carry forward.

[Play on GitHub Pages](https://styayur.github.io/Skimmer-Scraper/)

Stable builds are deployed to Pages by a manual run from `main`. GitHub
Releases provides the verified build and its corresponding source.

In v0.7.0 a seeded district can open into a moon gate, a folded tower canyon or a terraced orchard. Fly through the open cores, skim the sky bridges and look up during inversion to see suspended courts linked by viaducts. The five arrivals each favor a different tower silhouette. Earlier links retain their original layouts. [Building the city](docs/WORLD-ART.md)

Static and animated GLB worlds can be imported from your device. Generate a
fresh layout or keep it with a single portable seed and the original GLB. A climb
through **520 m** can lead to the next sky, carrying the aircraft's bank and
camera into the dive. The distant mirrored skyline changes with each world
and meets a continuous atmospheric ground plane. Ahead of the aircraft, a
predictive streamer prepares nearby views and collision coverage.
Five arrivals reveal a light sculpture and signature. [World generation](docs/WORLD.md) · [World import](docs/WORLD-IMPORT.md) · [Moving structures](docs/DYNAMIC-WORLD.md)

Press **T** for text commands and replies. Each wingmate has a callsign and
role. Voice output starts off. Flight settings offer original prerecorded Mandarin and English radio calls, previews and volume control. Dynamic model replies use captions unless cloud speech is explicitly selected. When
voice input is enabled, hold **V** to speak and release to send. BYOK keys
live in page memory. The local controller works without an account or key.
DeepSeek voice sends only the opted-in audio or playback text and may incur
charges. [Companion radio](docs/RADIO.md) · [Voice setup and budgets](docs/VOICE.md)

Run `npm ci`, `npm run build`, and `npm run preview` to play locally. The
static ZIP runs on a static HTTP server. The build uses WebGL2 and contains
its source revision, licenses and credits. [Releases](https://github.com/styayur/Skimmer-Scraper/releases) · [Deployment](docs/DEPLOYMENT.md) · [Acceptance](docs/ACCEPTANCE.md)

<img src="docs/game-off/en-US-title.png" alt="English title screen at street level in the sakura-dusk city" width="100%">

<img src="docs/game-off/en-US-flight.png" alt="Chase view with three wingmates and a departure transmission" width="100%">

## Challenge mode

- Stay within **32 m** of a solid surface to keep the **5 second** proximity grace full.
- Leaving every surface starts the countdown. Re-entering the band restores all five seconds.
- An impact ends the Challenge run. Shielded Free Flight absorbs contact and continues.
- Only survival time and a browser-local personal best are recorded.
- Press **R** at any time for instant retry.
- Import your own self-contained GLB aircraft; it stays in your browser's IndexedDB.
- Choose **Stable World** for reproducible seeds or **Ephemeral World** to let unloaded interiors
  change when you return.

## Controls

Open **Flight Guide** from the title screen or press **H**. Search by control name,
topic or provider. In settings, **?** opens the matching chapter and closing the
tutorial returns to the same control. Use **Copy seed** to copy a seed. Saved city URLs still restore their original world parameters. Older Dragonspine URLs open the unified world with the same seed.

| Input | Action |
| --- | --- |
| W / S or Arrow Up / Down | Pitch down / up |
| A / D or Arrow Left / Right | Roll |
| Q / E | Yaw |
| Shift | Boost |
| Space / gamepad LB | Arm Surface Glide or launch from a surface |
| Alt+Enter | Toggle fullscreen |
| C | Switch between Chase and Cockpit |
| R | Instant retry |
| Esc / gamepad Menu | Pause or close the current panel |
| F / G | Flight settings / world settings |
| M | Aircraft library |
| H | Searchable game tutorial, source and licenses |
| T | Companion text radio |
| V | Hold to record when voice input is enabled |
| Enter | Start |
| Gamepad D-pad or left stick | Move focus in menus |
| Gamepad A / B / View | Confirm / back / open game menu |

## Local GLB aircraft

Open the aircraft library and choose **Import local GLB**. The app validates the GLB, rejects external
resource URIs, stores the file in IndexedDB, and preserves authored materials while normalizing the
model to an 8 m envelope. Imported models can be rotated 180° or removed. No model bytes are uploaded.

Aircraft limits are 48 MB, 250,000 triangles and 24 stored models. World imports use their own
decoders and budgets. [Aircraft import](docs/MODELS.md) · [World import](docs/WORLD-IMPORT.md)

## Stack

- TypeScript, Three.js, Vite and `three-mesh-bvh`
- Vitest for pure simulation/rules/storage tests
- Playwright for real Chromium WebGL interaction and screenshots
- GitHub Pages static deployment workflow
- Web Audio synthesis for flight sound and opt-in streaming radio playback

## Architecture

```text
browser input -> FixedStepRunner (120 Hz)
                    |
                    v
              FlightModel.step()
                    |
                    v
             WorldStreamer.update()
       collision/render rings + prefetch
                    |
                    v
         ChunkedWorldAdapter.queryNearest()
           AABB chunks -> per-chunk MeshBVH
                    |
                    v
               RunRules.update()
                |           |
             HUD state   failure/best
                    |
                    v
     GameRenderer (WebGL2, render-local frame)
```

The flight model, run rules, spatial adapter, renderer, local model store and UI are separate modules.
Rendering never owns score state. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Development

```powershell
npm install
npm run dev
```

Verification:

```powershell
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Generate the synthetic GLB test fixture when changing the importer:

```powershell
npm run fixtures
```

## v0.1.0 acceptance

- Unit/integration tests: deterministic flight, fixed stepping, proximity rules, collision rules,
  BVH nearest-surface queries, local best, GLB validation, model normalization and IndexedDB storage.
- Browser tests: desktop/mobile title, WebGL2 flight, surface lock, grace expiry, impact, retry,
  local GLB import/persistence/rotation/removal, network privacy and WebGL2-unavailable fallback.
- Evidence: `acceptance/` and `evidence/`, including headless Chromium runtime details.
- The browser tests use SwiftShader in CI/headless mode. They are not a real-GPU performance
  certification. No real-GPU benchmark was performed for v0.1.0.

For v0.2.0, the headless proxy remains separate from a headed hardware benchmark. On Windows 11 with an
AMD Radeon 780M, Chrome 157, 1920 x 1080, both Balanced and High p95 frame times were below 33.3 ms.
See `evidence/v0.2.0-real-gpu.json` and [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md).

Full matrix: [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md).

## Research and licenses

Research notes cover Skyward, Neon Zenith and Sakura Fantasy in [docs/RESEARCH.md](docs/RESEARCH.md).
No code or assets from those projects are copied. Dependencies, fonts, research references and
original synthetic assets are documented in [CREDITS.md](CREDITS.md). New releases use AGPL-3.0-only. Historical v0.1.0/v0.2.0 remain MIT; their grants are not revoked. See licenses/PROJECT-MIT-v0.2.0.txt.

## v0.2.0 acceptance

- Vitest: 59 passed, 0 failed.
- Playwright: 10 passed, 0 failed, 0 skipped.
- Streaming: 15-minute deterministic flight, bounded chunks/BVHs, cancellation, floating origin and
  geometry-retirement evidence.
- Ephemeral World: Stable round trip reproducible; Ephemeral revisits change only after unload; history
  bounded to 256 entries.
- Frame-rate rules: equivalent 30/60/144 FPS outcomes for lock, impact and grace expiry.
- Real GPU: AMD Radeon 780M passed the Balanced and High p95 target at 1920 x 1080.
- Final machine-readable report: `acceptance/v0.2.0.json`.
- GitHub Pages production verification passed on 2026-11-09 for deployed commit `e56b034`.

## v0.2 phase status

| Phase | Status | Evidence |
| --- | --- | --- |
| Flight Experience | merged | `acceptance/v0.2/phase-1.json` |
| Seeded Procedural City | merged | `acceptance/v0.2/phase-2.json` |
| Infinite World Streaming | merged | `acceptance/v0.2/phase-3.json` |
| Ephemeral World | merged | `acceptance/v0.2/phase-4.json` |
| Final QA / v0.2.0 release | verified | `acceptance/v0.2.0.json` |

## v0.3 candidate

Challenge grace is configurable from 1 to 15 seconds (default 5). Free Flight has no proximity expiry and defaults to a shield. Options lock at takeoff; retry keeps the selection. Custom and assisted scores are separate; historical standard scores retain their keys.

At the time of the v0.3 candidate, a stable version tag triggered production deployment. The current procedure is documented in [Deployment](docs/DEPLOYMENT.md). See [Licensing provenance](docs/LICENSE-AUDIT.md).

Flight Settings includes a Classic profile and a Precision profile (speed-sensitive
control gain, full rolls/loops, optional coordinated turns and adjustable leveling).
Standard XInput gamepads support stick/trigger flight, Y view, X retry and Menu pause;
axis/button mappings, dead zone, response curve, sensitivity and inversion are editable.
Keyboard input takes priority while held. Esc pauses/resumes. The Free Flight shield
sweeps the collision sphere, reduces speed and reflects/slides along surfaces; disable
it before takeoff for ordinary impact failure. First-person aircraft anchors can be
saved per local model; both first-person views hide the aircraft mesh.

Choose 0–3 companions before takeoff. Local Autonomous Controller is entirely local:
independent steering/velocity, formation and independent follow, safe-route lead,
regroup, predictive obstacle/separation avoidance and contact recovery. Formation
(wedge, line, spread) and leader behavior can change while paused in Flight Settings.
The aircraft use one instanced mesh and reuse the player's streamed BVHs. Companion
challenge scores are assisted records; they never replace standard solo records.
