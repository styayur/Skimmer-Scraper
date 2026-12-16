# 重放与复核说明

运行所需的原始素材在本机 playability-flight 交付目录与上次候选目录。Git 验收目录中的 flights、hardware、checks 为压缩的原始数据或检查回执。*.json.gz 解开后为 JSON。frames 为游戏或浏览器直接生成的截帧。视频、调试时输出的逐帧图片、测试描述以外的浏览器个人资料均无需提交到 Git。

## 来源和控制

- 从 8c6444b1e469ec296dc82334b327d63e2b32a764 源码根目录使用 Node 24、npm 11。在独立目录执行 npm ci 和 npm run build。dist/build-info.json 应给出干净的候选来源。原版同理，用 c6a0d70b62e172e5d0e41104fd00014853b23d2c。先前包的静态 SHA-256 见报告。
- 验收脚本从这里的 scripts 目录取用，将示例变量 $qa 指向该目录，$out 指向新建的空目录。脚本读取游戏目录里的依赖。带影片的命令另需本地有可用的 ffmpeg 和 libx264，并将 $env:FFMPEG 设为其可执行文件绝对路径。录制在本地原包上进行，时钟由实际游戏的固定物理步驱动。操作录入、响应和坐标都可复核。
- 实时键盘样本由 Playwright 在游戏正常时钟下发送按键。两次按键各自对应实际记录时刻。通过浏览器键盘接口不等于人类操作，虚拟手柄同样不能证明实际手柄。
- 原始文件的 build.sourceCommit 对应客户端。外层 source 是采集脚本运行目录的 Git 状态，可能因浏览器测试写出回归图而标为 dirty。验证客户端以干净构建、包、运行时回执和实际脚本入口摘要为准。部分日志只将本地检出路径替换为相对路径，原日志在本机保留。

## 从游戏根目录重放

```powershell
$env:DIST = '1'
$env:DIR = (Resolve-Path dist).Path
$env:SEED = '507816'
$themes = @('celestial-archipelago','silk-expanse','luminous-subterra')
node "$qa/world-panel.mjs" "$out/panel"
node "$qa/routes.mjs" dist "$out/after-survey" survey 330
node "$qa/near.mjs" dist "$out/near" near 330
node "$qa/near.mjs" dist "$out/near-extended" near 340 luminous-subterra
node "$qa/routes.mjs" dist "$out/holdout" hold1 100
node "$qa/routes-keys.mjs" dist "$out/holdout2-keys" hold2 100
node "$qa/routes-keys.mjs" dist "$out/holdout3" hold3 100
node "$qa/routes-keys.mjs" dist "$out/holdout4" hold4 100
node "$qa/actual-crossing.mjs" "$out/cross-flight" dist
node "$qa/cross-clip.mjs" "$out/cross-new" dist "$out/cross-flight"
node "$qa/retry-key.mjs" dist "$out/keyboard"
node "$qa/escape.mjs" "$out"
$env:TRAVERSE = '315'
node scripts/morph-flight.mjs "$out/after-long" @themes
Remove-Item env:TRAVERSE
$env:VIDEO = '1'
node "$qa/film-rc2.mjs" "$out/after-film" @themes
node "$qa/jump.mjs" "$out/jump2" celestial-archipelago
node "$qa/landmarks.mjs" "$out/landmarks" luminous-subterra
node "$qa/archive-flight.mjs" "$out/survey-films" @themes
node "$qa/silk-flight.mjs" "$out/silk-minute" silk-expanse
$env:MORPH_COUNT = '160'
$env:MORPH_PROBES = "$out/probes.json"
node node_modules/vitest/vitest.mjs run tests/unit/morphogenesis.test.ts
```

- 21 秒对照原版用 film.mjs。单独的 3 秒丝域复现先运行 307aaefcffe50ea9dafee32401c8d3b1e7ae0456，后运行 8c6444b1e469ec296dc82334b327d63e2b32a764。每次在区块 (3, −10) 的同一入口仅放置一次，朝 −Z 飞行。每帧记录 6 个物理步，前 180 步和定点探针核对。记录的正向初始姿态试验受原速度方向影响，未把它列入反向穿越证据。
- 上述轨迹的 20 秒和 21 秒输入不完全相同。长航中的捕获请求由命令状态决定。第二批独立样本第一次使用 routes.mjs，在 293640629 的 3.75 秒时因仍处于 RECOVERY 而发出重复捕获。脚本提前中断。改用 routes-keys.mjs 跟踪实际开关状态后，在相同按键点发出释放，沿用航向和目标高度策略。失败日志和再次运行数据同时保留。第三批是此后新增的独立样本。
- 基于几何的丝域检查先解压原版 v2w-stream-0.7.0-rc.1.tgz 到单独目录。将 silk-crossings.mjs 的三个参数依次设为原版 package 目录、候选 node_modules/v2w-stream 目录、输出 JSON 路径。围绕纵带中心、离表面竖直 7 米，每块检查 43 个内部站点，区块 X 从 −4 至 4，Z 从 −16 至 0。仅检查同一区块其他三角面是否更近。没有因此证明任意偏航或边缘路径都不会换面。
- 地窟的 escape.mjs 先复现前 18 秒的全部输入，再录制第 18 至 26 秒。在第 20 秒才更换操纵，分支之前与长航轨迹逐点核对。没有游戏中的自动选路或碰撞豁免。

## 前台、历史包和证据

采用既有的 [测量宿主](https://github.com/styayur/Skimmer-Scraper/tree/codex/metropolis-phase1-qualification/acceptance/metropolis-foundation)。脚本 measure.ps1、observe.ps1、sakura-only.mjs、other-pairs.mjs 保留了实测逻辑。归档中两份配对脚本的绝对导入改成了同目录下的 measure-flight.mjs。复测时将 measure.ps1 的 $tools 指向该脚本目录，两个配对脚本的路径也改指此目录。复测要准备同一 Stable 静态包、当前提交 dist 与已核验的安装器内主程序。一个可交互前台一次只运行一项，失去前台时保留原数据，不计入该项资格。真实设备身份、浏览器版本和回调见每次记录。早期 307aaef、28ef409 的实机汇总和迁移结果只供对照，不能给本次安装器签发回执。

工程审查可从 report-checks.json 查看时间表、两版旧世界位置和速度差异、长影片位置偏差、独立种子及包摘要。之前 28ef409 的 WorldForge 首对 p95 超限后，在同一新窗口按 Stable → RC.2 → RC.2 → Stable 的既定次序重测，仍使用 45 秒、同一视角和种子，见 reverse.mjs。原始失败和未处理的浏览器日志保留在本机工作目录。独立的 Windows 迁移预演仅针对指定来源与摘要，不改变正式版工作流。
