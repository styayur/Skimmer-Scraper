# Default framebuffer depth on Sakura Megacity and Kinetic City

The depth-only candidate passed all four hosted lanes on main `67a568705cd0cabe18d467f465ae745e784aa245`. Both Windows lanes used ANGLE D3D11 on the Microsoft Basic Render Driver. Both Ubuntu lanes used Vulkan SwiftShader. Each measured 24 default depth bits on stock and zero on the candidate, with four presentation samples in both cases. The candidate changes only the WebGL2 context and matching Three renderer depth options in `GameRenderer.ts`. The run finished at 14:01:18 UTC on 2026-11-28. [Depth-only source](https://github.com/styayur/Skimmer-Scraper/commit/2469566808a79f39aac621c5740241d1867e3029) · [Hosted run](https://github.com/styayur/Skimmer-Scraper/actions/runs/46152257649) · [Frozen fixture and inputs](https://github.com/styayur/Skimmer-Scraper/tree/de23f750d6871eb13153078c716c793ac162aabe/acceptance/composer-screen)

| Configuration | Granted default depth bits | Default samples | Sample buffers | Actual scene target |
| --- | ---: | ---: | ---: | --- |
| Stock and repeated stock | 24 | 4 | 1 | RGBA16F, depth 24, zero samples |
| Depth-only candidate | 0 | 4 | 1 | RGBA16F, depth 24, zero samples |
| Test-only presentation AA off on stock | 24 | 0 | 0 | RGBA16F, depth 24, zero samples |

Every ordinary scene pass rendered to a complete offscreen framebuffer. The final canvas received one three-vertex draw and a clear with the depth bit set on each of the 15 scheduled frames. The GPU API reported depth testing and depth writes enabled for the draw. With zero default depth bits there is no presentation depth attachment for those operations. Render targets, dimensions, pixel ratio, draw counts, flight state, camera, shadows, bloom, and subsequent pass destinations matched stock. Both adapters were software renderers. Physical GPU bandwidth, allocation size and frame time were outside this measurement. [Recomputed attachment and image results](audit.json)

| Hosted scene | Depth-only exact canvases | AA diagnostic exact canvases | Pixels changed by deliberately bypassing scene occlusion | Pixels changed after restoring scene occlusion | Evidence |
| --- | ---: | ---: | ---: | ---: | --- |
| Windows D3D11 · Sakura | 18/18 | 18/18 | 185,737 | 0 | [Observations](windows-2022-sakura-comparison.json) · [Original ZIP](windows-2022-sakura.zip) |
| Windows D3D11 · Kinetic | 18/18 | 18/18 | 145,632 | 0 | [Observations](windows-2022-kinetic-comparison.json) · [Original ZIP](windows-2022-kinetic.zip) |
| Ubuntu SwiftShader · Sakura | 18/18 | 18/18 | 185,769 | 0 | [Observations](ubuntu-24.04-sakura-comparison.json) · [Original ZIP](ubuntu-24.04-sakura.zip) |
| Ubuntu SwiftShader · Kinetic | 18/18 | 18/18 | 145,356 | 0 | [Observations](ubuntu-24.04-kinetic-comparison.json) · [Original ZIP](ubuntu-24.04-kinetic.zip) |

Each lane used seed 334458 and nine active streamed chunks. Fifteen complete RGBA8 readbacks covered title, flight, resize, Balanced, High, bloom, offscreen presentation, an appended copy pass and return to the screen. Three further canvases held the actual scene and camera fixed, first rendering normally, then bypassing depth tests on opaque geometry, then restoring those tests. This exercised seven opaque materials in Kinetic and 23 in Sakura. Repeated stock, depth-only and the independent AA control each matched stock across all 72 paired canvases and 57,065,472 RGBA bytes. The AA override ran only in the fixture. The stock and depth-only product builds both request antialiasing.

Each lane also opened the stock and candidate production entry points and exercised the actual quality button, takeoff, three companions, camera toggle, keyboard boost and release. The fixture and clean product JS entries have separate SHA-256 identities. The offline audit decoded all 288 lossless PNGs and reproduced every per-canvas RGBA hash, byte comparison and occlusion control from the four original ZIPs. [Build and entry hashes](builds.json) · [Actions archive identities](acquisition.json) · [Offline audit script](../../review/audit.py)
