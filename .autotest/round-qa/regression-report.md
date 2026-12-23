# 第 4 轮 CDP QA 回归报告（v64）

- 目标：`http://localhost:8081`
- 浏览器：Chromium（headless=new，CDP 原生 WebSocket）
- 证据：`smoke-results.json`、`deep-qa-results.json`、`feature-qa-results.json`、`highrank-audit.json`

## 常态化脚本
- `.autotest/cdp.mjs`：跨平台自动探测 Chromium/Chrome/Edge，采集 `Runtime.exceptionThrown` 与 `console.error`。
- `.autotest/round-qa/smoke-all.mjs`：建档 → 时间推进 → 存档完整性 → 真实历史采样 → 48 路由巡检。
- `.autotest/round-qa/deep-qa.mjs`：月度履历 / 突发事件 / 信访归档与日历筛选联动。
- `.autotest/round-qa/feature-qa.mjs`：本轮新功能与修复项专项 QA（14 项）。

## 结果
| 套件 | 项 | 结果 |
| --- | --- | --- |
| smoke-all | 6/6 | PASS（48 路由无崩溃/溢出，0 运行时错误） |
| deep-qa | 7/7 | PASS（归档与筛选全部联动，0 运行时错误） |
| feature-qa | 14/14 | PASS（日历倒计时、组织树、真实采样、成就自动授予、徽章详情与筛选） |
| Lv15 高阶巡检 | 48 路由 | PASS（0 崩溃/溢出，0 运行时错误） |

## 截图目检
- 主页政务速览与城市运营、上司任务（公文页眉 + 文号条 + 督办刻度）、政务日历、职能管理（配备概览 + 组织树）、成就徽章墙（文号 + 详情弹窗）。
