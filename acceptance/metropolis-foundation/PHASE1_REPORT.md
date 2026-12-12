# Phase 1 · Vertical Core 联合验收

本次交付一个可离线飞行的有限城区。三个项目继续使用独立 Git 历史、许可证、版本与审查。构建沿用开发候选身份，正式 Release 保留原版本。

| 项目 | 受测来源 | 审查 |
| --- | --- | --- |
| V2Wpro | `272c0135d6fef314148c9458b402e142e03061e7` | [架构 #12](https://github.com/styayur/V2Wpro/pull/12) · [实现 #13](https://github.com/styayur/V2Wpro/pull/13) |
| Jielliuq | `5f3c9907f49e8ce5cf72939ef79b9955b11d6ff5` | [架构 #5](https://github.com/styayur/Jielliuq/pull/5) · [实现 #6](https://github.com/styayur/Jielliuq/pull/6) |
| Skimmer-Scraper | 当前受测提交 `eee5c1aad687e174492a7d265807f48c5ee2ee2b`。此前依次测试过 `9d86d1d`、`f32e53a` 和 `b4a8406`。 | [架构 #112](https://github.com/styayur/Skimmer-Scraper/pull/112) · [实现 #114](https://github.com/styayur/Skimmer-Scraper/pull/114) · [联合验收 #115](https://github.com/styayur/Skimmer-Scraper/pull/115) |

## 当前可运行构建

当前 Web 包 `Metropolis-Phase1-Web-eee5c1a.zip` 共 7,061,851 字节，SHA-256 为 `a4cba1200724405a2434d2101d0ade02c0860e8d7b687593cb6b83325d4ebc62`。117 个文件与实际运行目录逐字节一致，Manifest 和六个资源与生产端和宿主的 Git 原件相同。游戏中打开世界库，选择 **Kinetic Metropolis · Vertical Core** 并进入自由飞行。Web 包也可解压后在该目录运行 `python -m http.server 8765 --bind 127.0.0.1`，通过下方入口直接进入。 [Hybrid 入口](http://127.0.0.1:8765/?district=vertical-core&visual=hybrid) · [Mesh-only 入口](http://127.0.0.1:8765/?district=vertical-core&visual=mesh)

审查分支随附本次实测的原始 Web ZIP，可跨设备下载后按上述 SHA-256 核对。 [获取离线 Web 包](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/packages/Metropolis-Phase1-Web-eee5c1a.zip)

Windows x64 开发安装器名为 `Skimmer-Scraper_0.13.0_x64-setup.exe`，9,761,314 字节。其 SHA-256 为 `7685ddd43ea08fd571091bfa37a19ac4d23588c4982cd367025e6f6357c937b1`。版本沿用开发基线，安装器与客户端均未签名。托管 Windows 运行器完成实际安装，在 WebView2 软件渲染环境中，Mesh-only 高斯绘制为零，Hybrid 提交了 7,030 个实例并通过遮挡查询。客户端 SHA-256 为 `33fe8e0dbe408a2473e5b2d3258beeaeba52aceb9130cf546c9f98a5e1882f04`。本机从同一份安装包提取并复核客户端后，在独立用户资料目录运行。 [安装、飞行和产物](https://github.com/styayur/Skimmer-Scraper/actions/runs/48945892465) · [WebView2 截图与哈希](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/records/windows-eee5c1a)

[Skimmer 全量 CI](https://github.com/styayur/Skimmer-Scraper/actions/runs/48945894568) 在当前提交通过三个 Chromium 分片和汇总。当前提交的 [Linux 原生测试与锁文件审计](https://github.com/styayur/Skimmer-Scraper/actions/runs/48945894453) 和 [Actions CodeQL](https://github.com/styayur/Skimmer-Scraper/actions/runs/48945894595) 均已通过。独立验收脚本 `python verify-records.py` 从记录重算指标，`python verify-bundle.py` 对照解压包和三个源码目录。 [复现步骤](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation)

## 当前设备测量与开放条件

本次使用物理 Radeon 780M、1920 × 1080、DPR 1、High、原装飞机、三台伴机和默认音乐。静态资源来自新解压包或安装包内的 WebView2 文件。下表使用既有测量方案，在两个实际航段间交替，排除人工重定位间隔。每次分别报告帧率及 p50、p95、p99 帧耗时。四组短测都核对了页面可见性和页面内焦点，没有独立采集 Windows 前台进程。稳定性仍未通过，继续限制为一个城区。

| 平台和模式 | 时长（秒） | 平均 FPS | p50 / p95 / p99（毫秒） |
| --- | ---: | ---: | ---: |
| Chrome Mesh-only | 60 | 117.28 | 8.40 / 8.50 / 16.70 |
| Chrome Hybrid | 60 | 101.39 | 8.40 / 16.70 / 16.90 |
| Windows WebView2 Mesh-only | 60 | 115.10 | 8.70 / 9.20 / 9.70 |
| Windows WebView2 Hybrid | 60 | 109.36 | 8.40 / 12.70 / 16.70 |

Windows 实机采用 WebView2 158.0.4370.61。在计入重定位的完整回调序列中，Mesh-only 和 Hybrid 分别为 115.11 和 109.37 FPS，最长间隔为 17.3 和 30.5 毫秒。两次都没有外部请求或未处理页面异常。 [Windows Mesh-only](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/final-focus-native-mesh) · [Windows Hybrid](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/final-focus-native-hybrid)

首次启用空白页对照的 Mesh-only 测量完成了飞行，但后续独立 CPU 采集步骤错误地等待远景变为可见。该次记录标为失败。修正采集脚本后重新运行，结果列入上表。浏览器版本号来自本机安装程序和 Playwright 查询，浏览器 User-Agent 只保留主版本。

直接启动 Chrome 后的第一次 300 秒 Hybrid 测量在约 160 秒发生长时间卡顿。仍被纳入统计的 17,124 个间隔中有 46 个至少半秒，最长为 1,002.9 毫秒。排除重定位后只剩下 204.741 秒，计算得到 83.64 FPS 和 16.70 毫秒 p95，不能用这组平均数证明持续流畅。前后空白对照为 116.03 和 119.15 FPS。文档可见性和浏览器焦点检查均未报警。原始结果和失败试验均保留在 [设备记录](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware)。

间隔增大的时段里，93 个 GPU 采样值中最大为 15.11 毫秒。GPU 读数没有覆盖整个帧回调间隔，因此无法单凭这些数据推断卡顿原因。后续脚本在原分布之外记录了每次回调时刻、每次重定位的开始与完成时刻，并独立检查 Windows 前台进程。

第二次直接启动 Chrome，300 秒的 Hybrid 主测量为 112.36 FPS，p50/p95/p99 为 8.40/16.60/16.80 毫秒，采样 297.541 秒。包含 137 次重定位的完整序列记录了 33,706 个间隔，共 299.999 秒，平均 112.35 FPS，最长间隔 25.3 毫秒。前后空白页分别为 116.16 和 119.53 FPS。Windows 每秒一次的 343 个样本均显示测试窗口可见、未最小化，没有一次观察到该 Chrome 持有系统前台。网页内的可见性及焦点在计时期间始终通过。此次实验复现了较高的帧率，无法证明系统前台下的稳定性，也不能解释上次卡顿。 [完整间隔](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/final-focus-direct-full) · [Windows 窗口状态](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/records/focus-foreground.json)

第三次直接启动 Chrome，观察器仅对这次隔离测试窗口请求一次系统前台。Windows 返回失败。343 次采样均能识别系统前台，测试窗口可见、未最小化，未获得前台。主测量 297.318 秒为 103.89 FPS，p50/p95/p99 为 8.40/16.70/16.80 毫秒。包括重定位的 31,162 个间隔共 300.007 秒，为 103.87 FPS，最长 33.5 毫秒。前后空白对照为 116.64 和 119.39 FPS。三轮使用相同游戏包和同一套画质参数。已知一次明显卡顿，另有历史低于 55 FPS 的记录，缺少独立确认的系统前台长测。继续保留原性能门槛。 [第三轮完整数据](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/final-focus-direct-activation) · [系统前台采样](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/records/focus-activation.json)

50 轮远景开关后，关闭时几何/纹理数量始终为 32/25。第 2、24、50 次的浏览器进程工作集分别为 2,164、2,211、1,999 MiB，空闲 60 秒后为 1,464 MiB。卸载时两个 BVH 和场景根子对象均归零。另做六次堆取证，启用时检查到一个目标计算材质，六次关闭时均为零。 [实机 Hybrid 飞行](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/final-focus-web-hybrid/district-overview.png) · [材质样本](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/final-focus-material-probe/material-counts.json)

## 快速按键和读档复测

旧包 `b4a8406` 在世界设置关闭后立即按空格，有时会再次打开暂停菜单。记录到浏览器把真实键盘点击发给了已经隐藏的关闭按钮。新提交只改动面板关闭时的焦点交接、对应的浏览器断言和阶段记录。关闭时立即释放面板内的焦点，界面仍保留可见按钮的正常键盘操作。连续 12 轮快速关闭后均保持运行，隐藏按钮没有收到点击。 [修正和回归测试](https://github.com/styayur/Skimmer-Scraper/commit/eee5c1aad687e174492a7d265807f48c5ee2ee2b)

从新解压包通过回环服务器进入完整游戏。分别选择 0、1、2、3 台伴机，以 Mesh-only 和 Hybrid 各起飞一次，使用键盘进入 GLIDING，打开世界设置，保存布局并反向切换远景。关闭面板后立即按空格，8 组均进入 DETACHING，随后恢复 FLIGHT。全过程没有调用调试位姿和时间推进。8 组都没有触发护盾撞击、外部请求或页面异常，重新从默认入口加载后，布局指纹是 227248598，出生点、9,772 个碰撞三角形、进场面、采样位置与引擎均一致。存档复现的是布局，未把画面开关写入物理身份。 [按键、模式切换和存档证据](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/records/zip-entry) · [新包跨仓库校验](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/records/exchange-eee5c1a.json)

## 历史对照 · 材质修订 b4a8406

此节的 Sakura、Dragonspine 与 WorldForge 同窗口相对性能数据对应 `b4a8406`。此次 `eee5c1a` 修订后的全仓浏览器功能检查已通过，旧世界相对性能沿用上次测量，不能据此为新提交作出相同帧率保证。

此节的 Web 包为 `Metropolis-Phase1-Web-b4a8406.zip`，SHA-256 为 `019006ea742a5832e05613a1978f5740594893b6f6e65f3b0f7fbae9ed664f6b`。该版 Windows x64 安装器为 `Skimmer-Scraper_0.13.0_x64-setup.exe`，9,763,175 字节，SHA-256 为 `68f5a62e79a5fd2f4886adb99e2eb2c65845e53c754926e167a6e04b5a06ed60`。CI 实际安装、运行过的客户端 SHA-256 为 `f9abbe7f681bd7d1f888b86801c19bbd5aeb749aabd1a6f3e869afdea3c156af`，完整 Actions 包 SHA-256 为 `2e8ec2e53bc76395d45897d2984647f5890f6e028b8f8c406f5f4b09ca6e2e6c`。安装器与客户端均未签名，版本号沿用开发基线。安装后在世界库选择 Vertical Core。 [b4a8406 安装包及 WebView2 飞行记录](https://github.com/styayur/Skimmer-Scraper/actions/runs/48939830036)

从该安装器提取并复核相同 EXE 后，在物理 780M 上使用独立资料目录运行 WebView2 158.0.4370.61。60 秒 Mesh-only 为 **102.99 FPS**，p50/p95/p99 为 9.60/10.70/11.40 毫秒；60 秒 Hybrid 为 **106.12 FPS**，8.40/13.90/22.00 毫秒。两次均无未处理页面错误或外部请求，两种画面均绑定到同一份城区。

材质修订清理了 Three r187 对 Spark 计算材质的两条历史引用。直接堆取证把初版的线性增长定位在 Three 的材质缓存；先前修订 `f32e53a` 清除了缓存，但全屏计算通道在两个渲染深度各保留一个对象。候选 `b4a8406` 进一步清除属于该通道、该材质的已退役绘制项。 [三份构建的真实浏览器对照](https://github.com/styayur/Skimmer-Scraper/actions/runs/48939924454)

在物理 780M 的 Chrome 中，`b4a8406`在绘制远景时有 1 个目标计算材质，连续六个关闭检查点均为 0。另做 50 次普通视觉开关，关闭后的几何和纹理均为 32/25；第 2、24、50 次的浏览器工作集为 1,915、1,987、1,801 MiB，GPU 专用内存为 300、235、233 MiB，共享内存为 1,112、1,034、948 MiB。自然空闲 60 秒后工作集回落至 1,298 MiB，无单调增长。换回内置世界时两个 BVH 与场景根子对象均归零。

独立 Chromium 的三份纯构建在同一页面内执行开关、销毁世界、重新入城和再次关闭。`b4a8406` 的五个关闭检查点、销毁和重进后的关闭检查点均为零，实际提交过绘制的七个材质 ID 全部收到释放通知。早期两份构建在重进后分别留下七个和两个。`b4a8406`的完整城区浏览器用例也已通过。 [逐版本 CI、绘制和堆证据](https://github.com/styayur/Skimmer-Scraper/actions/runs/48939924454)

`b4a8406`的 60 秒 Web 航路测得 Mesh-only 52.06 FPS，p50/p95/p99 为 18.50/22.60/23.10 毫秒；Hybrid 53.64 FPS，18.20/22.40/22.90 毫秒。两种模式的 p95 均低于 33.33 毫秒上限，平均帧率均低于 55 FPS，Web 性能门槛仍未通过。

Chrome 159.0.8154.58 的 300 秒 Hybrid 复测得到 **53.86 FPS，p95 22.50 毫秒**（15,884 个间隔，合计 294.933 秒）。相同窗口在加载游戏前及退出游戏后，各用八秒仅更新空白页背景，分别为 52.30 和 56.80 FPS。游戏 GPU 计时的中位数为 6.07 毫秒、p95 为 7.82 毫秒；300.25 秒内主线程任务用时 65.96 秒，其中脚本用时 34.80 秒。另一次短时剖析中，373 次固定物理步合计 44.4 毫秒。空白对照本身跨越门槛，当前证据无法把剩余差额归因于某一个游戏子系统。保留显示设置、画质与原门槛，暂停扩大城区。

同机换用项目锁定的 Chromium 159.0.8154.6 真机渲染，再运行 60 秒，得到 53.79 FPS、p95 22.50 毫秒。该窗口的前后空白对照为 51.73、48.33 FPS。两种浏览器均识别 Radeon 780M 和 1920 × 1080 绘制缓冲。设备显示模式为 120 Hz，系统电源方案为平衡。

另从操作系统直接启动已安装的 Chrome 159.0.8154.58，使用全新临时配置目录和回环调试端口，保持 High、DPR 1 和 1920 × 1080。Hybrid 的 60 秒航路为 **93.38 FPS、p95 16.80 毫秒**，前后空白页分别为 115.80、119.40 FPS。首次直接启动的试验在绘制尺寸检查处终止；保持 CDP 的尺寸覆盖会话后，正式样本的画布与视口都通过了 1080p 校验。试验及重试均已归档。

随后在同一台设备直接启动 Chrome，Mesh-only 得到 **119.26 FPS、p95 8.50 毫秒**。紧接着以此前出现低帧率的自动化方式再次启动同版本浏览器，Hybrid 得到 **112.74 FPS、p95 16.60 毫秒**，其入场前空白对照为 115.78 FPS。相同启动方式在不同时间出现高、低两组结果，当前数据支持报告每轮可用的浏览器帧回调速率；它没有将波动定位到某个启动参数。

最后直接启动相同版本的已安装 Chrome，完成 **300 秒 Hybrid，103.33 FPS**，p50/p95/p99 为 **8.40/16.80/25.00 毫秒**（30,721 个间隔，合计 297.308 秒）。同窗口前后空白对照为 118.03 和 119.40 FPS，无外部请求或页面错误。该设备在此条件下通过 55 FPS 与 33.33 毫秒两项目标。低帧回调时段未稳定达标的条件仍然保留，城市规模保持为一个城区。

| 同一浏览器标签页的旧世界对照 | 稳定版 → `b4a8406` FPS | 稳定版 → `b4a8406` p95，毫秒 | 相对门槛 |
| --- | ---: | ---: | --- |
| Sakura，稳定版先运行 | 50.47 → 51.53 | 23.00 → 22.70 | 通过 |
| Sakura，候选先运行 | 50.47 → 51.35 | 22.70 → 22.80 | 通过 |
| Dragonspine | 54.85 → 55.06 | 22.10 → 22.10 | 通过 |
| WorldForge | 55.47 → 54.99 | 22.00 → 22.20 | 通过 |

逐帧数据、同机位画面、独立字节核验和完整审计均已纳入联合验收分支。 [Hybrid 实际游戏截图](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/final-quad-web-hybrid/district-overview.png) · [Mesh-only 截图](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/final-quad-web-mesh/district-overview.png) · [设备证据索引](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/hardware/index.json) · [b4a8406 跨仓库字节比对](https://github.com/styayur/Skimmer-Scraper/blob/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation/records/exchange-b4a8406.json)

## 城区与资产

种子 11 的出生点是 `[0,54,215]`，面向世界点 `[0,54,165]`。玩家从有灯带的门廊进入，沿上下两层拱廊、铜色曲桥和盘塔航线飞行。近景使用 31,316 个视觉三角形、四张原创纹理与独立碰撞 GLB。城区的 72 个碰撞节点共 9,772 个三角形，运动资源引用其中五条航路。Spark 2.4.0 通过 Three.js 0.187.0 的同一 WebGL2 上下文绘制 7,030 个远景高斯。飞离实景范围后，远景使用有界视差，使装饰建筑保持在远处。MIT 资产出处、许可和 SHA-256 均在清单与游戏第三方声明中。 [资产清单](https://github.com/styayur/V2Wpro/blob/272c0135d6fef314148c9458b402e142e03061e7/examples/vertical-core/manifest.json) · [游戏声明](https://github.com/styayur/Skimmer-Scraper/blob/9d86d1d3e64ab4e7b7a924698eef638638eebc02/CREDITS.md)

最终 Manifest 的 SHA-256 为 `5358638989276ef3665b444c9abd0c48c44d645fd4a09769e9c81365056c28ae`。独立校验逐字节比对了编译器输出和游戏内六份资源，重新计算碰撞、运动、变换和出生点摘要，并与引擎记录比对。美术更新前后的碰撞、运动、语义、结构文件完全相同。 [游戏内资源](https://github.com/styayur/Skimmer-Scraper/tree/9d86d1d3e64ab4e7b7a924698eef638638eebc02/public/worlds/metropolis)

## 运动与生命周期

资格记录来自游戏受信注册表。世界声明、运动数据或视觉 GLB 中的元数据不能自行开通 Jielliuq。引擎处理经过验证的有限静态几何和 stock 配置。Skimmer 控制固定步长、输入、世界切换、资源持有和最终碰撞判定。在验证失败、数据缺失或运动配置超出资格范围时，宿主拒绝加载或使用既有 Legacy 路径，具体取决于物理数据是否可用。

在真实城区碰撞 GLB 上的 360 步、120 Hz 回放中，引擎在第 59 步进入 GLIDING，第 121 步收到脱离，第 151 步进入 FLIGHT；采样最小机体外净空为 2.95843 米。该见证覆盖 stock 进城航段。其他四条航路已有几何检查，生产端对三个种子检查了设计航线。 [Jielliuq 回放与记录](https://github.com/styayur/Jielliuq/tree/5f3c9907f49e8ce5cf72939ef79b9955b11d6ff5/acceptance/vertical-core-phase1) · [V2Wpro 三种子数据](https://github.com/styayur/V2Wpro/blob/272c0135d6fef314148c9458b402e142e03061e7/acceptance/urbanogenesis/vertical-core.json)

浏览器游戏验证了两种视觉模式的出生点、布局指纹和碰撞身份一致，支持精确存档重进。冻结相机后的 GPU 遮挡查询记录到高斯实例实际贡献了屏幕样本。测试还覆盖可选资源损坏、必需碰撞损坏、延迟响应、取消、租约释放与从活动城区直接进入 Sky Inversion。城区卸载后两个 BVH 均释放，场景根节点子对象计数归零。 [浏览器证据与同机位截图](https://github.com/styayur/Skimmer-Scraper/tree/9d86d1d3e64ab4e7b7a924698eef638638eebc02/acceptance/metropolis/vertical-core)

| 验收项 | 可核对的结果 |
| --- | --- |
| 1–2 · Manifest、必需资源 | 三个项目以同一份种子 11 包核对。独立重算六份资源的长度和 SHA-256，以及运动见证中的几何、变换与出生点身份。 |
| 3 · 离线 | Web 通过回环服务器运行。Windows 从已安装客户端内嵌资源运行。自动化记录包含外部请求列表。 |
| 4–5 · 两种渲染、视觉与碰撞 | Web 与 Windows 都执行两种模式，核对物理身份、固定相机画面和实际高斯绘制。同一机位可在游戏的显示设置切换远景。 |
| 6 · 实际运动 | stock 静态航段进入并退出 Jielliuq 滑行。只有受信见证绑定完整身份后才会启用求解。 |
| 7 · 生命周期 | 单城区的物理区块常驻，宿主同步查询，活动轨迹持有显式租约。[真实几何上的租约测试](https://github.com/styayur/Skimmer-Scraper/blob/eee5c1aad687e174492a7d265807f48c5ee2ee2b/tests/unit/districtLeases.test.ts) 证明请求退役后仍有碰撞覆盖，轨迹释放后才回收。浏览器实测取消、迟到响应、反转和整区卸载。尚未验证独立异步物理多区块流送。 |
| 8 · 精确存档 | 两种模式共享同一布局指纹；游戏重新载入存档后核对精确包身份和出生布局。 |
| 9 · 构建与运行 | Web、x64 NSIS 均可供审查。Windows CI 装包后运行实际客户端，两种模式均有 WebView2 截图。 |
| 10 · 设备 | 物理 Radeon 780M、1920 × 1080、High；逐次结果与实测限制见设备对照。 |

## 安全与历史记录

独立安全修复已于上海时间 2026 年 12 月 12 日 13:47 通过既有保护合入 main，提交 `4e75a6c5872194c1b4a11f8309c9dd31f2c38f5c`。既有飞塔测试分片第一次超时，原样重跑后全部分片和总检查通过。为该 main 提交单独启动了仓库已有的 Linux GLib 审计流程。 [受保护的合并记录](https://github.com/styayur/Skimmer-Scraper/pull/113) · [精确 main 审计](https://github.com/styayur/Skimmer-Scraper/actions/runs/48938213506)

合并后的 Cargo 审计为 0 个漏洞，仍列出 2 条未维护、4 条撤回版本提示。npm 审计覆盖含开发依赖在内的 114 个依赖条目，0 个漏洞。完整 ZIP 的 SHA-256 与 Actions 上游摘要一致，为 `c470b4857a147eaacf77a7a4791c9d20cd5b2940c7d1bd97e48226aff840a47c`。 [main 审计作业](https://github.com/styayur/Skimmer-Scraper/actions/runs/48938213506/job/150516589231)

原 main 审计扫描 471 个 Cargo 条目，命中了 serde_json 1.0.154 的 RUSTSEC-2026-0649、0650、0659。npm 生产及开发依赖审计报告为零。两套扫描器均运行完成。独立修复把直接依赖和锁文件更新到 1.0.157；原配置、阈值和历史产物均保留。Cargo 的未维护和撤回版本提示继续出现在报告中。独立审查 #111 的默认帧缓冲改动留在该 PR。 [原审计](https://github.com/styayur/Skimmer-Scraper/actions/runs/48811753910) · [修复 #113](https://github.com/styayur/Skimmer-Scraper/pull/113) · [修复审计](https://github.com/styayur/Skimmer-Scraper/actions/runs/48930972977) · [#111 审查](https://github.com/styayur/Skimmer-Scraper/pull/111#pullrequestreview-6310645081)

## 复现与边界

### 历次 Radeon 780M 对照

Web 游戏使用 1920 × 1080、DPR 1、High、原装飞机、三台伴机及默认音乐，Chromium 通过 ANGLE D3D11 报告 AMD Radeon 780M。每个航段均由正式游戏运行。城区计时在真实入口与高层廊桥间轮换，单独排除了 QA 重定位帧。下表的 p95、p99 均为毫秒。

| Web 航段 | 平均 FPS | p95 | p99 | 预设门槛 |
| --- | ---: | ---: | ---: | --- |
| Vertical Core，Mesh-only，首轮 | 85.74 | 25.00 | 25.30 | 通过 |
| Vertical Core，Hybrid，首轮 | 63.66 | 33.40 | 33.60 | p95 超过 33.33 |
| Vertical Core，Hybrid，复测 | 63.33 | 33.30 | 41.40 | 本轮通过 |
| 既有 Sakura，稳定版 → 候选，首轮 | 85.05 → 77.12 | 16.90 → 24.90 | 25.20 → 25.20 | 平均与 p95 均超出相对门槛 |
| 既有 Sakura，候选 → 稳定版，反序 | 68.88 → 68.49 | 25.10 → 25.00 | 25.20 → 25.50 | 本轮通过，首轮结论未复现 |
| 既有 Dragonspine，稳定版 → 候选 | 96.71 → 96.11 | 16.80 → 16.90 | 25.10 → 25.10 | 通过 |
| 既有 WorldForge，稳定版 → 候选 | 92.05 → 93.66 | 17.00 → 16.90 | 25.20 → 25.20 | 通过 |

Hybrid 复测同时采集系统整体使用率，68 次采样平均 99.997%。进程快照显示多个 rustc 正在其他任务中编译。保留这组负载下的样本。12 次开关后，Mesh-only 状态均回到 32 份几何、25 张纹理。进程级内存的 CIM 采样在该次复测超时，不能由这些计数推断整机持续内存趋势。

在每次启动前记录五秒主机空闲程度，取初始 CPU 忙碌率低于 25% 的窗口，以原版、实验版、实验版、原版的顺序测试。原版 Hybrid 得到 64.69/61.77 FPS、15.70/16.70 毫秒 p95。缩小 Spark 场景遍历范围的实验得到 59.97/64.23 FPS、17.00/15.90 毫秒 p95。两组都达到了城区预算，实验的收益未重复出现，保留在独立分支。 [实验构建和浏览器证据](https://github.com/styayur/Skimmer-Scraper/actions/runs/48934739782)

单独检查 24 次开关，在关闭远景的第 2、12、24 次，浏览器工作集合计为 1,980、2,053、2,101 MiB，GPU 专用内存为 230、209、166 MiB。另一轮 50 次开关中，工作集从第 2 次的 1,951 MiB 上升至第 24 次的 2,054 MiB，随后回落至第 50 次的 1,880 MiB；自然空闲一分钟后为 1,324 MiB。这些操作系统计数会波动。静态检查另外发现 Three 的材质缓存仍可引用 Spark 为已卸载远景创建的计算材质。修订 `f32e53a` 在拥有该生成器的页面销毁时释放对应材质。材质检查脚本修正了正常换图后重新进入游戏的步骤；修正前的 CI 运行保留为取消记录。 [实际游戏材质对照](https://github.com/styayur/Skimmer-Scraper/actions/runs/48938219955) · [已取消的首次采集](https://github.com/styayur/Skimmer-Scraper/actions/runs/48938040345)

修订 `f32e53a` 的物理 Radeon 780M Web 实测为 Mesh-only 66.56 FPS、p50/p95/p99 15.00/15.20/15.40 毫秒，Hybrid 60.73 FPS、16.50/16.80/16.80 毫秒。修订包完成 50 次视觉开关，关闭时几何/纹理计数为 32/25，布局指纹保持 227248598，碰撞为 9,772 三角形。第 2 次和第 50 次的工作集为 1,854 和 1,825 MiB；自然空闲一分钟后为 1,355 MiB。卸载城区使两个 BVH、场景根子对象归零。本项覆盖有限时长及明确的加载/卸载序列。

在物理设备上启用材质取证，使用同一份 Chrome CDP 脚本显式回收并检查实际 Three 类实例。原版六个关闭检查点仍有 1/2/3/4/5/6 个计算材质。修订版为 1/2/2/2/2/2；首次材质始终存在，另一个随每次加载替换。取证运行自身的 30 秒计时为原版 53.84、修订版 53.23 FPS，均低于 55 FPS，p95 分别为 22.40、22.60 毫秒。实际帧、调试设置和去重后的材质 ID 均已保留。

对 `f32e53a` 另做一次 300 秒普通 Hybrid 航路，平均 53.64 FPS、p95 22.50 毫秒，平均 FPS 低于门槛。该轮 1 Hz GPU 计时采样的中位数为 6.12 毫秒，p95 为 7.72 毫秒。

旧世界另在同一 Chrome 窗口、同一标签页依次运行稳定版与修订版。每次导航前后隔离来源与存储，核对各自入口 JS、GPU、种子和画质。Sakura 的两组稳定版 → 修订版分别为 74.64 → 74.64 和 74.64 → 74.62 FPS，四次 p95 均为 13.70 毫秒。Dragonspine 为 74.64 → 103.56 FPS、p95 13.70 → 13.60 毫秒。WorldForge 为 116.13 → 116.69 FPS、p95 均为 8.50 毫秒。三项均满足平均 FPS 回退不超过 5%、p95 增幅不超过 10% 的门槛。单独启动浏览器时的顺序差异、超限和原始分布继续保留；这些实测不能推断其他设备的吞吐上限。

从 [9d86d1d 的安装器](https://github.com/styayur/Skimmer-Scraper/actions/runs/48933177900) 提取的客户端与同次 CI 安装后运行的 EXE 哈希完全一致。在本机隔离用户资料目录中启动该客户端后，WebView2 158.0.4370.61 报告物理 Radeon 780M。60 秒 Hybrid 航路取得 67.95 FPS，p50/p95/p99 为 11.10/31.00/34.00 毫秒。60 秒 Mesh-only 航路取得 77.17 FPS，p50/p95/p99 为 13.00/13.80/15.80 毫秒。两次运行均未记录外部网络请求或未处理的页面错误。

材质回收修订的 Web 包为 `Metropolis-Phase1-Web-f32e53a.zip`，7,061,762 字节，SHA-256 为 `f7958eb6621c95f59a4e838002e4379b6c5a04b00e2f35e1eedafa57816c2650`。先前的对照包 `Metropolis-Phase1-Web-9d86d1d.zip` 也已保留，SHA-256 为 `bb9bdce2b2ecc3ed459f6e910aebbdcb07532c7c1815dbfbc0afcc3d27602a02`。解压后在该目录执行 `python -m http.server 8765 --bind 127.0.0.1`。打开下方的本机入口就能从城区出生点进入游戏。 [Hybrid 入口](http://127.0.0.1:8765/?district=vertical-core&visual=hybrid) · [Mesh-only 入口](http://127.0.0.1:8765/?district=vertical-core&visual=mesh)

CI 在 Windows 上实际安装 NSIS，运行安装后的 WebView2 客户端，分别检查 Mesh-only 与 Hybrid 的物理身份、离线运行、GPU 遮挡查询和截图。安装构建源为 `9d86d1d`。Actions 压缩包 SHA-256 为 `5702f0d721cd99a602f87269a74541a4ea6892727900311dc57adb0a39420423`，安装器为 `82f92caee9b44b3d5fd07179f9cdc6178f6458c8f3f00a8cec5f9eae85692e52`，安装后运行的客户端为 `f9c409d2efda0888e1fd73a404fbfebea2e55165e79c694c3e2486cb7abe6dfe`。二者的 Authenticode 状态均为 NotSigned。托管机使用 SwiftShader，物理 GPU 数据另行采集。 [Windows 构建、安装和飞行日志](https://github.com/styayur/Skimmer-Scraper/actions/runs/48933177900)

对修订 `f32e53a` 重复了构建、安装和两种视觉模式的运行检查。Actions 压缩包 SHA-256 为 `b6042842707c38ede811a9f4d15c55ad9f52927623d8077524c9b94b681abfae`，安装器为 `9b2c0a5ab8882913349a7ea67d0dcb7e098ca12c8f720855e01451f40735ac06`，客户端为 `a03041bf78a45544b776672af5fbfaa8f0f324efc9c26df7bac1a3bcbca4ce05`。安装器和客户端均未签名。 [修订版 Windows 安装器和运行日志](https://github.com/styayur/Skimmer-Scraper/actions/runs/48937738863)

这份经过哈希核对的 `f32e53a` 客户端也在本机 WebView2 158.0.4370.61 与 Radeon 780M 上完成两次 60 秒飞行。Mesh-only 为 108.15 FPS、p50/p95/p99 9.20/10.20/11.00 毫秒，Hybrid 为 105.46 FPS、8.40/14.20/17.50 毫秒。进程身份、实际 ANGLE D3D11 GPU、入口资产、三台伴机和逐帧时间均有记录。

生产端的 53 项测试以及 300 秒耐久、Windows 和 macOS 兼容性检查通过。引擎端通过 50 项测试及构建。游戏端通过 376 项单元测试，保留一项既有跳过项。联合脚本可从压缩的逐帧时间戳重新计算均值和各分位，独立检查索引中每份文件的 SHA-256。 [V2Wpro CI](https://github.com/styayur/V2Wpro/actions/runs/48933001645) · [Jielliuq 实现与 CI](https://github.com/styayur/Jielliuq/pull/6) · [Skimmer 实现与 CI](https://github.com/styayur/Skimmer-Scraper/pull/114)

使用 V2Wpro 锁定依赖运行 `node cli.js hybrid-export 11 <新目录>` 和 `node cli.js hybrid-verify <目录> --reproduce`。联合脚本 verify-exchange.py 接受生产包、游戏内包和引擎证据目录。硬件验收工具逐个启动全新浏览器配置，禁用外部网络请求，检查实际 renderer、构建身份、视口和页面内焦点。每个结果目录包含原始帧间隔、按秒采样、入口文件哈希和机器可读摘要。

本次保留已有动态交汇、斜向 S 弯、长期区块生命周期及全浮雕脱离问题。动态曲面和无限区块求解、其他种子的下游运动资格、人工主观体验与实体手柄均未取得本阶段资格。 [Skimmer #70](https://github.com/styayur/Skimmer-Scraper/issues/70) · [Skimmer #76](https://github.com/styayur/Skimmer-Scraper/issues/76) · [Skimmer #96](https://github.com/styayur/Skimmer-Scraper/issues/96) · [V2Wpro #8](https://github.com/styayur/V2Wpro/issues/8)
