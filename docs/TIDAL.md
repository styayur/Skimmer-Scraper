# Tidal flight · 潮门

Run `npm ci`, `npm run build` and `npm run preview -- --port 53646 --strictPort`. Use the local [snowmelt](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-snowmelt&seed=8131) or [estuary](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-estuary&seed=8207) route. These are the Tidal routes from 0.21.0. In the 0.22.0 source, open them via the links above. The [Horizons](HORIZONS.md) gallery has no Tidal cards. Check the [release list](https://github.com/styayur/Skimmer-Scraper/releases) for public builds.

Keep the gold tips on either side of the nose. A centre pass is scored within 18 metres of a gate, without impact on the crossing step. Keep flying after the twelfth gate. The moving decks support gliding. Swifts are decorative and fly in three formations.

Press P to pause and compose. Use arrows to orbit, minus or equals for zoom, Enter for a PNG. J and L seek by a tenth of a second. Space plays recent poses at half speed, limited to four seconds and currently covered terrain. Press P or Escape to return. The photographic replay shows the recorded pilot, decks, swifts and weather. Wingmates and particles stay at pause time. It does not restore a previous game state.

Press I to inspect the current segment and review possible changes. K downloads the first minute of local flight positions. Feed this to the [V2Wpro flight study](https://github.com/styayur/V2Wpro/blob/v0.13.0/docs/autogenesis.md). A revision may add -o8, -o16 or -o24 to the exact theme. Each variant retains its own world identity. Try the [wider crossing](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-snowmelt-o16&seed=8131). Old links with v2w091 retain their previous generation and flight packages.

## 玩法

按上方命令启动本地预览，点开融雪（snowmelt）或河口（estuary）链接。两条航线来自 0.21.0，0.22.0 仍可通过链接进入，世界目录中没有对应卡片。将机头保持在两侧金色尖顶之间。无碰撞地穿过门心附近 18 米以内可得分，十二道门之后继续自由飞行。浮台可滑行，鸟群只参与画面。

按 P 进入摄影，方向键环绕，减号与等号缩放，回车导出 PNG。J 和 L 以 0.1 秒为单位前后移动，空格半速回看已加载区域内最近四秒的姿态，P 或 Escape 返回。回看重现飞机、浮台、鸟群、风、云和水面的光影，僚机与粒子保持暂停时的状态。

按 I 检查当前航段并查看可选修订。K 导出首分钟航迹，交给 [V2Wpro](https://github.com/styayur/V2Wpro/blob/v0.13.0/docs/autogenesis.md) 检查。修订键与种子共同确定世界。链接末尾的开口参数改变中央列拱门，两侧区块保持原几何。旧航线仍可单独打开。

## Experiments

For the browser studies, run `npx playwright install chromium` in a second terminal at the repository root. The Tidal flight scripts request D3D11 on Windows. Use new output names for each run.

The short lines and rests between arch groups draw on general ideas about proximity, momentum and exploration in [Superflight](https://store.steampowered.com/app/732430/Superflight/), [Fly Dangerous](https://store.steampowered.com/app/1781750/Fly_Dangerous/) and [Exo One](https://store.steampowered.com/app/773370/Exo_One/). Geometry, flight rules and interface are original. The existing flight synthesis responds to speed and surface state.

`node scripts/cull-study.mjs result.json` compares 65,536 sphere masks in headless Chromium. All flags matched. CPU median was 0.7 ms and WebGPU dispatch plus readback was 3.4 ms on this run. These numbers exclude drawing and cannot certify GPU performance. The 54 instanced wings stay on the existing WebGL2 path. [meshoptimizer](https://github.com/zeux/meshoptimizer) motivated separate culling tests. [SuperSplat](https://github.com/playcanvas/supersplat) and [gsplat](https://github.com/nerfstudio-project/gsplat) informed the rendering review. The existing Spark district experiment has separate collision geometry. Its tests cover sorting, failed sky assets and missing collision geometry. No CUDA runtime is required.

## Contact replay

For a no-input observation run `node scripts/tidal-cruise.mjs http://127.0.0.1:53646/ cruise` with the same server. The pilot tries to fly straight through a curved path. Shield recovery changes the position and may send the pilot above later gates. The log records both the attempted endpoint on each impact and the corrected trajectory. The first 256 attempts fit in the replay budget. Every impact within the first 60 seconds is marked. A missing or unreproduced attempt disables automatic revision. The compiler verifies the 3.20 m body or 3.26 m shield sweep on the corresponding step.

直接飞行会偏离弯曲航道。护盾弹开后，飞机可能从后续门顶飞过。记录分别保存接触前目标和修正后位置，最多保存 256 个接触目标。首分钟内的全部碰撞仍会标记，证据不全时世界编译器不自动建议修订。

## Input and deck tests

On a Tidal route, the pilot can press and release a flight key between two simulation samples. One pending pulse per key is retained until the next accepted simulation step. A streaming delay may reject a proposed step without consuming the pulse. Opposite directions cancel. Focus loss, pause and input disable clear the pending set. The older routes still use held keys alone.

With a clean build served at port 53646, run `node scripts/tidal-response.mjs http://127.0.0.1:53646/ result.json --paired`. The measurement spans a browser event timestamp and the first animation frame showing a matching boost control. It includes polling delay. Paired headless keyboard runs on build 890f0d8 showed 21.8 ms p95 on the archived route and 28.3 ms on the new route. The follow-up on bb6e29f measured 20.6 ms and 25.4 ms respectively. Each route received 128 events per build. Both trials were run concurrently with browser tests. The new route still showed a higher p95. The measurements do not establish a hardware or end-to-end latency improvement.

`node scripts/deck-cost.mjs costs.json` times only a pose and its collider update. The optimized path is restricted to pure translations. Each distance, contact and glide query still operates on geometry. A change from a non-translating pose uses full transform handling. See tests/unit/deckMotion.test.ts and acceptance/frontier/deck-cost.json.

## Two valleys

Snowmelt has cool, high haze. Estuary catches the last warm light. Wind advects a cloud field and water highlights, changes the light through cloud cover and shifts the swifts around the decks. These effects use elapsed simulation seconds or the chosen replay tick. Wind exerts no force on the pilot. The producer clips a second mesh at the shoreline. Only the original solid triangles reach the collision index. A malformed liquid packet is rejected.

## Repeating the flight study

Start the clean preview on port 53646. The cruise script takes a base URL, a **new** output folder and optionally `--follow` or `--boost`. Use the folders `cruise2`, `follow` and `boost` respectively. The two controlled runs use the public crossing path and browser key events, without modifying the simulation. The compiler CLI accepts the path of the locked Jielliuq Three adapter and a downloaded flight file. Save its output as `<valley>-audit.json` beside the flight. The example below checks the archived flights, so it needs no browser or server. Put a trusted [V2Wpro checkout](https://github.com/styayur/V2Wpro) with `tools/tidal-feedback.js` in `../V2Wpro`. Install its dependencies there with `npm ci`, then return to the game root. The script runs the compiler against `vendor/jielliuq-frontier/runtime/dist/three.js` and compares every report to the saved audit.

```sh
node scripts/tidal-recheck.mjs ../V2Wpro/tools/tidal-feedback.js acceptance/frontier/build-e94e6cb
node scripts/tidal-latency.mjs acceptance/frontier/build-e94e6cb/response-e94-1.json acceptance/frontier/build-e94e6cb/response-e94-2.json acceptance/frontier/build-e94e6cb/response-e94-3.json
```

[Six flights](../acceptance/frontier/build-e94e6cb/flights-read.json) on e94e6cb predate the weather change. The two straight flights scored 4 and 3 gates and each hit one crossing. All four controlled flights cleared 12 gates each. The compiler checked 16,031 controlled chords and reproduced both attempted contacts on the straight flights. This covers two seeds with a scripted controller.

Three paired rounds of 384 events per route in total, after the browser suite, gave 18.5 and 17.8 ms p95. The largest Tidal delay of 108.3 ms was in a run with a 108.5 ms animation interval, 2.7 ms maximum fixed step and just the initial coverage wait. The trace cannot assign the delay to a particular rendering task. Load differs from both earlier experiments.

融雪采用冷色薄雾，河口保留暖色暮光。云层、鸟群与水面反光随模拟时间变化，风只影响画面。V2Wpro 负责裁切岸线，水面不进入碰撞网格。旧构建的两条直飞轨迹都出现护盾接触，独立回读重现了两次。模拟键盘转向后，常速和加速在两条航线上均通过全部十二道门。这项试验不能代替玩家体验评估。

## Route review

Press I in flight on a Tidal route to pause and check your path locally. The native V2Wpro study runs in a disposable worker with the same Jielliuq adapter used in the game. If it can reproduce a hit on an arch, it tries the wider openings in order. The action opens a new route with the same seed. Press Escape to resume the old one instead. The first minute is the recording limit. The panel withholds revisions for incomplete recordings, unsupported tracks, other surfaces and ambiguous contacts. A cleared recording is no guarantee about the next flight.

在潮门航线飞行时按 I 暂停并复查。程序只在本机逐段检查已飞过的路径。若能重现拱肋接触，程序会按开口由小到大复查。点「试飞新航线」用原种子重新起飞，按 Escape 则继续当前飞行。超过一分钟、证据不全、撞到其他表面或超出支持区域时保留原路线。修订结论只适用于已检查的记录。

Run `node scripts/tidal-repair.mjs ../V2Wpro/tools/tidal-feedback.js NEW_FOLDER --panel` after building from a clean checkout. Stop the earlier preview first. This script serves its own preview on port 53681. A keyboard controller aims 42 m to the right near the second arch. The script compares the local panel with the trusted CLI and actually clicks the new route. Both flights use the same steering policy. Aiming off centre is intentional so the second gate is not a scoring run. Omit `--panel` for earlier builds with CLI feedback only.

The [first local study](../acceptance/frontier/build-e94e6cb/repair/repair.json) uses e94e6cb and the CLI. Both valleys produced a contact on the second arch and a recommendation of 8 m per side. The two fresh flights passed beyond the arch without contact. The compiler used unaltered keyboard-flight downloads in all four cases.

## Distant geometry

The first crossing of a tile edge in the [weather build](../acceptance/frontier/build-09b65a8/) coincided with a long animation frame. With `SKIMMER_TRACE_FRAMES=1`, 10 of 10 archived and 11 of 11 Tidal responses above 33.33 ms overlapped a long frame. In three concurrent rounds the 384-event p95 values were 19.4 and 20.7 ms. A development CPU profile located synchronous generation and normal computation while entering a new cell.

Tidal now predicts the next row, column and corner using up to 1.65 s of current motion. A separate worker prepares the original distant meshes and transfers arrays. The cache holds at most 23 packets and 16 MiB of attribute and index buffers plus one pending job. A missed prediction takes the original path immediately. Neither cache nor worker owns collision coverage. Two whole rows of far geometry are compared to a fresh build in `tests/unit/tidalSurvey.test.ts`. A route change disposes the worker with its horizon.

Run `node scripts/tidal-rim-study.mjs study.json` on a clean build with no preview already running. It serves the build on port 53693. It blocks only the optional distant worker for four flights and permits the worker for four others. [Raw samples](../acceptance/frontier/build-ed67679/rim-paired.json) show median worst frame intervals near each cell boundary of 104.20 ms with synchronous generation versus 24.95 ms with prefetch (12 crossings each). No sample lost coverage. Under concurrent browser load the [paired input study](../acceptance/frontier/build-ed67679/response-ed6-summary.json) measured an archived/Tidal median of 11.8/13.2 ms and p95 of 28.6/24.6 ms. These are headless observations. Load differs between builds.

[In-game and CLI study](../acceptance/frontier/build-ed67679/refly/repair.json) used unmodified local logs from two independent runs per seed. The panel and CLI agreed on 8 m per side. Clicking the generated links launched both new routes and cleared their observed segments. A later development build used V2Wpro 0.13.0-dev.3 with Jielliuq 0.10.0-dev.2. The 0.22.0 source [pins](../vendor/pins.json) `v2w-tidal` to 0.13.0 and `jielliuq-frontier` to 0.10.0. Old downloads retain their recorded identities.

同一构建、同一种子下交错飞行八次，预取开启和不可用各跨界十二次。每次跨界附近最慢一帧的中位数分别为 24.95 和 104.20 毫秒。该数据来自无头浏览器，不能代表设备端到端延迟。两条实际键盘轨迹的游戏内复查与命令行一致，试飞采用了保留种子的新链接。
