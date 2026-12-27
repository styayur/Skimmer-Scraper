# Tidal flight · 潮门

Run `npm ci`, `npm run build` and `npm run preview -- --port 53646 --strictPort`. Use the local [snowmelt](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-snowmelt&seed=8131) or [estuary](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-estuary&seed=8207) route. These links are specific to this branch. App and installer version numbers still reflect the last release.

Keep the gold tips on either side of the nose. A centre pass is scored within 18 metres of a gate, without impact on the crossing step. Keep flying after the twelfth gate. The moving decks support gliding. Swifts are decorative and fly in three formations.

Press P to pause and compose. Use arrows to orbit, minus or equals for zoom, Enter for a PNG. J and L seek by a tenth of a second. Space plays recent poses at half speed, limited to four seconds and currently covered terrain. Press P or Escape to return. The photographic replay shows the recorded pilot and deck transforms. Wingmates, particles and sky lighting stay at pause time. It does not restore a previous game state.

K downloads the first minute of local flight positions. Feed this to the [V2Wpro flight study](https://github.com/styayur/V2Wpro/blob/codex/frontier-autogenesis/docs/autogenesis.md). A revision may add -o8, -o16 or -o24 to the exact theme. Each variant retains its own world identity. Try the [wider crossing](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-snowmelt-o16&seed=8131). Old links with v2w091 retain their previous generation and flight packages.

## 玩法

按上方命令启动开发构建，选择融雪或河口。将机头保持在两侧金色尖顶之间。无碰撞地穿过门心附近 18 米以内可得分，十二道门之后继续自由飞行。浮台可滑行，鸟群只参与画面。

按 P 进入摄影，方向键环绕，减号与等号缩放，回车导出 PNG。J 和 L 以 0.1 秒为单位前后移动，空格半速回看已加载区域内最近四秒的姿态，P 或 Escape 返回。回看只重现飞机、浮台和鸟群，僚机、粒子和天空光照保持暂停时状态。

K 导出首分钟航迹，交给 V2Wpro 检查。修订键与种子共同确定世界。链接末尾的开口参数改变中央列拱门，两侧区块保持原几何。旧航线仍可单独打开。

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
