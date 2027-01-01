# Tidal flight · 潮门

Run `npm ci`, `npm run build` and `npm run preview -- --port 53646 --strictPort`. Use the local [snowmelt](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-snowmelt&seed=8131) or [estuary](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-estuary&seed=8207) route. Tidal started in 0.21.0. The 0.23.0 source adds local arch repairs. Check the [release list](https://github.com/styayur/Skimmer-Scraper/releases) for public builds.

## Retry a local repair · 局部修订后重飞

1. Fly either route and press **K** within the first minute. Keep this original flight JSON. A shield bounce records the intended endpoint separately from the recovery position.
2. Open a live world in [V2Wpro](https://github.com/styayur/V2Wpro) 0.15. Press **E → Tidal replay**, select one to six original logs with matching seed, valley and opening, and leave track offset at zero. Set extra clearance and choose one of the tests below. Select **Solve & replay**, compare the original and candidate cross sections, then **Apply to Tidal and save locally → Save applied repair**. Undo and Redo affect the editor's local history. The static GLB omits moving decks.
3. In Skimmer press **U** and expand **Continuum · Flight director and world memory**. Use **Import a V2Wpro Tidal repair** with the saved repair JSON. Select **Fly revised arches** and start a new flight. The URL fragment holds the geometry change. Keep the JSON for reuse. This world gets a separate best score.
4. Press **I** to inspect the revised flight and **K** during flight to download it. Load that file alone in Tidal replay to check the actual edited geometry. A v2 flight carries its repair. Further solves start from the original records. To undo in Skimmer, open the same section with **U → Return to original arches**.

**Recorded path.** The default checks every recorded segment and each attempted contact, including trajectories altered by the shield. It permits a local rib shift of up to 4 m and lift of up to 3 m. The first unobserved step can still hit the same arch.

**Projected path.** Select **Project 0.4 s beyond contact** to extend each attempted velocity for 48 steps at 120 Hz. The editor reports these predictions separately. This design moves ribs outwards by at most 6.5 m. Adjacent shifts differ by at most 4 m. The actual pilot can turn away from this tangent. Test the change in flight.

**Several flights.** Fly a little to each side of the same original approach. Include an arch contact. In **U → Continuum → Fit arches to several flights**, choose 2–6 distinct K files together, up to 3 MB each. Choose 0.12, 0.35 or 0.50 m, or **Keep existing surface contacts**, then **Check locally**. This creates a fresh proposal from your selected original recordings. It never reads flight history automatically. Review the largest displacement and sensitivity warning. Save the repair JSON to reuse in Skimmer or try the revised arches. The JSON contains edits only. To recompute in V2Wpro use the same original files, the displayed margin, 0.4 s projection and zero track offset. To check the retry itself, export K again and open that single revised flight in the editor.

1. 在融雪或河口起飞，首分钟内按 **K**，保留原始航迹 JSON。发生护盾碰撞时，文件分别记录预期终点和弹开后的位置。
2. 在 V2Wpro 0.15 打开可编辑世界，按 **E → 潮汐重放**。选择 1 至 6 条种子、主题和开口一致的原始航迹。将允许航迹偏移设为零，设置附加余量并选择下方一种检查方式。点 **求解并重放**，比较原始与候选剖面，再选 **应用到潮汐并本地保存 → 保存已应用修订**。编辑器支持本地撤销和重做。静态 GLB 不含移动甲板。
3. 在 Skimmer 按 **U**，展开 **连续世界 · 飞行导演与世界记忆**，点 **导入 V2Wpro 潮门局部修订**，选择刚保存的修订 JSON。点 **试飞修订航线** 后重新起飞。网址片段记录几何改动，请留存 JSON。修订世界单独保存最高分。
4. 飞行时按 **I** 复查，按 **K** 导出新航迹。将这条含修订信息的 v2 航迹单独载入潮汐重放，按实际的新几何核验。再次求解仍使用原始记录。要撤销 Skimmer 中的修订，按 **U** 打开同一栏，点 **返回原始拱门**。

**实测范围。** 默认逐段检查已飞过的路径、每次碰撞前的运动意图及护盾修正后的轨迹。单根拱肋最多横移 4 米、升降 3 米。离开实测范围的第一步仍可能撞到同一拱肋。

**直线外推。** 勾选 **碰撞后直线外推 0.4 秒**，按各次碰撞前的速度预测 48 步，每秒 120 步。预测结果与实测记录分开统计。此模式只允许拱肋向外平移，最多 6.5 米，相邻位移差不超过 4 米。实际转向可能偏离切线，仍需重飞验证。

**多条原始航迹。** 在同一原始航线分别稍向左右偏飞，至少一次碰到拱肋。在 **U → 连续世界 → 用多条航迹修订拱门** 中同时选择 2 至 6 份不同的 K 文件，每份最大 3 MB。选 0.12、0.35、0.50 米或「保持原有表面接触」，点「本地试算」。仅使用所选原始记录，不会自动读取历史航迹。确认最大位移和敏感性提示，保存修订 JSON 以便在 Skimmer 重用，或直接试飞。修订文件只含几何改动。要在 V2Wpro 中重新求解，请使用同样的原始记录和面板显示的余量，开启直线外推 0.4 秒，允许航迹偏移填零。要核验实飞，请再按 K，把单条修订后航迹交给编辑器。

Keep the gold tips on either side of the nose. A centre pass is scored within 18 metres of a gate, without impact on the crossing step. Keep flying after the twelfth gate. The moving decks support gliding. Swifts are decorative and fly in three formations.

Press P to pause and compose. Use arrows to orbit, minus or equals for zoom, Enter for a PNG. J and L seek by a tenth of a second. Space plays recent poses at half speed, limited to four seconds and currently covered terrain. Press P or Escape to return. The photographic replay shows the recorded pilot, decks, swifts and weather. Wingmates and particles stay at pause time. It does not restore a previous game state.

Press I to inspect the current segment and review possible changes. K downloads the first minute of local flight positions. Feed this to the [V2Wpro flight study](https://github.com/styayur/V2Wpro/blob/v0.13.0/docs/autogenesis.md). A revision may add -o8, -o16 or -o24 to the exact theme. Each variant retains its own world identity. Try the [wider crossing](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-snowmelt-o16&seed=8131). Old links with v2w091 retain their previous generation and flight packages.

## 玩法

按上方命令启动开发构建，选择融雪或河口。将机头保持在两侧金色尖顶之间。无碰撞地穿过门心附近 18 米以内可得分，十二道门之后继续自由飞行。浮台可滑行，鸟群只参与画面。

按 P 进入摄影，方向键环绕，减号与等号缩放，回车导出 PNG。J 和 L 以 0.1 秒为单位前后移动，空格半速回看已加载区域内最近四秒的姿态，P 或 Escape 返回。回看重现飞机、浮台、鸟群、风、云和水面的光影，僚机与粒子保持暂停时的状态。

按 I 检查当前航段并查看可选修订。K 导出首分钟航迹，交给 [V2Wpro](https://github.com/styayur/V2Wpro/blob/v0.13.0/docs/autogenesis.md) 检查。修订键与种子共同确定世界。链接末尾的开口参数改变中央列拱门，两侧区块保持原几何。旧航线仍可单独打开。

## Experiments

The short lines and rests between arch groups draw on general ideas about proximity, momentum and exploration in [Superflight](https://store.steampowered.com/app/732430/Superflight/), [Fly Dangerous](https://store.steampowered.com/app/1781750/Fly_Dangerous/) and [Exo One](https://store.steampowered.com/app/773370/Exo_One/). Geometry, flight rules and interface are original. The existing flight synthesis responds to speed and surface state.

`node scripts/cull-study.mjs result.json` compares 65,536 sphere masks in headless Chromium. All flags matched. CPU median was 0.7 ms and WebGPU dispatch plus readback was 3.4 ms on this run. These numbers exclude drawing and cannot certify GPU performance. The 54 instanced wings stay on the existing WebGL2 path. [meshoptimizer](https://github.com/zeux/meshoptimizer) motivated separate culling tests. [SuperSplat](https://github.com/playcanvas/supersplat) and [gsplat](https://github.com/nerfstudio-project/gsplat) informed the rendering review. The existing Spark district experiment has separate collision geometry. Its tests cover sorting, failed sky assets and missing collision geometry. No CUDA runtime is required.

## Contact replay

For a no-input observation run `node scripts/tidal-cruise.mjs http://127.0.0.1:53661/ cruise` with the same server. The pilot tries to fly straight through a curved path. Shield recovery changes the position and may send the pilot above later gates. The log records both the attempted endpoint on each impact and the corrected trajectory. The first 256 attempts fit in the replay budget. Every impact within the first 60 seconds is marked. A missing or unreproduced attempt disables automatic revision. The compiler verifies the 3.20 m body or 3.26 m shield sweep on the corresponding step.

直接飞行会偏离弯曲航道。护盾弹开后，飞机可能从后续门顶飞过。记录分别保存接触前目标和修正后位置，最多保存 256 个接触目标。首分钟内的全部碰撞仍会标记，证据不全时世界编译器不自动建议修订。

## Input and deck tests

On this branch the Tidal pilot can press and release a flight key between two simulation samples. One pending pulse per key is retained until the next accepted simulation step. A streaming delay may reject a proposed step without consuming the pulse. Opposite directions cancel. Focus loss, pause and input disable clear the pending set. The older routes still use held keys alone.

With a clean build served at port 53661, run `node scripts/tidal-response.mjs http://127.0.0.1:53661/ result.json --paired`. The measurement spans a browser event timestamp and the first animation frame showing a matching boost control. It includes polling delay. Paired headless keyboard runs on build 890f0d8 showed 21.8 ms p95 on the archived route and 28.3 ms on the new route. The follow-up on bb6e29f measured 20.6 ms and 25.4 ms respectively. Each route received 128 events per build. Both trials were run concurrently with browser tests. The new route still showed a higher p95. The measurements do not establish a hardware or end-to-end latency improvement.

`node scripts/deck-cost.mjs costs.json` times only a pose and its collider update. The optimized path is restricted to pure translations. Each distance, contact and glide query still operates on geometry. A change from a non-translating pose uses full transform handling. See tests/unit/deckMotion.test.ts and acceptance/frontier/deck-cost.json.

## Two valleys

Snowmelt has cool, high haze. Estuary catches the last warm light. Wind advects a cloud field and water highlights, changes the light through cloud cover and shifts the swifts around the decks. These effects use elapsed simulation seconds or the chosen replay tick. Wind exerts no force on the pilot. The producer clips a second mesh at the shoreline. Only the original solid triangles reach the collision index. A malformed liquid packet is rejected.

## Repeating the flight study

Start the clean preview on port 53661. The cruise script takes a base URL, a **new** output folder and optionally `--follow` or `--boost`. Use the folders `cruise2`, `follow` and `boost` respectively. The two controlled runs use the public crossing path and browser key events, without modifying the simulation. The compiler CLI accepts the path of the locked Jielliuq Three adapter and a downloaded flight file. Save its output as `<valley>-audit.json` beside the flight. Use trusted checkouts for the executable arguments.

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

Run `node scripts/tidal-repair.mjs ../V2Wpro/tools/tidal-feedback.js NEW_FOLDER --panel` after building from a clean checkout. A keyboard controller aims 42 m to the right near the second arch. The script compares the local panel with the trusted CLI and actually clicks the new route. Both flights use the same steering policy. Aiming off centre is intentional so the second gate is not a scoring run. Omit `--panel` for earlier builds with CLI feedback only.

The [first local study](../acceptance/frontier/build-e94e6cb/repair/repair.json) uses e94e6cb and the CLI. Both valleys produced a contact on the second arch and a recommendation of 8 m per side. The two fresh flights passed beyond the arch without contact. The compiler used unaltered keyboard-flight downloads in all four cases.

## Distant geometry

The first crossing of a tile edge in the [weather build](../acceptance/frontier/build-09b65a8/) coincided with a long animation frame. With `SKIMMER_TRACE_FRAMES=1`, 10 of 10 archived and 11 of 11 Tidal responses above 33.33 ms overlapped a long frame. In three concurrent rounds the 384-event p95 values were 19.4 and 20.7 ms. A development CPU profile located synchronous generation and normal computation while entering a new cell.

Tidal now predicts the next row, column and corner using up to 1.65 s of current motion. A separate worker prepares the original distant meshes and transfers arrays. The cache holds at most 23 packets and 16 MiB of attribute and index buffers plus one pending job. A missed prediction takes the original path immediately. Neither cache nor worker owns collision coverage. Two whole rows of far geometry are compared to a fresh build in `tests/unit/tidalSurvey.test.ts`. A route change disposes the worker with its horizon.

Run `node scripts/tidal-rim-study.mjs study.json` on a clean build. It blocks only the optional distant worker for four flights and permits the worker for four others. [Raw samples](../acceptance/frontier/build-ed67679/rim-paired.json) show median worst frame intervals near each cell boundary of 104.20 ms with synchronous generation versus 24.95 ms with prefetch (12 crossings each). No sample lost coverage. Under concurrent browser load the [paired input study](../acceptance/frontier/build-ed67679/response-ed6-summary.json) measured an archived/Tidal median of 11.8/13.2 ms and p95 of 28.6/24.6 ms. These are headless observations. Load differs between builds.

[In-game and CLI study](../acceptance/frontier/build-ed67679/refly/repair.json) used unmodified local logs from two independent runs per seed. The panel and CLI agreed on 8 m per side. Clicking the generated links launched both new routes and cleared their observed segments. Subsequent development pins use V2Wpro 0.13.0-dev.3 with Jielliuq 0.10.0-dev.2. Old downloads retain their recorded identities.

同一构建、同一种子下交错飞行八次，预取开启和不可用各跨界十二次。每次跨界附近最慢一帧的中位数分别为 24.95 和 104.20 毫秒。该数据来自无头浏览器，不能代表设备端到端延迟。两条实际键盘轨迹的游戏内复查与命令行一致，试飞采用了保留种子的新链接。

## Local reflight experiment · 局部修订复飞试验

Build clean Skimmer 0.23 and V2Wpro 0.15 checkouts and install Playwright Chromium. The first argument to the browser script is a trusted local V2Wpro checkout. The optional third argument overrides its `dist` directory. Run from Skimmer and use fresh output paths.

```sh
node scripts/tidal-reflight.mjs ../V2Wpro linked
node scripts/tidal-sensitivity.mjs linked nearby.json
node scripts/tidal-sensitivity.mjs linked paired.json ../verification/tidal
```

For a shorter check, use the stored downloads instead of opening a browser. The first command checks the original proposals, browser exports and their hashes. The second reruns the 54 simulation cases.

```sh
npx vitest run tests/unit/tidalWitness.test.ts
node scripts/tidal-sensitivity.mjs acceptance/continuum/tidal nearby-from-files.json
```

The browser script reproduces the **42 m** excursion from the earlier study, with the same default speed, steering rule, shield and motion package. It sends keyboard events every four simulation steps when the command changes. It checks the pre-contact positions, keys and sampled speeds for equality, then checks the first revised position against the attempted endpoint. It loads actual K downloads into the editor, saves the applied repair and compares every static GLB tile's positions with the installed generator. It opens a fresh world through the repair link, flies again, reviews the v2 download in both applications and verifies that returning restores the original world fingerprint.

Set `C2_RECORDED=1` for the 0.12 m design without a forecast. Set `C2_SWIFT=1` to reduce display resolution and space out rendering while advancing the fixed clock in software WebGL. The browser evidence here uses this setting. It measures flight outcomes only. In particular, these timings cannot establish device or input latency.

For a published-site check, use clean release checkouts of both projects under Node 24. Extract the Skimmer 0.23.0 static ZIP into `dist/` at its recorded commit. Build V2Wpro 0.15.0 at the matching V2Wpro release commit. For a cross-repository Actions job, set `GITHUB_SHA` to the V2Wpro commit during its build. Set `C2_PRODUCTION=1` on the browser command. It uses [the published client](https://styayur.github.io/Skimmer-Scraper/) and [editor](https://styayur.github.io/V2Wpro/), compares their source records and checks the loaded HTML and entry modules at each visit. The optional third argument can point at an extracted V2Wpro offline release. The local evidence below predates this production check.

**Counterexample.** In the [archived Snowmelt study](https://github.com/styayur/V2Wpro/blob/27bc2b05be037c080b7af819d9d7372ed6c5e00e/docs/tidal-repair.md), a 3 cm perturbation breached the 2 cm clearance and passed at 12 cm. The intended endpoint started 2.748 m from the surface. With the four-step keyboard interval the new endpoint started 2.770 m away. Both flights hit rib 0 on the right bank at tick 589.

In [Snowmelt on c845592](../acceptance/continuum/tidal/counterexample.json) the 12 cm design moved that loft 2.010 m right and 0.145 m down. On reflight the pilot reached the original intended endpoint, then [hit the same rib at tick 590](../acceptance/continuum/tidal/snowmelt-short.jpg). The [download](../acceptance/continuum/tidal/snowmelt-short-flight.json) preserves the second attempt. In the independent simulator, raising the margin to 0.35 m without extrapolation still led to an impact one tick later in both valleys.

**Reflight.** In the [Chromium runs on 22e323e](../acceptance/continuum/tidal/reflight.json), V2Wpro used 0.35 m of extra clearance with a 48-step forecast. It measured 593 and 597 observed or attempted segments respectively. The original opening stayed at 0 m. Both changes were confined to ribs 0 and 1 on the right bank of tile (0, −1). Each test crossed the second arch and stopped after Z = −232 m. Neither tested a complete twelve-gate course.

**Returning to the original world.** On ed47bc2 a [return to spawn timed out](../acceptance/continuum/tidal/spawn-timeout.jpg) after the Estuary reflight. The title view was still rendering while the player waited for the original collision tiles. The client now holds the last frame under the loading screen. The same four returns on 22e323e completed with full collision coverage. The 30 s limit stayed in place. Each rollback restored the original world fingerprint. A [separate library test](../tests/e2e/tidal-patch.spec.ts) saved a GLB, opened a repair and returned to the original arches. The library retained the GLB without automatically opening it.

For each intercepted rib, the editor moves the probe in the opposite direction and bisects to millimetre resolution. Given the resulting outward demands `d[i]` in metres, a neighbour at index `j` needs at least `max(0, max_i(d[i] − 4 |i − j|))`. The largest demand wins, so two recordings of one impact cannot double the displacement. This is the smallest envelope satisfying those demands and the adjacent-shift limit. The first search can miss smaller feasible displacements on non-monotone shapes. Every candidate is rebuilt and checked against the complete observed path, predicted branches and moving decks.

| Valley / 航线 | Seed / 种子 | Original impact / 首次碰撞 | Shift of ribs 0 and 1 / 双肋外移 | Reflight without contact / 无碰撞复飞 |
| --- | --- | --- | --- | --- |
| Snowmelt / 融雪 | 8131 | 589 | [5.570 m, 1.570 m](../acceptance/continuum/tidal/snowmelt-original-repair.json) | [756 ticks](../acceptance/continuum/tidal/snowmelt-revised.jpg) |
| Estuary / 河口 | 8207 | 593 | [5.375 m, 1.375 m](../acceptance/continuum/tidal/estuary-original-repair.json) | [760 ticks](../acceptance/continuum/tidal/estuary-revised.jpg) |

**Sensitivity.** The [headless simulation](../acceptance/continuum/tidal/sensitivity.json) uses Skimmer's world streamer and shield, alongside a separate continuous sweep of a 3.26 m sphere against static and moving obstacles. Renderer and companions are absent. The eight cases per valley use a 42 m target with controls updated every 2, 4 or 6 ticks, plus 41.50, 41.75, 42.25, 42.50 and 42.75 m every 4 ticks. Each design is computed once from the original 42 m download. The table counts approaches reaching Z ≤ −232 m without shield contact.

| Projected margin / 外推余量 | Snowmelt / 融雪 | Estuary / 河口 | First tested target above 42 m that hit / 首个碰撞偏移 |
| --- | --- | --- | --- |
| 0.12 m | 5/8 | 5/8 | 42.25 m |
| 0.35 m | 6/8 | 6/8 | 42.50 m |
| 0.50 m | 7/8 | 7/8 | 42.75 m |

The independent simulator matched both original trajectories through first impact to within 10⁻¹² m. For the reference controls the nearest attempted endpoint at 0.35 m projected margin lay 3.617 m from the surface in Snowmelt and 3.684 m away in Estuary. A minimum over sampled endpoints can miss a closer point between them. The separate sweep tests each full chord. The simulator ends at the first crossing of Z = −232 m, while the browser finishes the four-step keyboard interval.

The optional archive directory comes from `verification/tidal` in the [0.13.0 evidence ZIP](https://github.com/styayur/V2Wpro/releases/tag/v0.13.0). [Combining the two recordings per seed](../acceptance/continuum/tidal/paired.json) checked 1,184 and 1,192 observed or attempted segments, respectively, plus 96 projected steps per seed. At 0.35 m this increased the outward shifts of both ribs by 58 mm in Snowmelt and 22 mm in Estuary. Neither valley gained another successful approach. The 42.50 m failures remained.

The two changed lofts preserved their closed edges and the set of other surface groups they touch within the tested full-detail tile. Neighbouring lofts already intersect in the original generator. Four edge pairs per loft have the same winding direction in both versions. This test covers geometric continuity and local contacts. It does not certify mesh orientation, physical load capacity or safe flight beyond the checked segments.

在干净的 Skimmer 0.23 和 V2Wpro 0.15 构建上运行第一组命令。先从可信本地仓库启动编辑器，再测试附近航线，最后额外读入 0.13.0 发行证据包的原始航迹。第二组命令可直接用已保存的下载文件核对哈希、复查碰撞并重跑 54 个模拟案例。浏览器控制器保持 42 米侧偏目标、原始速度规则、转向逻辑和护盾，每四个模拟步更新一次按键。导入编辑器实际保存的修订后重新起飞，核对原碰撞前的位置、按键和速度采样。两个应用分别复查 v2 航迹，再返回原世界核对几何标识。浏览器使用 `C2_SWIFT=1` 降低软件渲染负担，这组数据只衡量飞行结果。

线上复验需使用 Node 24，并检出两个项目各自的正式发行提交，保持已跟踪文件干净。把 Skimmer 0.23.0 静态发行包解压到其项目的 `dist/` 目录，在 V2Wpro 0.15.0 发行提交上构建编辑器。跨仓 Actions 中构建编辑器时，应将 `GITHUB_SHA` 设为 V2Wpro 的提交。给浏览器命令设置 `C2_PRODUCTION=1` 后，脚本只访问两个正式站点，核对来源，并逐次比对实际载入的网页与入口模块。可用第三参数指定 V2Wpro 离线包解压目录。本节记录来自本地构建。

设置 `C2_RECORDED=1` 可复现实测段方案。融雪历史试验的预期终点距拱肋 2.748 米。3 厘米扰动可击穿 2 厘米余量，增加到 12 厘米后通过同一扰动。按四步间隔控制的新航迹在同一步碰撞，预期终点距表面 2.770 米。应用 12 厘米方案后，拱肋向外移 2.010 米、下移 0.145 米，飞机飞到原始意图终点，却在第 590 步再次撞到同一肋。独立模拟中，单增余量至 0.35 米，两条航线仍在原碰撞后一步失败。

浏览器重飞采用 0.35 米附加余量。融雪和河口分别检查 593 与 597 个实测或尝试弦段，另各自外推 48 步。原始开口仍为 0，仅移动区块 (0, −1) 右岸的第 0 和第 1 根肋。两次均飞过第二座拱门后在 Z ≤ −232 米时结束，未验证完整十二道门。

在 ed47bc2 上，河口复飞结束后，重新加载起点的碰撞区块时超时。调整后，等待加载时暂停绘制被遮挡的场景。22e323e 上四次返回均恢复完整的碰撞覆盖，30 秒上限保持原样。撤销后世界标识与原航线一致。另一次存档测试验证了撤销后 GLB 仍留在资料库里，且游戏不会自动重新打开该文件。

求解时反向平移探针，用二分法确定每根受撞肋所需的外移量，精度为毫米。相邻肋位移差限制为 4 米，沿同一岸每隔一根肋便将外移需求减去 4 米，下限为零。多条航迹取最大需求，避免重复叠加碰撞。非单调轮廓可能存在更小的解。最终重新生成几何，对全部实测路径、外推分支和移动甲板进行检查。

上表每个方案仅用一次 42 米偏航记录求解，随后改变目标偏移或按键更新间隔。独立模拟保留游戏的区块加载和护盾，另用半径 3.26 米的球连续扫掠静态和移动障碍。两条原始轨迹复算至首次碰撞，位置误差均小于 10⁻¹² 米。0.35 米外推方案在原控制条件下，融雪与河口的最近尝试端点距表面分别为 3.617 和 3.684 米。端点采样可能遗漏弦段内部的近点，因此另做连续扫掠。模拟在首次越过 Z = −232 米时停止，浏览器则完成当前的四步按键间隔。

额外加入历史记录后，0.35 米余量下融雪和河口每根受影响拱肋分别多移动 58 毫米和 22 毫米，42.50 米偏移仍会碰撞。测试区块内的接触对象集合和闭合边保持一致。原几何中相邻拱肋已经相交，每根肋也有四对同向边。结果不能证明承载能力、网格朝向一致或未飞路段安全。

## How much clearance to add · 多航迹与接触约束

The earlier 42.50 and 42.75 m impacts motivate a second experiment. For each valley take the distance `d` travelled in the last attempted step of the 42 m browser flight, about 0.55 m. Fly the original world twice more in the simulator, with targets `42 − d` and `42 + d` and the same four-tick steering interval. Only the target changes. The game records the resulting trajectories. These two simulated flights join the browser download in the three-input rows. This scale is a reproducible perturbation, with no estimate of human steering error. Skimmer's multi-file panel uses only the files selected by the player.

Each three-input solve checks 1,773 observed or attempted segments in Snowmelt and 1,785 in Estuary, plus 144 forecast steps per valley. The [normal-speed checks](../acceptance/continuum/tidal/calibration/report.json) add six cases to the earlier eight. They use `42 ± 2d` every four ticks and 42.50 and 42.75 m every two or six ticks. The [boost checks](../acceptance/continuum/tidal/calibration/controls.json) hold boost from tick 68 for targets 42, 42.50 and 42.75 m at four-tick intervals. Peak speeds rise from about 66.42 to 101.45–101.84 m/s. Both unedited worlds fail all three boost checks. A pass requires Z ≤ −232 m with neither a shield impact nor a separate 3.26 m sphere sweep hit. The reference approach is included, so counts describe related cases and cannot estimate a success probability.

| Files, margin / 文件数、余量 | Snowmelt normal, boost / 融雪常速、加速 | Estuary normal, boost / 河口常速、加速 | Sum of squared shifts, m² / 位移平方和，融雪、河口 |
| --- | --- | --- | --- |
| 1, 0.35 m | 8/14, 1/3 | 7/14, 1/3 | 33.49, 30.78 |
| 1, 0.50 m | 9/14, 2/3 | 10/14, 2/3 | 35.68, 32.85 |
| 3, 0.12 m | 11/14, 2/3 | 12/14, 2/3 | 37.58, 35.44 |
| 3, 0.35 m | 13/14, 3/3 | 13/14, 3/3 | 41.23, 38.95 |
| 3, 0.50 m | 13/14, 3/3 | 14/14, 3/3 | 43.74, 41.36 |
| 3, keep contacts / 保持接触 | 11/14, 3/3 | 14/14, 3/3 | 38.83, 41.36 |

**Trade-off.** At 0.35 m the three-flight fit moves each rib a further 0.506 m in Snowmelt and 0.559 m in Estuary. Both earlier misses now clear. Both valleys still have an impact near 43.10 m. The Snowmelt plan loses one contact between rib 0 and vegetation at both 0.35 and 0.50 m. Even at 0.50 m the 43.10 m flight hits at tick 615. The 0.12 m option keeps the original contact groups in both valleys but fails the 42.75 m boost trial in each.

**Keep existing surface contacts** tests margins from 0.50 down to 0.15 m in 0.05 m steps, then 0.12 m. It accepts the first feasible fit with the same set of intersecting static surface groups in the changed full-detail cells. The choice uses no evaluation outcomes. All multi-file fits reject a new intersection group or loss of structural contact. A fixed margin can lose contact with vegetation and displays a warning when this happens. Group membership does not describe joint strength or even the area of contact.

This rule chose 0.20 m in Snowmelt and 0.50 m in Estuary. At 42.75 m the Snowmelt flight hit at tick 615 with two- or four-tick updates at normal speed. Boost changed the path and cleared that approach. Both selected plans still triggered the compiler's extra 5 cm challenge warning. A faster run can follow a different line. The study provides no safe speed or clearance bound.

上次在 42.50 和 42.75 米偏移处撞击后，取 42 米浏览器记录中首次碰撞前最后一步的预期行程 `d`，约 0.55 米。在原始世界中保持四步按键间隔，分别以 `42 − d` 和 `42 + d` 为目标再模拟飞行，由游戏记录器保存实际产生的轨迹。三条输入包括一条浏览器下载和这两条模拟记录。该扰动尺度便于复算，不能估计真人操控误差。游戏面板只使用玩家主动选择的原始记录。

三条输入在融雪、河口各检查 1,773 和 1,785 个实测或尝试弦段，另各外推 144 步。常速组在之前八项基础上补测六项，包括四步更新的 `42 ± 2d`，以及两步或六步更新的 42.50 和 42.75 米。加速组从第 68 步开始按住加速键，每四步更新，目标为 42、42.50 和 42.75 米。峰值速度从约 66.42 增至 101.45 至 101.84 米每秒。原始世界的两组加速试验各自三次全撞。必须抵达 Z ≤ −232 米，护盾和独立的 3.26 米连续球扫掠均无碰撞，才记为通过。样本包含原始参考路线，彼此相关，不能据此估算成功概率。

0.35 米余量下，相比单条输入，三条输入让融雪和河口两根肋各多移 0.506 米和 0.559 米。之前两个偏移均能通过，两地在 43.10 米附近仍会碰撞。融雪的 0.35 和 0.50 米方案都让第 0 根肋脱离原本相交的植被。即使加到 0.50 米，43.10 米航迹仍在第 615 步撞击。0.12 米方案在两地均保持了原有接触对象，42.75 米加速试飞均失败。

「保持原有表面接触」从 0.50 米开始，每次减 0.05 米试到 0.15 米，最后试 0.12 米。它选出第一个能通过求解且保留原有静态接触对象集合的方案，不读取试飞结果。只检查被改动的高精度区块。多文件方案一律拒绝新增接触对象或失去结构接触。固定余量允许脱离植被，面板会明确提示。接触对象集合无法说明承载力或接触面积。

该规则在融雪选出 0.20 米，在河口选出 0.50 米。融雪常速下，两步和四步更新的 42.75 米航迹均在第 615 步碰撞，加速后走线改变并通过。两个方案都触发了编译器额外 5 厘米的敏感性警告。这项试验无法给出安全速度或余量保证。

### Reproduce · 复算

Use fresh folders for the first two commands. The last command reads both archived reports and recompiles the [eleven distinct plans](../acceptance/continuum/tidal/calibration/rebuilt.json) with the producer's own adapter. Install dependencies with `npm ci` in a trusted clean V2Wpro 0.15.0 checkout at `27bc2b0`. Each plan key lists the valley, input count, forecast ticks and margin in metres.

前两条命令各用一个新目录，依次产生上表的常速和加速对照报告。最后一条读取已存的两份报告，使用独立的 V2Wpro 0.15.0 仓库和它自己的适配器重算 11 个不同方案。请先在可信、干净的发行提交 `27bc2b0` 上执行 `npm ci`。各方案键依次记录航线、输入数量、外推步数和余量米数。

```sh
node scripts/tidal-sensitivity.mjs acceptance/continuum/tidal fit --calibrate
node scripts/tidal-sensitivity.mjs acceptance/continuum/tidal check --controls
node scripts/tidal-rebuild.mjs ../V2Wpro acceptance/continuum/tidal
```
