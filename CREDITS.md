# Credits and licenses

## Continuum

The living coasts use [V2Wpro stream 0.15.0](https://github.com/styayur/V2Wpro/tree/4f787bd85e4c81811f7ad08459fefd0a0f409990/stream) under MIT and [Jielliuq 0.12.0](https://github.com/styayur/Jielliuq/tree/86778255fba6597afb4f4bfb89e437efbc257093) under AGPL-3.0-only. See the [archive hashes and flight evidence](acceptance/v0.23.0.json), [integrity pins](vendor/pins.json) and [generated notices](licenses/DEPENDENCIES.json). The coast director and lighting are original. Earlier links retain their original providers.

## Horizons

The coastal routes use [V2Wpro stream 0.14.0](https://github.com/styayur/V2Wpro/tree/aa98bd37a0ef642953277437382f01c00a86656f/stream) under MIT and [Jielliuq 0.11.0](https://github.com/styayur/Jielliuq/tree/a2d9eb0f73b909858edd257b03fe08afc692e17d) under AGPL-3.0-only. [Archive hashes](acceptance/v0.22.0.json), [integrity pins](vendor/pins.json) and [generated notices](licenses/DEPENDENCIES.json) identify the exact inputs. The ferries, channel lights, deck shader and game captures are original. No external game models, recordings or textures are bundled with these routes.

## Tidal routes

The opt-in routes use [V2Wpro stream 0.13.0](https://github.com/styayur/V2Wpro/tree/11e8bef40df19f3df9321e08be0724216d8cce42/stream) under MIT and [Jielliuq 0.10.0](https://github.com/styayur/Jielliuq/tree/871ab2206e43310d8b810cc2cb6e66d64d6d3181) under AGPL-3.0-only. Each archive carries its own notices. See vendor/pins.json for package integrity and licenses/DEPENDENCIES.json for runtime notices. The arch profiles, flock geometry and camera controls are original. No external game assets, model checkpoints or new recordings are included.

Candidate static distributions include the complete project AGPL license,
historical MIT notice, the runtime/font notices and lockfile dependency inventory.
The source link is pinned to the actual build commit; third-party notices and
player-owned local models retain their original terms.

## Project code and generated art

The partner catalog references V2Wpro's original MIT worlds. The deterministic browser import test includes the 18,928-byte Relay District from V2Wpro v0.3.0. Copyright © 2026 V2Wpro contributors. [Source GLB](https://github.com/styayur/V2Wpro/blob/7eb42fd3db2693989db7d3626101ed1b6e92e533/examples/district.glb) · [MIT license](licenses/V2Wpro-MIT.txt).

The Blender district, loft profiles, materials, GLB, procedural tower library and
inverted city geometry introduced for v0.7 are original work licensed under
AGPL-3.0-only. Blender 5.2.4 generated the reference scene and Cycles renders. The three bridge spans share an original metre-scaled Geometry Nodes group.
The game builds its meshes from the same profiles. The source and generation
instructions are in [art/district](art/district/README.md).

The five Sky Journey palettes/parameter profiles, inversion choreography and fifth-sky
light sculpture/signature are original procedural work. No third-party models, world
generation service, textures or runtime dependencies were added for this feature.

- Skimmer-Scraper source code and original procedural world/aircraft geometry: AGPL-3.0-only for v0.3 onward; historical MIT grants retained, © 2026 styayur.
- Sky, facade textures, signage, blossom, particles, aircraft materials, engine sound and wind noise
  are generated at runtime by this repository. Imported GLB files remain user-owned local data and are
  not shipped with the game. The aircraft and four world test fixtures are original assets.
- src/audio/synth.ts contains an original WebAudio engine/wind synthesis graph; no audio recordings are
  bundled.

## Runtime and build dependencies

| Package | Version | License | Use |
| --- | --- | --- | --- |
| [three](https://github.com/mrdoob/three.js) | 0.187.0 | MIT | WebGL2 scene graph and rendering |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | 0.9.18 | MIT | exact closest-surface queries |
| [Vite](https://github.com/vitejs/vite) | 8.3.8 | MIT | development server and static build |
| [Vitest](https://github.com/vitest-dev/vitest) | 5.1.0 | MIT | unit/integration tests |
| [Playwright](https://github.com/microsoft/playwright) | 1.65.1 | Apache-2.0 | browser interaction and screenshot tests |
| [TypeScript](https://github.com/microsoft/TypeScript) | 7.0.2 | Apache-2.0 | type checking |
| [fake-indexeddb](https://github.com/dumbmatter/fakeIndexedDB) | 6.2.8 | Apache-2.0 | IndexedDB tests |
| [Syne](https://fontsource.org/fonts/syne) | 5.3.0 | SIL OFL 1.1 | display typography |
| [IBM Plex Sans](https://fontsource.org/fonts/ibm-plex-sans) | 5.3.0 | SIL OFL 1.1 | interface typography |
| [gtk-rs GLib](https://crates.io/crates/glib/0.18.5) | 0.18.5 | MIT | Linux GTK3 bindings with the [Vextessera source backport](https://github.com/styayur/vextessera/tree/c3c5b32edb915f2173b7fb2436e3facb64e67b71/vendor/glib) |

The Linux desktop source includes the gtk-rs contributors’ [copyright notice](vendor/glib/COPYRIGHT)
and [MIT license](vendor/glib/LICENSE). The [backport record](security/glib-backport.md)
identifies the upstream fix and the donor’s subsequent changes.

Exact transitive dependency versions are recorded in `package-lock.json`; their license terms remain
in their respective packages. Font files are distributed through Fontsource under the SIL Open Font
License 1.1.

Local world imports use codec builds shipped with Three.js. Draco by Google and Basis Universal by
Binomial LLC use [Apache-2.0](licenses/APACHE-2.0.txt). Basis Universal includes its
[attribution notice](licenses/BASIS-UNIVERSAL-NOTICE.txt). Meshoptimizer 1.1 by Arseny Kapoulkine
uses its [MIT license](licenses/MESHOPTIMIZER-MIT.txt).
Three.js also bundles Don McCurdy's [KTX-Parse](licenses/KTX-PARSE-LICENSE.txt) and
[zstddec-wasm](licenses/ZSTDDEC-LICENSE.txt). The latter includes the Zstandard license.

Wrangler (MIT OR Apache-2.0) was previously a devDependency used only for the cancelled Cloudflare
Pages path. It is no longer installed. Git history retains the exact versions that were used.

No new third-party models, textures, code or audio were introduced for v0.2.0. All new city and UI
geometry remains procedurally generated by this repository.

## Research references

The static and animated world test scenes in `tests/fixtures/worldGlb.ts`
are original synthetic fixtures. Compatibility checks also used Khronos glTF
Sample Assets. BoxVertexColors and MeshoptCube are CC0. CarConcept is CC BY 4.0
and credited to DGG and Eric Chadwick in its upstream metadata. These sample
files were used locally for verification. [Khronos glTF Sample Assets](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/e124e8d8d7330a5372bc2b4d00d39a4a9d7997ea)

Engine and wind sounds are synthesized locally from original project code.
Optional DeepSeek speech uses the provider's HTTPS endpoints. Release testing
used locally generated Windows speech fixtures for scout commands.
English companion clips use original project scripts, rendered offline with Flite 2.2, the CMU US SLT voice trained on the CMU ARCTIC corpus, and opus-tools. The voice corpus permits commercial use and distribution with attribution. See [voice license](licenses/CMU-ARCTIC-SLT.txt) and [render source](art/radio/render.py).

Mandarin companion calls use original project scripts and three composite character voices derived from Icefall's AISHELL-3 VITS weights. Corpus credit goes to Yao Shi, Hui Bu, Xin Xu, Shaoji Zhang and Ming Li. Model credit goes to the k2-fsa Icefall project. The game ships the rendered audio. [Corpus](https://www.openslr.org/93/), [model](https://huggingface.co/csukuangfj/icefall-tts-aishell3-vits-low-2024-04-06), [Apache License 2.0](licenses/APACHE-2.0.txt), [render source](art/radio/render_mandarin.py).

The v0.3 model planner adapter, validator, Trust/Relay rules and relay line effect
are original repository code; no external AI/steering SDK or hosted proxy was added.
Paid evidence uses DeepSeek Flash/V4 Pro through its official HTTPS API with an
environment-only operator key. Runtime inference is optional and not bundled.

Fly Dangerous was inspected at README `fd481fa5a99632e706e1920a4723e08ff5dd24f1`:
its code is GPLv3 and its original assets are CC BY-NC-SA 4.0. Its assets, branding,
logo, code and sound were not copied. Only public product concepts informed the
independently authored control/peripheral design here.

v0.3 flight controls, shield, autonomous steering, instanced companion geometry
and HUD are independently authored here. No source, models or audio from Fly
Dangerous or Superflight are included; no robotics/steering library was added.

These works informed product and engineering decisions. Unless explicitly noted below, no code,
meshes, textures, shaders, audio or other assets from them are included here.

- **Skyward** by xpereta — <https://github.com/xpereta/skyward>. Studied arcade flight feel,
  deterministic pure simulation boundaries, chase-camera framing and procedural aircraft presentation.
  The repository exposes no reusable license at the time of review (license API returned 404).
  Therefore **no Skyward code, visuals or assets are copied or adapted**.
- **Neon Zenith** by Bill Chan — <https://github.com/billpwchan/neon-zenith>. MIT source license;
  project assets retain separate terms. Studied vertical-city composition, instancing/LOD, facade
  grammar and CPU spatial indexing/height-query ideas. This project uses an independently designed
  chunked AABB + BVH nearest-surface adapter and does not copy Neon Zenith code or assets.
- **Sakura Fantasy** by Bill Chan — <https://github.com/billpwchan/sakura-fantasy>. MIT source
  license; project assets retain separate terms. Studied environment art direction: seasonal sakura
  color, atmospheric depth, water/lantern light and restrained UI. No code, textures, models, audio
  or other assets are copied.

See [docs/RESEARCH.md](docs/RESEARCH.md) for the concrete design conclusions and rejected shortcuts.

Original pre-v0.3 MIT copyright and permission notice: [licenses/PROJECT-MIT-v0.2.0.txt](licenses/PROJECT-MIT-v0.2.0.txt). Third-party package and font licenses remain independent; see licenses/DEPENDENCIES.json.

### Desktop runtime

Tauri, tauri-build and the Tauri CLI are provided by the Tauri contributors under MIT or Apache-2.0 (https://github.com/tauri-apps/tauri). The Windows application icon derives from this project's flight mark. WebView2 Runtime is distributed by Microsoft under its own license.

The local world library uses rusqlite (MIT), bundled SQLite (public domain), RustCrypto SHA-2 (MIT or Apache-2.0) and serde_json (MIT or Apache-2.0).

### Dragonspine

Crownback's skinned meshes, armature and wingbeat are original project assets licensed under AGPL-3.0-only. Run Blender 5.2.4 with `--background --python art/dragonspine/author_crownback.py` to rebuild the editable scene and the three glTF detail levels.

The generated terrain, normal map and landmarks are original Skimmer-Scraper assets under AGPL-3.0-only. The original realm assets remain in the corresponding v0.8.2 source. Windows dependency notices are collected from Cargo's resolved packages in src-tauri/desktop-notices.txt. The desktop application uses Microsoft Edge WebView2 Runtime. NSIS packages are unsigned unless the release report explicitly records a verified Authenticode signature.

The Windows world library downloads the official terrain archive with reqwest (MIT or Apache-2.0, https://github.com/seanmonstar/reqwest), stages it with tempfile (MIT or Apache-2.0, https://github.com/Stebalien/tempfile), reads ZIP entries with zip (MIT, https://github.com/zip-rs/zip2), and checks disk space through windows-sys (MIT or Apache-2.0, https://github.com/microsoft/windows-rs).

The native Windows folder picker uses rfd (MIT, https://github.com/PolyMeilex/rfd).

The Windows release QA meter uses pycaw and comtypes under MIT, and psutil under BSD-3-Clause. [pycaw](https://github.com/AndreMiras/pycaw) · [comtypes](https://github.com/enthought/comtypes) · [psutil](https://github.com/giampaolo/psutil)

### City passage module

The celadon gate GLB and its authoring script in art/world-modules are original Skimmer-Scraper work under AGPL-3.0-only.

World music and its composition scripts are original project works. The music selector is adapted from styayur/mzk under MIT. See [MZK integration](docs/MZK.md) and [MIT notice](licenses/MZK-MIT.txt).

KITE-W, KITE-S and the WorldForge terrain and vault recipes are original project assets under AGPL-3.0-only. Blender source and generation scripts are under art/aircraft and art/world-modules.

### Continuum District and Surface Flow

Continuum District is an original finite static world by the V2Wpro contributors under MIT.
The producer commit, GLB digest and capability contract are pinned in `src/world/continuum/upstream.json`
and `public/contracts/continuum.manifest.json`. The source recipe is `src/continuum-world.js`
at https://github.com/styayur/V2Wpro/tree/ce1f2fb66a73367f4a3be08b85afe6636d1b72f2 .
The existing `licenses/V2Wpro-kinetic-MIT.txt` retains the producer's MIT notice.

Jielliuq 0.5.0 (AGPL-3.0-only) supplies Surface Flow for the exact Continuum GLB.
`vendor/jielliuq-0.5.0.tgz` contains the engine source and license, SHA-256
`1b43507ca1d937352d6a457f9455ee44945a039446df9f70bfddfc746a29ff18`.
Jielliuq 0.4.0 remains separately installed as `jielliuq-aperture` for the verified Aperture
gallery and helix; its unchanged package SHA-256 is
`40a6800f17797012aeb89a4ee4c14644d9e20fbf0d744a57779b7fb1c7c3ab9e`.
Source: https://github.com/styayur/Jielliuq . Unknown, altered, dynamic, streaming and Issue #96
geometry retains Legacy Flight. Synthesized flight and Surface Flow sounds are original code;
no sound samples or external audio service are introduced.

### Colorful Worlds Alpha

Kinetic Metropolis (Vertical Core) and Verdant Abyss use original V2Wpro geometry, materials, distant Gaussians and route data under MIT. The game renders both library previews from their packaged meshes. The package manifests record provenance and per-resource digests. Exact generator and motion revisions are linked in the [Metropolis pin](src/world/hybrid/pin.json) and [Verdant Abyss pin](src/world/hybrid/verdant-pin.json). [V2Wpro](https://github.com/styayur/V2Wpro)

Spark 2.4.0 renders the optional Gaussian skyline using the same Three.js context as the game. The distribution includes its MIT notice. [Spark source](https://github.com/sparkjsdev/spark/tree/v2.4.0)

The `jielliuq-continuity` archive (`vendor/jielliuq-0.6.0-alpha.1.tgz`) includes the AGPL-3.0-only source for the reviewed finite-static capability and lease implementation. Its SHA-256 is `15c4716161f8cde397a16ec1a8bbc6923e02a564674a04aa4405b2cfe0c023f4`. [Jielliuq](https://github.com/styayur/Jielliuq)

### Kinetic City and Dragonspine canyon spans

Jielliuq 0.3.0 (AGPL-3.0-only) supplies finite static-world motion and continuous sphere sweeps. The unmodified release package is vendored as `vendor/jielliuq-0.3.0.tgz`, SHA-256 `fbb47979a48016cc9e144eee1549a49e7521e0a9331dd7fb073495147544a3d5`. It includes corresponding source and license; upstream source: https://github.com/styayur/Jielliuq/tree/v0.3.0 . Only the original gallery and helix geometry is enabled. Altered geometry, dynamic worlds and unverified assets retain Legacy Flight.

The [producer lock](src/world/kinetic/upstream.json) records the V2Wpro source revision and the digest of the [bundled exchange manifest](public/contracts/v2wpro-0.4.0.json). The manifest binds the WorldIR and flight schemas, six-module library, three partner GLBs and the included source recipes and profiles. Run `python scripts/verify-v2w-release.py PATH_TO_V2WPRO --require-tag` to check the release tag and all listed bytes from the independent producer repository.

The six parametric modules in `src/world/kinetic/kinetic-flight-modules.r2.json` are by the V2Wpro contributors, copyright 2026, under MIT. Skimmer vendors the boost-profile revision 2 source bytes at commit `0ddae11cabf6c053f074b51b7e7efdd7e75da18c` with SHA-256 `02d807f0ae74a011c45043d0fa0144260c5e36236c2d1695b912e839f9d9dabd`. The runtime builds its meshes locally. [Production catalog](https://raw.githubusercontent.com/styayur/V2Wpro/0ddae11cabf6c053f074b51b7e7efdd7e75da18c/examples/kinetic-flight-modules.json) · [Original research catalog](https://github.com/styayur/V2Wpro/blob/43cbe696592ce7bbab17140cbb8c6fc6a07478e9/examples/kinetic-modules.json) · [MIT notice](licenses/V2Wpro-kinetic-MIT.txt)

## Immersion

The KITE-07, KITE-W and KITE-S airframes and propulsion shaders are original project work under AGPL-3.0-only. The parametric airframes live in `src/render/proceduralAircraft.ts`. Run `npm run aircraft:build` to export the two bundled GLBs. The gallery thumbnails are rendered from the game's own worlds and aircraft. To refresh them, run the Vite dev server on port 5188 and execute `node scripts/capture-immersion.mjs`. No external models or photographs were added.

* [V2W Stream 0.7.0-rc.6](https://github.com/styayur/V2Wpro/tree/37774889552adbe57819d9e9a801b6b5c24ffabe/stream) is distributed under MIT. The original notice is included in the vendored package and dependency inventory.
The three stream themes and surface shaders are adapted from Skimmer-Scraper commit 60bb8a0.

## Integration stream

[V2Wpro](https://github.com/styayur/V2Wpro) by styayur, MIT. The pinned
0.9.1 release archive includes its license. SHA-256
`d9b852dfb0ab954d0f26989598c4aae9654ba6296b80ef8bc10cc41974ef16ed`.
Use `?theme=v2w091-snowmelt&seed=66107` or `?theme=v2w091-estuary&seed=8131`
for an open river viaduct. The prefix also selects the three 0.9.1 legacy
themes. Unprefixed URLs keep the existing packages. External streams have
no migration gates. Their water skin is omitted. Use `&motion=legacy` for
comparisons. The client still checks static imports separately.

[Jielliuq 0.7.0](https://github.com/styayur/Jielliuq/tree/d10d99554a4ac9ae22b29079eea27da3694d90a4)
provides the motion solver for these versioned links in production and in the
Convergence review build. The package includes its AGPL-3.0-only license.
The SHA-256 of `vendor/jielliuq-0.7.0.tgz` is
`3a2c73156c78f20c372795fde536d48f267b0d2240b56b9d50b4dc5c72e2303d`.
