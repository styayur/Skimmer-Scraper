# Continuum 0.13.0 candidate · 连续体候选

[Continuum v0.13.0](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.13.0) shipped from `a05b8f24`. The paired GPU test covered the city route. All six human checks, including flight in the District and physical controller feedback, remained unperformed under a separate waiver for this release only.

v0.13.0 正式版基于 `a05b8f24` 发布。实机显卡对比使用的是城市航线。包括连续体城区试飞和实体手柄反馈在内的六项人工检查均未执行。此次发行单独获得豁免，后续版本仍需独立验收。

Continuum District is a finite, static world for free exploration. In the current client, press **U**, expand **V2Wpro worlds** and choose **Continuum District**. Review the source, then select **Confirm download and inspect**. Leave the geometry unchanged and choose **Activate world**. For a local candidate use `?catalog=continuum&seed=334458`. Keep the layout and save the world to revisit it without downloading again. Local GLB files and exported flight reports stay on the player's device.

按 **U** 打开世界高级设置，在 **V2Wpro 合作世界** 中选择 **连续体城区**。核对来源后选 **确认下载并检查**，保留原始布局，再选 **启用世界**。

从空中庭院起飞，先在宽阔步道熟悉捕获和脱离，再探索拱廊、缎带、螺旋塔及天空碗。没有强制比赛或检查点。空格/LB 发出捕获或脱离意图；辅助仍受支撑面、机体净空和速度约束，不能保证任意角度捕获。按 C 切换追尾/驾驶舱，G 返回世界入口，Esc 暂停，T 主动通讯。Shift+C、Shift+B、Shift+H 分别调整字幕、伴机面板和遥测。

## Motion and presentation

The existing 120 Hz simulation owner calls one selected motion package. Surface Flow adds continuous support tracking, curvature prediction, early braking, swept hull checks and bounded release. Camera roll blends during supported motion; turn preview stays small and disappears in comfort mode. Synthesized surface resonance and capture/transfer/release/lost cues complement the flight view. Controller pulses are optional and unsupported actuators never interrupt flight.

Use reduced visual stimulation and the camera comfort option to compare presentation. The flight UI keeps Aperture's immersive/minimal/full presets; no new persistent panel is required. Wingmates use the same collision world and apply clearance-based braking every fixed step. Formation steering yields to the available stopping distance, and low-speed braking is no longer undone by a minimum-speed clamp. Acceleration remains bounded at 85 m/s²; shields still record actual impacts. Diagnostics record motion continuity and companion impacts; automated observations do not establish subjective comfort or physical vibration quality.

## Versioned compatibility

| Geometry | Motion owner | Scope |
| --- | --- | --- |
| Exact Continuum GLB, unchanged | Jielliuq 0.5.0 | Candidate finite static district |
| Original verified gallery / helix | Jielliuq 0.4.0 | Aperture behavior retained byte for byte |
| `?motion=legacy` | Legacy Flight | Explicit comparison and fallback |
| Transformed, dynamic, variant, unknown or streaming world | Legacy Flight | No support expansion |
| Original Issue #96 S-curve | Legacy Flight | Excluded known limitation |

The producer commit, GLB bytes and SHA-256, engine commit, source digest and package digest are pinned in `src/world/continuum/upstream.json`. The delivery and engine capabilities are served under `contracts/`. A manifest or capability declaration alone does not qualify an arbitrary world.

The original District GLB and producer manifest remain byte-identical. `generationMotionSource` identifies the solver used to generate that artifact; `motion.source` identifies the optimized solver executed by this client. The contract test requires every capability field except that explicitly recorded source identity to match, and verifies both the original manifest digest and the exact runtime package digest. Geometry, inputs and performance thresholds are unchanged.

## Evidence and limits

Rule 7 originates in V2Wpro's motion-aware building recipe. Earlier balcony and helix contact failures remain in the joint experiment archive. Eighteen controlled routes and four frozen holdout seeds are measured independently of browser flight. After a flight in the district, press **U** and choose **Download player flight diagnostic**. Open the report in V2Wpro Motion Inspector with the matching world and seed.

Issue #96 remained unresolved in this candidate. The new solver maintains contact in the original experiment but first reaches FLIGHT at 2.558333 s, later than the unchanged 2.300 s deadline. The original GLB, input, seed and Legacy/0.3/0.4 failures remain evidence. This candidate excludes the asset from Surface Flow. The separate [Morphogenesis trial](MORPHOGENESIS-TRIAL.md) documents later tests.

The release required regression tests on clean source, protected CI, Windows installation and six historical upgrade and rollback chains. The merged source passed 73 Chromium tests and all six Windows chains. The automated browser and WebView2 results cover software behavior only.
