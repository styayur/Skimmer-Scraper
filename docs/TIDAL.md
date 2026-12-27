# Tidal flight · 潮门

Run `npm ci`, `npm run build` and `npm run preview -- --port 53646 --strictPort`. Use the local [snowmelt](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-snowmelt&seed=8131) or [estuary](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-estuary&seed=8207) route. These links are specific to this branch. App and installer version numbers still reflect the last release.

Keep the gold tips on either side of the nose. A centre pass is scored within 18 metres of a gate, without impact on the crossing step. Keep flying after the twelfth gate. The moving decks support gliding. Swifts are decorative and fly in three formations.

Press P to pause and compose. Use arrows to orbit, minus or equals for zoom, Enter for a PNG. J and L seek by a tenth of a second. Space plays recent poses at half speed, limited to four seconds and currently covered terrain. Press P or Escape to return. The photographic replay shows the recorded pilot and deck transforms. Wingmates, particles and sky lighting stay at pause time. It does not restore a previous game state.

K downloads the first minute of local flight positions. Feed this to the [V2Wpro flight study](https://github.com/styayur/V2Wpro/blob/f3c0b69d7aea43bf3a6ad02c4594e185143b2f7a/docs/autogenesis.md). A revision may add -o8, -o16 or -o24 to the exact theme. Each variant retains its own world identity. Try the [wider crossing](http://127.0.0.1:53646/?autostart=1&gen=4&theme=v2w013-snowmelt-o16&seed=8131). Old links with v2w091 retain their previous generation and flight packages.

## 玩法

按上方命令启动开发构建，选择融雪或河口。将机头保持在两侧金色尖顶之间。无碰撞地穿过门心附近 18 米以内可得分，十二道门之后继续自由飞行。浮台可滑行，鸟群只参与画面。

按 P 进入摄影，方向键环绕，减号与等号缩放，回车导出 PNG。J 和 L 以 0.1 秒为单位前后移动，空格半速回看已加载区域内最近四秒的姿态，P 或 Escape 返回。回看只重现飞机、浮台和鸟群，僚机、粒子和天空光照保持暂停时状态。

K 导出首分钟航迹，交给 V2Wpro 检查。修订键与种子共同确定世界。链接末尾的开口参数改变中央列拱门，两侧区块保持原几何。旧航线仍可单独打开。

## Experiments

The short lines and rests between arch groups draw on general ideas about proximity, momentum and exploration in [Superflight](https://store.steampowered.com/app/732430/Superflight/), [Fly Dangerous](https://store.steampowered.com/app/1781750/Fly_Dangerous/) and [Exo One](https://store.steampowered.com/app/773370/Exo_One/). Geometry, flight rules and interface are original. The existing flight synthesis responds to speed and surface state.

`node scripts/cull-study.mjs result.json` compares 65,536 sphere masks in headless Chromium. All flags matched. CPU median was 0.7 ms and WebGPU dispatch plus readback was 3.4 ms on this run. These numbers exclude drawing and cannot certify GPU performance. The 54 instanced wings stay on the existing WebGL2 path. [meshoptimizer](https://github.com/zeux/meshoptimizer) motivated separate culling tests. [SuperSplat](https://github.com/playcanvas/supersplat) and [gsplat](https://github.com/nerfstudio-project/gsplat) informed the rendering review. The existing Spark district experiment has separate collision geometry. Its tests cover sorting, failed sky assets and missing collision geometry. No CUDA runtime is required.
