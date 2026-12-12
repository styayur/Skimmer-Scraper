# Phase 1 · Vertical Core 联合验收

本次交付一个可离线飞行的有限城区。三个项目继续使用独立 Git 历史、许可证、版本与审查。构建沿用开发候选身份，正式 Release 保留原版本。

| 项目 | 受测来源 | 审查 |
| --- | --- | --- |
| V2Wpro | `272c0135d6fef314148c9458b402e142e03061e7` | [架构 #12](https://github.com/styayur/V2Wpro/pull/12) · [实现 #13](https://github.com/styayur/V2Wpro/pull/13) |
| Jielliuq | `5f3c9907f49e8ce5cf72939ef79b9955b11d6ff5` | [架构 #5](https://github.com/styayur/Jielliuq/pull/5) · [实现 #6](https://github.com/styayur/Jielliuq/pull/6) |
| Skimmer-Scraper | `9d86d1d3e64ab4e7b7a924698eef638638eebc02` | [架构 #112](https://github.com/styayur/Skimmer-Scraper/pull/112) · [实现 #114](https://github.com/styayur/Skimmer-Scraper/pull/114) · [联合验收 #115](https://github.com/styayur/Skimmer-Scraper/pull/115) |

## 城区与资产

种子 11 的出生点是 `[0,54,215]`，面向世界点 `[0,54,165]`。玩家从有灯带的门廊进入，沿上下两层拱廊、铜色曲桥和盘塔航线飞行。近景使用 31,316 个视觉三角形、四张原创纹理与独立碰撞 GLB。城区的 72 个碰撞节点共 9,772 个三角形，运动资源引用其中五条航路。Spark 2.4.0 通过 Three.js 0.187.0 的同一 WebGL2 上下文绘制 7,030 个远景高斯。飞离实景范围后，远景使用有界视差，使装饰建筑保持在远处。MIT 资产出处、许可和 SHA-256 均在清单与游戏第三方声明中。 [资产清单](https://github.com/styayur/V2Wpro/blob/272c0135d6fef314148c9458b402e142e03061e7/examples/vertical-core/manifest.json) · [游戏声明](https://github.com/styayur/Skimmer-Scraper/blob/9d86d1d3e64ab4e7b7a924698eef638638eebc02/CREDITS.md)

最终 Manifest 的 SHA-256 为 `5358638989276ef3665b444c9abd0c48c44d645fd4a09769e9c81365056c28ae`。独立校验逐字节比对了编译器输出和游戏内六份资源，重新计算碰撞、运动、变换和出生点摘要，并与引擎记录比对。美术更新前后的碰撞、运动、语义、结构文件完全相同。 [游戏内资源](https://github.com/styayur/Skimmer-Scraper/tree/9d86d1d3e64ab4e7b7a924698eef638638eebc02/public/worlds/metropolis)

## 运动与生命周期

资格记录来自游戏受信注册表。世界声明、运动数据或视觉 GLB 中的元数据不能自行开通 Jielliuq。引擎处理经过验证的有限静态几何和 stock 配置。Skimmer 控制固定步长、输入、世界切换、资源持有和最终碰撞判定。在验证失败、数据缺失或运动配置超出资格范围时，宿主拒绝加载或使用既有 Legacy 路径，具体取决于物理数据是否可用。

在真实城区碰撞 GLB 上的 360 步、120 Hz 回放中，引擎在第 59 步进入 GLIDING，第 121 步收到脱离，第 151 步进入 FLIGHT；采样最小机体外净空为 2.95843 米。该见证覆盖 stock 进城航段。其他四条航路已有几何检查，生产端对三个种子检查了设计航线。 [Jielliuq 回放与记录](https://github.com/styayur/Jielliuq/tree/5f3c9907f49e8ce5cf72939ef79b9955b11d6ff5/acceptance/vertical-core-phase1) · [V2Wpro 三种子数据](https://github.com/styayur/V2Wpro/blob/272c0135d6fef314148c9458b402e142e03061e7/acceptance/urbanogenesis/vertical-core.json)

浏览器游戏验证了两种视觉模式的出生点、布局指纹和碰撞身份一致，支持精确存档重进。冻结相机后的 GPU 遮挡查询记录到高斯实例实际贡献了屏幕样本。测试还覆盖可选资源损坏、必需碰撞损坏、延迟响应、取消、租约释放与从活动城区直接进入 Sky Inversion。城区卸载后两个 BVH 均释放，场景根节点子对象计数归零。 [浏览器证据与同机位截图](https://github.com/styayur/Skimmer-Scraper/tree/9d86d1d3e64ab4e7b7a924698eef638638eebc02/acceptance/metropolis/vertical-core)

## 安全与历史记录

原 main 审计扫描 471 个 Cargo 条目，命中了 serde_json 1.0.154 的 RUSTSEC-2026-0649、0650、0659。npm 生产及开发依赖审计报告为零。两套扫描器均运行完成。独立修复把直接依赖和锁文件更新到 1.0.157；原配置、阈值和历史产物均保留。Cargo 的未维护和撤回版本提示继续出现在报告中。独立审查 #111 的默认帧缓冲改动留在该 PR。 [原审计](https://github.com/styayur/Skimmer-Scraper/actions/runs/48811753910) · [修复 #113](https://github.com/styayur/Skimmer-Scraper/pull/113) · [修复审计](https://github.com/styayur/Skimmer-Scraper/actions/runs/48930972977) · [#111 审查](https://github.com/styayur/Skimmer-Scraper/pull/111#pullrequestreview-6310645081)

## 复现与边界

使用 V2Wpro 锁定依赖运行 `node cli.js hybrid-export 11 <新目录>` 和 `node cli.js hybrid-verify <目录> --reproduce`。联合脚本 verify-exchange.py 接受生产包、游戏内包和引擎证据目录。硬件验收工具逐个启动全新浏览器配置，禁用外部网络请求，检查实际 renderer、构建身份、视口和焦点。每个结果目录包含原始帧间隔、按秒采样、入口文件哈希和机器可读摘要。

本次保留已有动态交汇、斜向 S 弯、长期区块生命周期及全浮雕脱离问题。动态曲面和无限区块求解、其他种子的下游运动资格、人工主观体验与实体手柄均未取得本阶段资格。 [Skimmer #70](https://github.com/styayur/Skimmer-Scraper/issues/70) · [Skimmer #76](https://github.com/styayur/Skimmer-Scraper/issues/76) · [Skimmer #96](https://github.com/styayur/Skimmer-Scraper/issues/96) · [V2Wpro #8](https://github.com/styayur/V2Wpro/issues/8)
