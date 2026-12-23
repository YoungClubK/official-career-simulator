# 第 2 轮 CDP QA 回归报告（v63）

- 目标：`http://localhost:8081`
- 浏览器：Chromium（headless=new，CDP 原生 WebSocket）
- 证据：`smoke-results.json`、`deep-qa-results.json`

## 常态化脚本
- `.autotest/cdp.mjs`：跨平台自动探测 Chromium/Chrome/Edge，内置 `Runtime.exceptionThrown` 与 `console.error` 监听。
- `.autotest/round-qa/smoke-all.mjs`：建档 → 时间推进 → 存档完整性 → 真实历史采样 → 48 路由巡检 → 全局错误。
- `.autotest/round-qa/deep-qa.mjs`：月度履历归档 → 突发事件处置归档 → 信访处置归档 → 日历筛选联动。

## 结果
| 套件 | 项 | 结果 |
| --- | --- | --- |
| smoke-all | 6/6 | PASS（48 路由无崩溃/溢出，0 运行时错误） |
| deep-qa | 7/7 | PASS（归档与筛选全部联动，0 运行时错误） |

## 截图目检
- 主页政务速览（档案编号、双对照条、真实城市走势）
- 满意度仪表盘（深色页眉编号、真实走势、民情热榜督办、评价统计）
- 政务日历（本月密度、临期任务、时间轴）
