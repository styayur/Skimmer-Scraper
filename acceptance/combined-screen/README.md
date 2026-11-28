# 正式 67a56870 上的终屏缓冲候选

`be3440c6476d3184c51c5c7569993b811a5a0945` 是 `67a568705cd0cabe18d467f465ae745e784aa245` 的直接子提交，Git tree 为 `545c7fcf0fb50053b980116b46d02d1d5d9dd7c9`。独立分支 `codex/combined-screen-output-67a5687` cherry-pick 了 `b84ab55e` 的单文件变更。生产渲染器 Git blob 与原候选相同。OutputPass 在输出屏幕时跳过交换，在输出供后续 pass 读取的纹理时继续交换。[源码差异](https://github.com/styayur/Skimmer-Scraper/commit/be3440c6476d3184c51c5c7569993b811a5a0945) · [原候选及机制证据](https://github.com/styayur/Skimmer-Scraper/blob/9b22d2495b9a7aba474c38e8e1b6e18a1dcabe98/acceptance/composer-screen/README.md)

## 同场景软件复核

托管 Chromium 153.0.8010.12 的同一 SwiftShader 设备分别运行正式基线、基线复跑和候选。每组使用单独的浏览器上下文，从各自源码构建生产渲染器夹具。预登记计划只替换两个源码 SHA。固定 Kinetic City 的 9 个区块、42 栋建筑、18 座桥，以及时钟、相机、种子和动画步进。每组覆盖 15 个采样点，包括首次与连续帧、飞行、窗口尺寸和画质切换，以及离屏输出、后接读者和返回屏幕。[冻结计划](https://github.com/styayur/Skimmer-Scraper/blob/632a5c9cc1910974f04a6910faf475fee5fd178a/acceptance/combined-screen/plan.json) · [托管运行](https://github.com/styayur/Skimmer-Scraper/actions/runs/46151620589) · [两个生产入口与测量入口](results/46151620589/raw/builds.json)

| 与正式基线配对 | 帧对 | 像素 | 变化像素 | 最大通道差 | 超过 1 LSB |
| --- | ---: | ---: | ---: | ---: | ---: |
| 基线复跑 | 15 | 3,006,720 | 0 | 0 | 0 |
| 候选 | 15 | 3,006,720 | 0 | 0 | 0 |

45 张无损 PNG 解码后均匹配各自默认 framebuffer 的原始 RGBA8 指纹。逐组复核了与原候选运行对应的 45 张图像，PNG 字节、原始像素、相机、场景和 draw 数据全部匹配。每组的 GL 错误均为零，已有的 Three 阴影模式回退和同步 readPixels 驱动提示完整保存在原始控制台记录中。[逐帧交叉核验](results/46151620589/audit.json) · [全部 PNG 和原始观测](results/46151620589/raw) · [52 个文件的归档收据](results/46151620589/archive-receipt.json)

| 稳态尺寸 | 正式全屏 FBO | 候选全屏 FBO | 候选少分配的附件有效字节 |
| --- | ---: | ---: | ---: |
| 480 × 270 | 2 | 1 | 1,425,600 |
| 576 × 324 | 2 | 1 | 2,052,864 |
| 768 × 432 | 2 | 1 | 3,649,536 |

每次尺寸变化后的首帧两者各分配一个 FBO。第二个屏幕帧才出现差值，附件由实际 GL 查询确认为 RGBA16F 与 24 位深度。显式离屏和追加读取 pass 时，两者均使用两个目标，回到屏幕时已经分配的第二个目标仍驻留。表中为逻辑附件载荷。驱动显存驻留量、Radeon 帧时与真实手柄表现由硬件诊断测量。[逐帧字节数与两种对照](results/46151620589/raw/comparison.json)

## Linux Web 短诊断输入

专用托管 runner 按前一候选 `33c3162` 的流程检出完整产品 SHA、安装锁定依赖，并以 Linux x64 Node 24.22.3 生成干净的 `dist/`。GitHub 工件 `15265843410` 为 5,578,147 字节，ZIP SHA-256 为 `25e8729920f32c93749508d2e7ad638e7b249b03eed677abaf02da324c61aa3c`。[Web 构建](https://github.com/styayur/Skimmer-Scraper/actions/runs/46151620622) · [ZIP 收据](results/packages/web-archive-receipt.json) · [独立封存清单收据](results/packages/web-seal-receipt.json)

解包的全部 105 个文件与构建时的清单和另一个 runner 的干净候选构建逐文件一致。树 SHA-256 为 `daeb059b8ab655f071276661111e19f6a3d2908b7c9e8f5f8ff95cde0b39a7b4`。实际入口 `assets/index-BFjkxuSi.js` 为 1,307,792 字节，SHA-256 为 `2b53ee22f454bd49cd17f9156668f48e39dc3605b913a2d1cc8b32164c3f4e64`。同一软件任务重建的基线也与正式主线工件 `15261239900` 的全部 105 个文件匹配。[候选清单](results/46151620589/raw/candidate-served-files.json) · [基线清单](results/46151620589/raw/base-served-files.json) · [正式基线收据](results/packages/official-base-web-archive-receipt.json)
