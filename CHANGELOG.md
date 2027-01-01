# Changelog

Entries describe the source for each version. See [GitHub Releases](https://github.com/styayur/Skimmer-Scraper/releases) for published downloads, including earlier release candidates.

## 0.22.0 · Horizons

- Open three coastal worlds with **G**. Bank beneath the cranes, cross the turbine islands or climb the terraced rail harbor.
- Fly a sixteen-gate route in each world. In Free Flight, **J** lines up for the next bend. Steering takes over immediately. The deck and ferry hulls participate in collision and Surface Glide.
- [Flight controls, limits, compatibility and tests](docs/HORIZONS.md)

## 0.21.1

- Fix delayed recovery when a surface glide loses contact on an oblique approach. The next LB press can start a new approach. [Reproduction and tests](https://github.com/styayur/Skimmer-Scraper/issues/96#issuecomment-8195013235)
- Keep route seeds, flight records and local worlds compatible with 0.21.0.

## 0.21.0 · Immersion II

- Follow twelve gates on the [Tidal routes](docs/TIDAL.md) through Snowmelt or Estuary. **P** opens photo mode, **I** reviews the current segment and **K** exports a flight trace.
- The `v2w013-` links use V2Wpro 0.13.0 and Jielliuq 0.10.0. The earlier `v2w091-` links retain their own versions. [Release notes](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.21.0)

## 0.18.0

- Open versioned V2Wpro 0.9.1 worlds with Jielliuq 0.7.0 in the production client. Existing worlds keep their previous motion rules and personal bests.
- Preload both diagonal crossing orders and guard rapid reversals. Reject stale worker results and inconsistent collision trees.
- [Flight links, limits and rollback](release-notes/v0.18.0.md)

## 0.17.0 · Emergence

- The surface you skim and the manoeuvre you fly now open different crossings across nine skies. Accept a crossing or let it pass.
- Pin nearby landmarks and revisit a previous sighting on the seeded contour map. The local, exportable atlas remembers 54 combinations.
- Follow sunken channels under Celestial Archipelago and Silk Expanse. V2Wpro supplies continuous relief and solid arch geometry. The qualified Jielliuq package stays pinned.
- Fixes intermittent black cockpit frames from collapsed distant geometry and checks all 63 survey images after postprocessing.
- [Flight guide, ownership and verification](docs/EMERGENCE.md) · [Release notes and recovery](release-notes/v0.17.0.md)

## 0.16.0 · Verisimilitude

- Rebuilds the title, gallery, hangar, settings, pause menu and flight instruments around the live flight view. Adds independent touch controls.
- Connects Luminous Subterra to its watershed through open sinkholes. Preserves terminal profiles at distance and gives each built-in district a continuous ground layer.
- [Spatial tests and flight recordings](docs/VERISIMILITUDE.md) · [Release notes](release-notes/v0.16.0.md) · [v0.15.0 Immersion baseline](release-notes/v0.15.0.md)

## 0.15.0 · Immersion

- Fly through the split sails to travel between nine worlds. Seven streamed worlds use Flow Assist. The two packaged districts keep their own motion engines.
- Preview worlds with **G** or manage seeds and local models with **U**. [First flight, installation and rollback](release-notes/v0.15.0.md)

## 0.14.0-alpha.1 · Colorful Worlds

- Adds Verdant Abyss with the descending Riftline and the climbing Waterfall Veil routes. Bundles Kinetic Metropolis and the new canyon for offline play, with separate saved visual settings and shared stock controls.
- Pins the finite hybrid-world packages and Jielliuq 0.6.0-alpha.1. CI reproduces both upstream inputs, replays motion, compares built bytes and [reviews the archived Phase 1 evidence](acceptance/colorful-history.md).
- [Play guide and limitations · 游玩说明与限制](release-notes/v0.14.0-alpha.1.md). Long frame gaps remain unresolved.

## 0.13.0 · Continuum

- Fly the finite Continuum District with Jielliuq 0.5.0. The gallery and helix keep 0.4.0. Unsupported assets retain the earlier flight model. [Release notes](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.13.0)

## 0.12.0 · Aperture

- Choose an immersive, minimal or full flight display. The World library puts built-in, partner and local worlds together and shows each asset’s origin and compatibility. [Release notes](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.12.0)

## 0.11.0 · Kinetic City

[联合验收、实飞记录与历史存档兼容性](acceptance/v011/README.md)

- Adds a streamed network of elevated junctions, lofted decks, vaults and helical ramps. Stable seeds reproduce geometry after a return visit. The Dragonspine span variant has a separate score scope. [World generation](docs/KINETIC-CITY.md)
- Surface Glide plans a bounded sequence of nearby contact patches at the existing 120 Hz flight step. The library can import confirmed partner worlds, preserve their layouts and export bounded player diagnostics. [Controlled flight experiment](acceptance/joint-flight/topogenesis/README.md)
- Wingmates can survey glide runs, lead to landmarks, scout branches and check escape corridors against live collision geometry. Cross-session Journey Memory is an opt-in local journal with independent model-sharing consent. [Mission verification](docs/companion-semantics.md) · [Journal controls](docs/journey-memory.md)
- Adds consistent native library snapshots for Windows lifecycle qualification. The Linux desktop keeps the GTK3-compatible GLib ABI and ships the reviewed source backport under its upstream license. [Desktop compatibility](docs/windows-desktop.md)

## 0.10.0 · Flyable Architecture

- Imports optional bounded flight entries and forward topology hints. Existing GLBs and saved layout identities retain their original format.
- Adds real-game flight diagnostics, finite contact and convex transfer evidence, and an installed-client check for Windows builds. [Qualification and compatibility](docs/FLYABLE-ARCHITECTURE.md)

## 0.9.2 · Surface Instinct

- LB and Space open a two-second capture window. Side approaches, braking turns and open-air escape use swept paths. Following samples the surface ahead and can bridge short seams.
- World music starts on takeoff at 35%. The music switch and volume carry over to the next launch.
- 轻按 LB 或空格开启两秒捕获窗口。遇到急弯时飞机可减速，短暂失去接触时会尝试重新贴面。背景音乐随起飞播放，开关和音量保存在本机。

## 0.9.1 · SHIFT

- Added predictive surface approaches, wall climbs, corner transfers and launches on the existing Space/LB control. Surface maneuvers use local collision geometry and affect the assisted score category.
- Added wingmate missions, local observations and conversation memory. The flight loop runs independently of optional model requests.
- The interface and all 21 offline guide chapters use Simplified Chinese for Chinese browser locales and English for other locales. The authored radio line provides the caption and selects the matching recording.
- Alt+Enter toggles fullscreen on Web and Windows. The desktop build starts fullscreen. Packaging produces a root-index HTML5 ZIP for the itch.io browser player.

### 中文

- 空格或 LB 可启用预测式贴面转向、沿墙攀升、转角过渡和主动脱离。实际辅助运动计入独立成绩。
- 伴机可以执行任务、使用本地观测和近期对话记忆。可选模型请求与实时飞行控制分别运行。
- 界面和 21 章离线教程在中文环境中显示简体中文，其余环境显示英文。角色电台按同一条台词记录选择字幕与对应语言的录音。
- 网页与 Windows 均使用 Alt+Enter 切换全屏。桌面版默认全屏，打包流程生成以 index.html 为根入口的 itch.io HTML5 ZIP。

## 0.9.0

- Added WorldForge, its offline prototype analysis, seeded airspace, terrain streaming and matched GLB export.
- Added surface-relative flight with Space and remappable LB. Actual attachment creates a separate challenge score category.
- Added KITE-W and KITE-S to the built-in hangar.
- Replaced local neural and operating-system narration with 16 event-indexed lines recorded in both Mandarin and English. Optional MZK music supports original world pools and player-selected audio.
- Kept the Ascendant terrain as Dragonspine, with historical link migration and compatible high-detail assets.
- Windows NSIS packages remain unsigned.

## 0.8.2 · Dragonspine Ascendant

- Fly through rock arches, deep valleys and a cloud archipelago. The optional high-detail pack covers 121 tiles for seed 334458. Other seeds use the procedural world. [Release notes](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.8.2)

## 0.8.1

- City chunks prepare geometry and collision indices in a worker. Prefetching covers the view and the flight path, with collision taking priority.
- Dragonspine schedules visual tiles against the current device, quality preset and frame load. A bounded cache reuses recently decoded tiles.
- Kokoro reuses short phrases across idle worker shutdowns. After an inference stalls flight, uncached replies can use an available local voice when the pilot enables fallback.
- Windows can download, cancel, verify, repair and remove the official Dragonspine High Pack. The installer checks disk space, the release digest and each tile before replacing the installed pack.
- Desktop settings show WebView2 and the latest stable version, open official release notes, move the world library, and export or import pilot saves. Windows updates use manual installation. The NSIS installer is unsigned.

## 0.8.0

- Shared Windows x64 Tauri client, per-user NSIS build, fullscreen and window-focus controls.
- Native transactional GLB library, player-initiated export and independently installed terrain packs.
- Dragonspine Realm, cloud sea, floating shrines, natural arches and animated dragons with near-flight collision proxies.
- Predictive terrain detail loading with bounded residency and shared collision across platforms.
- Reduced in-flight text, full and fast Sky Inversion transitions and fifth-crossing records in the tutorial.

## 0.7.0 — 2026-11-23

- Generator 4 brings open moon gates, folded towers, terraced orchards, lantern courts and needle exchanges to the infinite city. Regional landmarks, sky gardens, layered bridge spans and moving orbital stations share the Blender district’s loft profiles.
- The five Sky Inversions have distinct architecture. Overhead viaducts connect hanging courtyards, and the atmosphere follows the camera during climbs and origin changes.
- Existing generator 2 and 3 links retain their historical collision geometry. New cities use generator 4 with the existing 220 m streamer and fixed-step flight.
- The editable Blender scene, Geometry Nodes bridge controls, generating script and importable demonstration GLB are included in the source distribution. [Art and flight measurements](docs/WORLD-ART.md)

## 0.6.0 — 2026-11-23

### Added

- A continuous atmospheric ground plane for the mirrored city above the flight world.
- Predictive chunk preparation for high-speed flight and rapid turns, with priority for collision coverage, wingmates and the nearby view.
- Portable seeds for generated GLB layouts. Keep a layout, or replay it with the same imported GLB and import configuration.
- Default system speech with distinct wingmate roles, a speech volume control and voice previews.
- Opt-in Mandarin Kokoro synthesis on compatible WebGPU hardware, with resumable downloads, SHA-256 verification and idle model release.

### Changed

- The title offers direct entry to flight or the searchable 19-chapter tutorial. Contextual help links settings to matching chapters.
- Hardware or network failures in local Kokoro can fall back to system speech or subtitles. Windows Firefox uses the fallback before downloading model weights.
- The stable release archives use the exact manually deployed Pages distribution and its corresponding source.

## 0.5.0

### Added

- In-game guide, common action routing and keyboard, touch and controller navigation.
- A dense unified city with layered corridors, moving gardens, lifts and rings.
- Local GLB world importing, spawn and semantic controls, rigid animation collisions and saved world slots.
- Companion callsigns, dialogue, validated flight commands and feedback from actual wingmate movement.
- Optional push-to-talk, on-device speech and direct DeepSeek ASR, model dialogue and streamed TTS with memory-only BYOK.

### Changed

- New pilots begin in shielded Free Flight with Precision controls, Chase and three wingmates. Chase and Cockpit share per-aircraft anchor presets. Old Nose preferences migrate to Cockpit.
- Sky Inversion carries the camera, aircraft attitude and formation through a checked exit corridor. Distant mirrored skylines follow the world seed.
- Legacy generator links still resolve to their original layouts and score keys.
- GitHub Pages is deployed by a manual workflow run from `main`. Stable tags identify the verified deployed commit.

## 0.3.0-rc.1 — 2026-11-21

### Added

- Challenge grace from 1 to 15 seconds in 0.1-second steps, Free Flight, swept physical shield,
  isolated custom/assisted/journey scores and preserved historical solo records.
- Precision/Classic flight, three camera views, per-model first-person anchors,
  configurable keyboard/gamepad response, mappings, hotplug and optional haptics.
- Up to three independent local companions sharing the streamed collision world,
  with formation, leading, regrouping, avoidance and recovery.
- Optional structured model planning, bounded outcome memory, observable Trust,
  finite geometry-checked Surface Relay and memory-only BYOK with validation,
  timeouts, budgets, cancellation and local fallback. Genuine API evidence is
  separate from synthetic fixtures and recorded-plan experiments.
- Sky Inversion, five reproducible world profiles, safe formation entries,
  skip/reduced rotation and a local fifth-sky signature with continued flight.
- Automated/browser/real-GPU evidence, license/source provenance in distributions
  and deterministic candidate packaging.

### Changed

- New releases use AGPL-3.0-only. Historical MIT grants, notices and both old
  releases remain available; dependency/font licenses remain independent.
- Stable version tags control Pages. Phase merges and RC tags preserve production.

### Fixed

- Bridge collisions after arrival, shadow texture retention, stale world/model
  plans, retry cancellation, rejected audio resume and gamepad Menu over panels.

### Candidate limits

- Human controls/art/AI teamwork and transition pacing await review. Explicit
  capture windows measured up to 58.3 ms. Earlier peaks included PNG capture
  and cannot establish the length of gameplay stalls. Physical gamepad judgment is not claimed.
- OpenAI live authentication was unavailable; actual model evidence uses DeepSeek
  Flash/V4 Pro. No hosted inference service or bundled key is provided.

### Removed

- Cloudflare Pages deployment. The dedicated workflow, Wrangler config, and deploy script are removed.
  GitHub Pages remains the public host. No Cloudflare deployment is claimed.

### Test corrections

- The world-streaming browser test now records the load HUD while buffering is true, instead of
  checking that transient label after the load can already have finished.
- Generation p95 is checked as an order statistic. It is not assumed to be greater than or equal to
  the average, which a heavy tail can pull above the 95th percentile.

## 0.2.0 — 2026-11-09

### Added

- Seeded, reproducible city presets and shareable `seed`, `preset`, `world` and generator-version URLs.
- Continuous proximity feedback, comfort mode, configurable dynamic FOV, chase/cockpit views and a
  dismissible recording hint.
- On-demand 220 m chunk streaming with a collision ring, velocity-directed prefetch, dynamic per-chunk
  BVHs, explicit buffer pauses and floating-origin rendering.
- Deterministic 15-minute streaming simulation, in-flight cancellation coverage and browser evidence
  for chunk replacement, BVH bounds and geometry retirement counters.
- 30/60/144 FPS fixed-rule consistency tests and a headed real-GPU benchmark on AMD Radeon 780M.
- Optional Ephemeral World mode with a 256-entry bounded LRU revision history, stable terrain/bridge
  boundaries, session-local forgetting and scenario-isolated personal bests.
- Stable/Ephemeral world selector and share links carrying mode, seed, preset and generator version.

### Notes

- Automated browser evidence uses headless Chromium and may run on SwiftShader. Real-GPU performance
  is recorded separately and is never inferred from software rendering.

## 0.1.0 — 2026-11-08

Initial public release candidate.

### Added

- Original sakura-dusk procedural megacity with buildings, roofs, bridges, ground, canals, floating
  islands, waterfalls, facades, billboards, blossoms and rooftop gardens.
- Fixed-step arcade flight model with pitch, roll, yaw, boost, chase camera, speed ribbons and WebAudio.
- Exact per-chunk `three-mesh-bvh` nearest-surface queries behind an AABB broad phase.
- 32 m surface-lock band, 5 second grace timer, 3.2 m aircraft collision envelope, impact and
  grace-expiry failure states.
- Local-only best score and instant retry.
- Browser-local GLB import with strict validation, IndexedDB persistence, 180° rotation and removal.
- WebGL2-unavailable fallback UI.
- Unit, browser and release acceptance suites with committed screenshots and machine-readable evidence.
- Cloudflare Pages and GitHub Pages deployment workflows.

### Known limitations

- Cloudflare Pages production deployment awaits account authorization and repository secrets.
- CI/headless evidence runs on SwiftShader; there is no real-GPU performance certification in v0.1.0.
- Draco and Meshopt compressed GLB extensions are not included.
- Keyboard is the primary input on desktop; touch flight controls are not part of v0.1.0.
