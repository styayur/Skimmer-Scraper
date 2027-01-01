# Windows 桌面开发

在仓库根目录运行 `npm ci`。Windows x64 构建需要 Rust 的 MSVC 工具链、Visual Studio C++ Build Tools、Windows SDK 和 Edge WebView2 Runtime。

- `npm run desktop:dev` 启动本机 WebView2，并连接仅监听回环地址的 Vite 开发服务。
- `npm run desktop:build` 构建共享前端，将静态资源嵌入可执行文件，并在 `src-tauri/target/release/bundle/nsis/` 生成当前用户安装包。
- 安装后运行 `node scripts/desktop-smoke.mjs "<安装目录>/skimmer-scraper.exe" "<证据目录>"` 可用隔离配置检查窗口、城市飞行和全屏切换。测试专用的 WebView2 调试端口随测试进程关闭。
- 在上述命令末尾加入 `gamepad` 可单独验收实体手柄。飞行时拨动摇杆并按 Start，程序将设备名称、轴变化和暂停结果写入 `gamepad.json`。等待时间默认为 90 秒，可用环境变量 `SKIMMER_PAD_SECONDS` 调整。

飞行中可按 Alt+Enter 切换全屏，单击飞行画面锁定鼠标，按 Esc 进入菜单。窗口失焦时暂停，可从菜单继续。网页版和桌面版复用同一套飞行控制、碰撞、渲染与语音代码。安装包版本取自 `src-tauri/tauri.conf.json`，应与 `package.json` 一致。仅凭版本号无法区分测试包和正式包，请核对提交与安装包摘要。

桌面本地世界库保存在应用专用数据目录的 world-library-v1 中。文件通过系统文件选择器导入，保存前校验 SHA-256。可在世界菜单重开、导出或删除副本。网页玩家可在支持「导出 GLB」的版本中导出原文件，并复制世界种子到桌面端。

## v0.9 世界、机型与音频

WorldForge 用内置原型和种子在本机生成地形。KITE-W 与 KITE-S 可在机库中选择。Dragonspine 高精包沿用已发布的 schema 2 地形摘要。角色电台与世界配乐均由玩家在飞行设置中开启。NSIS 安装范围为当前用户，安装包未签署 Authenticode。

在桌面验收命令末尾使用 `glide-pad` 可记录实体 LB 的两次按下与滑行状态。按页面提示先开启、再退出。首次开启后，测试将飞机定位到城市地面上方 6 米；手柄按钮来自真实 Gamepad API。报告写入验收目录的 `glide-bumper.json`。

## Windows 安装器升级与回滚

在仓库根目录用 GitHub CLI 登录后，指定候选提交所在的分支。以下 PowerShell 示例读取 `main` 的完整提交 SHA。若要复用已有构建，先确认该分支仍指向原提交。

```powershell
$ref = 'main'
$candidateSha = gh api "repos/styayur/Skimmer-Scraper/commits/$ref" --jq .sha
gh workflow run windows-desktop.yml --ref $ref -f expected_sha=$candidateSha -f installer_lifecycle=true
```

[Windows desktop](../.github/workflows/windows-desktop.yml) 把本次请求交给[安装器验收工作流](../.github/workflows/windows-lifecycle.yml)。候选的两个版本号必须一致，应用标识须为 `io.github.styayur.skimmer-scraper`，安装模式为 `currentUser`。

默认流程构建一次 NSIS，在干净环境下安装、试飞并卸载。如果已经对同一 SHA 手动运行过常规 Windows desktop 构建，且构建成功、附件仍有效，可在上面的派发命令末尾加上 `-f windows_build_run=$runId`，其中 `$runId` 是原构建的数字编号。该路径会核验附件摘要、安装包与程序散列、内嵌版本和已安装客户端的冒烟测试记录，直接复用原包。

0.22.0 的十条路径分别从 0.8.2、0.9.1、0.9.2、0.10.0、0.11.0、0.12.0、0.17.0、0.18.0、0.21.0 和 0.21.1 开始。每台临时 Windows 主机依次运行旧版、候选、回滚版、重新升级的候选，随后关闭并再次启动。回滚目标是[已核验安装包清单](../scripts/windows-lifecycle/releases.json)中版本号最高的一项，当前为 0.21.1。后四条路径还会在干净配置中恢复回滚前的快照，用各自的起始版本复查。

同一路径始终使用同一安装目录、Windows SID 对应的 HKCU 注册项和 WebView2 默认用户数据目录。安装包和安装后的可执行文件均校验 SHA-256。每次启动的 CDP 记录包含内嵌构建 SHA、实际执行的入口脚本散列、WebView2 版本和 WebGL 渲染器。

每次替换程序前，测试关闭客户端，通过 SQLite 备份 API 保存含已提交 WAL 页的世界库，并复制该应用已关闭的 Local Storage 和 IndexedDB。安装后、首次启动前，对照快照检查数据。每次启动后再由游戏导入或导出飞行员存档，重读 GLB 和资源包瓦片，并核对种子、世界指纹和历史成绩。候选通过玩家设置启用旅程记忆并生成真实访问记录。回滚版本保留同一来源下的 `skimmer.journey-memory.v1`，重新升级后从界面查看。原始存储备份留在临时主机，Actions 附件只含测试生成的数据与摘要。

验收时应核对十份 `lifecycle-<SHA>-from-<起始版本>-<尝试编号>` 附件及同一安装包摘要。每份 `lifecycle.json` 给出安装轨迹，各阶段 JSON 记录运行时观测及安装前后快照。工作流即使失败也可能上传附件，请同时检查任务结果。

### 0.11.0 历史演练

当时的四条路径从 0.8.2、0.9.1、0.9.2 和 0.10.0 开始。历史演练以已发布的 0.10.0 为目标，回滚到 0.9.2。从 0.10.0 开始的测试先执行同版重装。演练使用合成记忆记录验证旧版保留陌生键。[四份原始附件及其 SHA-256](../acceptance/v011/windows-lifecycle/historical/receipts.json)

0.11.0 集成候选 `0a5272b` 和 `ceb3f3c` 分别用各自常规 Windows 构建的安装包，在四条路径上通过了升级、回滚、再次升级及重启。两个索引分别记录安装包和已安装客户端的 SHA-256。每条路径保留完整的 Actions ZIP 和从中原样提取的 `lifecycle.json`。发布组装可按安装包摘要选取对应索引中 `files` 的四条记录。[0a5272b 验收索引](../acceptance/v011/windows-lifecycle/candidate-0a5272b/receipts.json) · [ceb3f3c 验收索引](../acceptance/v011/windows-lifecycle/candidate-ceb3f3c/receipts.json)
