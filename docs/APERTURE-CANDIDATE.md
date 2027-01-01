# Aperture candidate / 候选验收

This checklist covers the Aperture candidate with Jielliuq 0.4.0. The
[published v0.12.0 release](https://github.com/styayur/Skimmer-Scraper/releases/tag/v0.12.0)
used `dede8dae`. All 71 Chromium tests passed on that merged source. The
real-GPU comparison stopped at the idle CPU check and the five human checks
below were never run. The owner waived those requirements for this release only.

本表记录 Aperture 候选版的验收要求，使用 Jielliuq 0.4.0。正式版 v0.12.0 基于合并后的 `dede8dae` 发布，71 项 Chromium 测试全部通过。实机显卡对比在空闲 CPU 检查时中止，以下五项人工检查均未执行。仓库所有者仅对这次发行豁免了这些要求。

## Candidate requirements / 候选版验收要求

| Gate | Required evidence |
| --- | --- |
| Development / 研发 | Focused tests, fixed original inputs and deadlines, preserved failed experiments, bounded geometry support |
| Candidate / 候选提交 | Reviewed scope, licenses and dependency lock; historical evidence preserved; source identity frozen in a clean commit |
| Merge / 合并 | Complete candidate regression, required protected CI, reviewed cross-repository compatibility and no new supported-route safety regression |
| Release / 正式发行 | Web and Windows from the same merged SHA; NSIS upgrade/rollback; actual WebView2, GPU, resource and security checks; physical controller and human flight acceptance; available upstream bytes and verified hashes |

Default flight uses the immersive HUD. Existing preference records migrate to full HUD to preserve the previous player's view. F opens settings; G opens the unified world library; M, T, V, C, H, Esc and Space/LB retain their existing actions. Shift+C, Shift+B and Shift+H toggle routine captions, wingmate status and telemetry. Explicit radio replies and danger feedback remain visible.

Gallery and helix use Jielliuq only for the verified original hashes and unchanged static geometry. `?motion=legacy` forces the previous path for comparison. Imported transforms, variants, dynamic geometry and unverified assets retain Legacy Flight. Issue #96 remains an excluded, pre-existing contact-loss/departure limitation; its original 2.300 s criterion is unchanged. The motion-only reconstruction is not a hardware or human-flight result.

## User flight check / 用户飞行验收

Use the independent candidate portable build. Record its SHA and executable hash from the accompanying receipt. Use a temporary Windows account for installation migration if the normal account already contains valuable game data. The automated NSIS lanes use fresh GitHub-hosted Windows accounts and never impersonate a successful local-user run.

1. Start the candidate, verify a clear default view, open G and select a world. Import, save and reopen a local GLB; check Favorites and Recent.
2. Fly the same seed `334458`, the same aircraft, quality and camera used for the baseline. Compare free flight, capture/release and wingmate following in chase and cockpit views. Record discomfort, loss of control or unclear feedback.
3. Connect the physical controller. Test sticks, boost, LB capture/release, Start pause/resume and menu navigation. Confirm actual vibration and disconnect/reconnect behavior; simulated Gamepad tests cannot fill this row.
4. Send a text request with T. Confirm a readable reply with routine subtitles disabled. Test G/F/M/T/V/C/H/Esc/Space and the three Shift display toggles.
5. Test reduced motion and keyboard focus. Note any control that cannot be discovered or reached.

Copy `acceptance/aperture/manual-results.template.json` outside the source tree and fill it with observations, device names and evidence paths. Leave unperformed rows as `not_executed`. A failure needs reproduction steps, not a changed threshold.

For the next release, see [Continuum](CONTINUUM.md). It had a separate qualification record.
