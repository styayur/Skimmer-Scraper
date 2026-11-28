# Stock, default depth, terminal swap and their combination

The preassembled test branch `codex/test-depth-and-output-swap-67a5687` passed all four hosted lanes. Its source is `f477acd0a887a60455064fd9d7d2ea11de8f50ac`, directly on Kepler’s `be3440c6476d3184c51c5c7569993b811a5a0945`. In each lane, one Chromium instance opened the same four clean builds against the same seed, inputs and camera schedule. The run finished at 14:11:23 UTC on 2026-11-28. [Combined source](https://github.com/styayur/Skimmer-Scraper/commit/f477acd0a887a60455064fd9d7d2ea11de8f50ac) · [Hosted four-source comparison](https://github.com/styayur/Skimmer-Scraper/actions/runs/46152971465) · [Independent depth-only evidence](../46152257649-1/README.md)

| Source on 67a56870 | Default depth bits | Presentation samples | Full-size composer targets on repeated screen frame | Targets after offscreen output | Direct paired canvases against stock |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stock `67a56870` | 24 | 4 | 2 | 2 | Reference |
| Depth only `24695668` | 0 | 4 | 2 | 2 | 72/72 |
| Terminal swap only `be3440c6` | 24 | 4 | 1 | 2 | 72/72 |
| Depth and terminal swap `f477acd0` | 0 | 4 | 1 | 2 | 72/72 |

Both changes also passed direct comparisons against the combination, each on 72/72 canvases. Every direct pairing compared 57,065,472 RGBA bytes. There were zero changed bytes. On all four product sources the actual scene RenderPass wrote to complete RGBA16F targets with 24-bit scene depth and zero samples. At all 15 scheduled renders the screen received one three-vertex draw. The application still requested a depth clear and enabled depth writes. The two depth-only source edits remove the actual default depth attachment addressed by those operations. The swap change independently avoids allocating the second full-size composer target during consecutive screen-only frames. Offscreen output and an appended pass exercised both targets and produced the expected pixels. [Attachment queries and native draw evidence](audit.json)

| Lane | Stock → combined | Depth → combined | Swap → combined | Raw evidence |
| --- | ---: | ---: | ---: | --- |
| Windows D3D11 · Sakura | 18/18 | 18/18 | 18/18 | [Comparison](windows-2022-sakura-comparison.json) · [Original ZIP](windows-2022-sakura.zip) |
| Windows D3D11 · Kinetic | 18/18 | 18/18 | 18/18 | [Comparison](windows-2022-kinetic-comparison.json) · [Original ZIP](windows-2022-kinetic.zip) |
| Ubuntu SwiftShader · Sakura | 18/18 | 18/18 | 18/18 | [Comparison](ubuntu-24.04-sakura-comparison.json) · [Original ZIP](ubuntu-24.04-sakura.zip) |
| Ubuntu SwiftShader · Kinetic | 18/18 | 18/18 | 18/18 | [Comparison](ubuntu-24.04-kinetic-comparison.json) · [Original ZIP](ubuntu-24.04-kinetic.zip) |

Sakura Megacity and Kinetic City ran at seed 334458. The frozen inputs covered Balanced and High rendering, window changes, flight, bloom, offscreen output, an appended pass and the return to the screen. The occlusion sensitivity check bypassed depth testing on the actual scene’s opaque meshes. Between 145,356 and 185,769 pixels changed in each affected frame, depending on scene and adapter. Restoring depth testing reproduced every byte of the frozen view. In the clean production applications, all 16 source/scene/adapter combinations passed the real quality button, takeoff with three companions, camera changes, keyboard boost and release. The offline audit decoded all 432 full-canvas PNGs and checked their recorded RGBA digests and pairwise differences. [Offline verifier](../../review/audit.py) · [Artifact digests](acquisition.json)

The independent presentation-AA diagnostic changed only the fixture’s canvas request. With default depth still at 24, it measured zero presentation samples and passed 72/72 canvases against its AA-on reference in this run. All four product builds continue to request AA. D3D11 on the Microsoft Basic Render Driver reported supported renderbuffer sample counts of 16, 8, 4, 2 and 1 for RGBA8, RGBA16F and DEPTH_COMPONENT24. Vulkan SwiftShader reported 4. Both granted four samples on the ordinary canvas. These measurements characterize two hosted software adapters. A physical GPU performance trial remains a separate gate. [Windows backend](windows-2022-sakura-adapter.json) · [Linux backend](ubuntu-24.04-sakura-adapter.json)

The clean combined static entry is `assets/index-C9zJeskM.js`, 1,307,801 bytes, SHA-256 `49317f27fd9cb4ef4572a447cea617cf2a3bce4c1afa1e9378dd4362940cc653`. The hosted build artifact contains all four static games and the separately identified fixture bundles. [All build and entry identities](builds.json) · [Hosted builds artifact](https://github.com/styayur/Skimmer-Scraper/actions/runs/46152971465/artifacts/15265534602)
