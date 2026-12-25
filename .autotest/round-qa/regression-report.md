# 第 9 轮 CDP QA 回归报告（v69）

- 目标：`http://localhost:8081`
- 浏览器：Chromium（headless=new，CDP 原生 WebSocket）
- 证据：`smoke-results.json`、`deep-qa-results.json`、`feature-qa-results.json`、`v65-qa-results.json`、`v66-qa-results.json`、`v67-qa-results.json`、`v68-qa-results.json`

## 常态化脚本
- `.autotest/cdp.mjs`：跨平台自动探测 Chromium/Chrome/Edge，采集 `Runtime.exceptionThrown` 与 `console.error`。
- `.autotest/round-qa/smoke-all.mjs`：建档 → 时间推进 → 存档完整性 → 真实历史采样 → 48 路由巡检。
- `.autotest/round-qa/deep-qa.mjs`：月度履历 / 突发事件 / 信访归档与日历筛选联动。
- `.autotest/round-qa/feature-qa.mjs`：日历倒计时、组织树、真实采样、成就自动授予与徽章详情。
- `.autotest/round-qa/v65-qa.mjs`：金融台账一致性、单存档唯一性、科员编制、成就时间线与档案页眉。
- `.autotest/round-qa/v66-qa.mjs`：财政在编口径、资金流水台账、提前结清、投资到期收益、页眉推广。
- `.autotest/round-qa/v67-qa.mjs`：施政支出全量记账、财政月度对账与偏差预警、流水筛选、档案页眉推广。
- `.autotest/round-qa/v68-qa.mjs`：部门施政资金流水/日历归档、总账平衡校验、科目筛选、首页/晋升/施政行动/组织树页眉与细节。

## 结果
| 套件 | 项 | 结果 |
| --- | --- | --- |
| smoke-all | 6/6 | PASS（48 路由无崩溃/溢出，0 运行时错误） |
| deep-qa | 7/7 | PASS（归档与筛选全部联动） |
| feature-qa | 14/14 | PASS（新功能与关键页无溢出） |
| v65-qa | 16/16 | PASS（金融台账/存档/组织/成就回归） |
| v66-qa | 14/14 | PASS（财政在编口径、流水台账、提前还贷、投资到期收益、页眉推广） |
| v67-qa | 17/17 | PASS（民生/政策支出留痕、月度结算收入留痕、财政对账与偏差预警、流水筛选、页眉推广） |
| v68-qa | 18/18 | PASS（部门施政记账与归档、总账平衡校验、科目筛选、页眉推广与细节） |

合计 **92/92 PASS**，0 运行时错误。

## 截图目检
- `.autotest/screenshots/v68-fiscal-split.png`：财政经常性预算对账、专项资本收支、总账平衡校验。
- `.autotest/screenshots/v68-org-tree.png`：组织树层级连线、空缺预警、编制刻度与骑缝装订点。
- `.autotest/screenshots/v68-promotion.png`：晋升申请档案页眉、考核摘要与政绩门槛对照条。
- `.autotest/screenshots/v68-governance.png`：施政行动档案页眉、施政效能摘要与行动解锁率。
