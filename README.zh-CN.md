# Skimmer-Scraper · 掠面飞行

**Make the surface your escape route.** 在樱色巨城贴着屋顶和墙面飞行，带领三台伴机穿过世界翻转。在稳定世界中可用种子重飞同一条航线。[在线游玩](https://styayur.github.io/Skimmer-Scraper/) · [Windows 下载](https://github.com/styayur/Skimmer-Scraper/releases/latest) · [English](README.md)

## v0.17.0 · Emergence（涌现）

[从光脉地窟出发](https://styayur.github.io/Skimmer-Scraper/?theme=luminous-subterra&seed=334458&gen=4)。在自由飞行中沿堤面直飞，风群聚拢时拉起机头，穿过天井。看到丝域的航线提示后按 **J** 随群穿越。下次试试贴面转过 55°，同一个起点会通向另一个世界。也可以任风群飞散，继续自己的航程。

按 **G** 打开「迁徙图鉴」，在地形图上标记地标或同一种子下的相遇地点。沿方位和高差寻找入口，潜到浮岛或丝带下方，穿过海槽中的石拱。

[航路与复现指南](docs/EMERGENCE.md) · [版本说明](release-notes/v0.17.0.md) · [连续实飞录像](https://github.com/styayur/Skimmer-Scraper/releases/download/v0.17.0/migration.webm)

## v0.16.0 · Verisimilitude

[从光脉地窟起飞](https://styayur.github.io/Skimmer-Scraper/?theme=luminous-subterra&seed=334458&gen=4)，拉起机头穿出天井，越过分水岭，从第二口天井俯冲回到地下长廊。也可以沿垂直核心区双龙骨下方的潮道穿行，或在丝域的经纬之间滚转折返。

**G** 选择世界，**M** 进入机库，**F** 打开飞行设置，**U** 管理种子、本地 GLB 和资源包。**空格 / LB** 切换贴面，按住 **Shift / RT** 加速。触屏可同时转向和加速。

[发布说明](release-notes/v0.16.0.md) · [连续起飞录像](https://github.com/styayur/Skimmer-Scraper/releases/download/v0.16.0/luminous-subterra.webm) · [空间验收](docs/VERISIMILITUDE.md) · [上一版 Immersion](release-notes/v0.15.0.md)

![樱色巨城起飞画面](evidence/verisimilitude/title.jpg)

## 可飞行建筑

在世界面板选择 **Kinetic City**。沿高架桥前行，在开阔的交汇平台转向，或俯冲到下一层桥面。每个 220 米区块从固定版本的 V2Wpro 模块库构建自己的路段，相邻区块共享同一个接口。龙脊峡谷也采用其中的拱桥。轻按 LB 或空格尝试捕获桥面，再按一次主动脱离。[从交汇点起飞](https://styayur.github.io/Skimmer-Scraper/?theme=kinetic-city&seed=334458&gen=4) · [城市实景与流送测量](docs/KINETIC-CITY.md)

在岔路附近按 T，输入“二号，侦察分支”。伴机会先检查附近碰撞面，再飞到目标处。设置中的“旅程记忆”可保存到访、滑行和已完成的任务。玩家可以查看、逐条删除或全部清除，也可单独决定是否允许已连接的模型参与回忆。[伴机任务](docs/companion-semantics.md) · [记忆与数据格式](docs/journey-memory.md)

合作目录收录道岔区、接力实验区和接触甲板。核对来源后确认导入，保留布局可复飞相同入口。飞行后下载诊断，在 V2Wpro 打开原世界并读取文件即可查看实测滑行距离、净空和撞击。[合作世界目录](https://styayur.github.io/Skimmer-Scraper/?catalog=switchyard) · [运动检查器](https://styayur.github.io/V2Wpro/?world=topogenesis)

在世界库导入接力实验区，起飞后用 LB 或空格捕获前方墙面，越过凸缘转移到屋顶，再主动脱离。导入面板显示出生坐标和碰撞三角面数，伴机可沿作者标记的航路领航与侦察。[实验世界、飞行录像与复现步骤](docs/FLYABLE-ARCHITECTURE.md)

## 开始飞行

从有护盾的自由飞行开始。发现危险时轻按空格或手柄 LB，飞机会在两秒内寻找附近可安全利用的表面。再按一次取消捕获或沿当前惯性脱离。挑战模式为实际使用运动辅助的飞行保存独立成绩。按 **H** 打开游戏教程，**C** 切换视角，**Esc** 暂停，**Alt+Enter** 切换全屏。中文地区的浏览器显示简体中文，其余浏览器显示英文。

在机库选择原有战机、KITE-W 翼装或 KITE-S 微型飞行器。从世界面板进入樱色巨城、Dragonspine 或 WorldForge。短暂世界在街区卸载后可能改变布局，重现导入世界还需要原始 GLB。导入的本地 GLB 留在玩家设备上。Windows 可选装 Dragonspine 高精度资源包。[程序化世界](docs/WORLDFORGE.md) · [贴面物理](docs/SURFACE-GLIDE.md)

## 伴机与电台

按 **T** 打开电台，试试「风筝2护航」或「风筝1寻找通道」。三台伴机可以同时执行不同任务。文字指令、内置语音和程序化世界均可离线使用。首次起飞时背景音乐以 35% 音量播放。高级设置会记住音乐开关和音量，也可在此开启角色电台。可选云端服务使用玩家自己的密钥，费用由服务商收取。[伴机任务](docs/COMPANION-INTELLIGENCE.md) · [角色音频来源](docs/VOICE.md)

![樱色巨城中的追尾视角，中文飞行界面显示速度、高度及三台伴机的状态](docs/game-off/zh-CN-flight.png)

## Windows 与 itch.io

Windows x64 使用 WebView2，发行附件提供安装程序和便携版。安装程序未签 Authenticode。桌面设置可导出与恢复飞行员数据。itch.io 使用 HTML5 ZIP，解压后根目录含游戏入口和全部内置素材。[Windows 使用说明](docs/windows-desktop.md) · [参赛主题和 AI 使用披露](docs/GAME-OFF.md)

## 从源码运行

```sh
npm ci
npm run dev
```

运行 `npm run test:all` 执行类型检查、单元测试、生产构建和 Chromium 集成测试。桌面构建使用 Rust、Windows C++ 工具链及 `npm run desktop:build`。项目采用 AGPL-3.0-only，第三方代码、声音和工具保留各自的许可。[项目许可](LICENSE) · [来源与署名](CREDITS.md)
