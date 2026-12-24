# 第 8 轮 CDP QA 回归报告（v68）

- 目标：`http://localhost:8081`
- 浏览器：Chromium（headless=new，CDP 原生 WebSocket）
- 证据：`smoke-results.json`、`deep-qa-results.json`、`feature-qa-results.json`、`v65-qa-results.json`、`v66-qa-results.json`、`v67-qa-results.json`、`v68-qa-results.json`

## 常态化脚本
- `.autotest/cdp.mjs`：跨平台自动探测 Chromium/Chrome/Edge，采集 `Runtime.exceptionThrown` 与 `console.error`。
- `.autotest/round-qa/smoke-all.mjs`：建档 → 时间推进 → 存档完整性 → 真实历史采样 → 48 路由巡检。
- `.autotest/round-qa/deep-qa.mjs`：月度履历 / 突发事件 / 信访归档与日历筛选联动（本轮修复脆弱点击路径）。
- `.autotest/round-qa/feature-qa.mjs`：日历倒计时、组织树、真实采样、成就自动授予与徽章详情。
- `.autotest/round-qa/v65-qa.mjs`：金融台账一致性、单存档唯一性、科员编制、成就时间线与档案页眉。
- `.autotest/round-qa/v66-qa.mjs`：财政在编口径、资金流水台账、提前结清、投资到期收益、页眉推广。
- `.autotest/round-qa/v67-qa.mjs`：施政支出全量记账、财政月度对账与偏差预警、流水筛选、档案页眉推广。

## 结果
| 套件 | 项 | 结果 |
| --- | --- | --- |
| smoke-all | 6/6 | PASS（48 路由无崩溃/溢出，0 运行时错误） |
| deep-qa | 7/7 | PASS（归档与筛选全部联动） |
| feature-qa | 14/14 | PASS（新功能与关键页无溢出） |
| v65-qa | 16/16 | PASS（金融台账/存档/组织/成就回归） |
| v66-qa | 14/14 | PASS（财政在编口径、流水台账、提前还贷、投资到期收益、页眉推广） |
| v67-qa | 17/17 | PASS（民生/政策支出留痕、月度结算收入留痕、财政对账与偏差预警、流水筛选、页眉推广） |
| v68-qa | 19/19 | PASS（分类对账与趋势、月末余额校准、人事/会议留痕、档案页眉与无溢出） |

合计 **93/93 PASS**，0 运行时错误。

## 截图目检
- `.autotest/screenshots/v67-livelihood.png`：民生详情档案页眉与民心考核对照。
- `.autotest/screenshots/v67-finance-ledger.png`：城市金融资金流水台账与收支结构条。
- `.autotest/screenshots/v67-fiscal-reconcile.png`：城市财政总览月度收支对账与全量流水台账。
- `.autotest/screenshots/v67-petition.png`：信访处置中心档案页眉与办理进度。
- `.autotest/screenshots/v67-events.png`：突发事件处置档案页眉与应急摘要。
- `.autotest/screenshots/v68-subordinates.png`：下属管理档案页眉与干部队伍考核总览。
- `.autotest/screenshots/v68-meeting.png` / `v68-meeting-done.png`：月度工作会议档案页眉、决议摘要与纪要归档。
- `.autotest/screenshots/v68-fiscal.png`：财政经常性/专项分类对账与近 6 月走势。
