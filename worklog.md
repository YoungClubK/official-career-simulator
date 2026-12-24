# 工作交接日志 (worklog.md)

> 项目：人民公仆模拟器（ young.game/official-career-simulator ）
> 本轮：Issue #1 — 第 7 轮全量资金流水记账闭环、财政月度对账与档案细节深化（v67）
> 更新时间：2026-12-24

---

## 一、项目当前状态描述 / 判断

- **技术栈**：Expo 55 + Expo Router 55 + React Native Web 0.83 + NativeWind 4，纯本地 localStorage 存档（`GAME_LOCAL_DB_V1`），无后端依赖。48 个路由页面、15 级晋升体系、50 枚成就。
- **上轮基线（v66）**：`tsc` 与 `lint` 通过（45 warnings）；6 套 CDP 中 5 套全通过，`deep-qa` 的信访用例因点击定位脆弱失败（真实走案件卡片→处置方案后归档正常）。
- **本轮 QA 定位的真实缺陷**：资金流水台账此前只覆盖金融闭环（贷款/提前结清/投资拨付/收益），而民生补贴、政策起草、联席会议、基层调研、科技研发、专项行动、干部培训、部委/高层施政和部门自动收支均直接改 `player_saves.fund_balance`，导致流水与财政总览长期无法对账；此外银行申请贷款在金融页与 `applyLoan` 双写流水，出现重复条目。
- **本轮判断**：先修复资金流水闭环与重复记账，再在稳定基线上推进财政对账、台账筛选细节与公文式页眉推广，符合「先修 bug、细节越做越多、功能越做越多」的要求。

---

## 二、当前目标 / 已完成的修改 / 验证结果

### 2.1 本轮目标
1. 阅读 `worklog.md` / `CHANGELOG.md` / `.autotest/` 报告，拆解详细 todo。
2. 搭建依赖与 Chromium 环境，跑既有 5 套 CDP 套件定位问题。
3. 修复全量资金流水漏记与贷款重复记账，修复 `deep-qa` 脆弱用例。
4. 推进新需求：财政总览「资金流水」页签（月度收支对账 + 预算执行偏差预警 + 全量台账筛选）、资金流水细节深化、`ArchiveHeader` 推广至信访/民生/突发事件页。
5. 新增 v67 专项 CDP QA 套件，截图目检，更新 `CHANGELOG.md`、`regression-report.md`、`worklog.md`。

### 2.2 已修复的 Bug
- **统一资金流水记账入口**：`src/db/gameApi.ts` 新增导出 `appendLedger`、`recordFundChange` 与 `getActiveSaveId`；`src/ctx/GameContext.tsx` 新增 `spendFund(cost, title, extra)`，以 `player_saves.fund_balance` 为权威余额扣款并写入 `expense` 流水（含记账后余额），台账容量由 60 提至 120 条。
- **施政支出全覆盖**：`livelihood.tsx`（民生补贴/教育/医疗/住房）、`governance-actions.tsx`（联席会议/政策起草）、`field-research.tsx`（基层调研）、`ministry.tsx`（部委政策/专项行动）、`national-center.tsx`、`premier-office.tsx`、`public-opinion.tsx`（舆情处置/听证会）、`science-tech.tsx`、`secretary.tsx`（专项经费获批 `revenue` 流水）、`special-campaign.tsx`、`training-center.tsx`、`vice-premier.tsx` 全部改走 `spendFund` / `recordFundChange`。
- **月度结算收入留痕**：`GameContext` 月度结算完成并落库后，把 `monthlyTax + autoResult.fundBalance` 写入 `revenue`/`expense` 流水；`processFinanceMonth` 仅保留月供与投资收益流水，并在活跃存档上执行，避免旧存档残留写错账户。
- **贷款重复记账**：移除 `finance.tsx` 中额外的 `recordFundChange` 调用，贷款入账统一由 `applyLoan` 单次记账（标题含「银行贷款 · 政策性贷款」）。
- **deep-qa 用例修复**：信访处置改为真实路径「点击查看处置方案 → 调解化解」。
- **lint warnings**：移除 `governance-actions.tsx` 未使用的 `meetingCd`，warnings 由 45 降至 43（0 errors）。

### 2.3 新增功能与细节样式
- **城市财政总览（`src/app/(app)/fiscal.tsx`）**：新增第 5 个页签「资金流水」。
  - 月度收支对账卡：本月实际收入/支出、预算对照、偏差百分比、预算执行偏差预警文案、对账相符/待核专项印章、12 格预算吻合度刻度、流水笔数。
  - 全量资金流水台账：全部/收入/支出筛选、累计入账与支出小计、台账文号与密级、分类笔数、记账后余额。
- **城市金融（`src/app/(app)/finance.tsx`）**：资金流水台账新增 `DossierCode` 文号条、入账/支出结构对照条、记账后余额标注与「完整台账请见城市财政总览」直达提示。
- **公文式页眉推广（累计 12 页）**：
  - 民生详情：`民档〔YYYY〕NNN号` + 「民心档案」印章 + 「民生详情」水印 + 民心得分速览；新增「民生考核对照」卡与民心达标线 70 分对照条。
  - 信访处置中心：`信档〔YYYY〕NNN号` + 「信访归档」印章 + 「信访」水印；新增「办理进度」卡（化解率刻度、已办/待办统计）。
  - 突发事件处置：`应档〔YYYY〕NNN号` + 「应急督办/已处置」印章 + 「应急」水印；新增「应急档案摘要」卡。

### 2.4 验证结果
- `corepack pnpm exec tsc --noEmit`：通过（0 error）。
- `corepack pnpm lint`：0 error（43 warnings，较 v66 减少 2 条；本轮新增代码未引入新 warning）。
- **CDP 全量回归（合计 74/74 PASS，0 运行时错误）**：
  - `smoke-all` 6/6（48 路由 0 崩溃 / 横向溢出）
  - `deep-qa` 7/7（月度履历、突发事件、信访归档与日历筛选联动）
  - `feature-qa` 14/14（日历倒计时、组织树、真实采样、成就与徽章详情）
  - `v65-qa` 16/16（金融台账/单存档/科员编制/成就时间线与页眉回归）
  - `v66-qa` 14/14（财政在编口径、提前结清、投资到期收益与页眉推广）
  - 新增 `v67-qa` 17/17（民生/政策支出流水、月度结算收入流水、财政对账与偏差预警、流水筛选、4 页档案页眉与无溢出）
- **截图目检**：`.autotest/screenshots/v67-livelihood.png`、`v67-finance-ledger.png`、`v67-fiscal-reconcile.png`、`v67-petition.png`、`v67-events.png`。
- **环境备注**：`CI=1 corepack pnpm exec expo start --web --host localhost --port 8081 --clear` 启动；CI 模式下改代码务必重启 Metro 并清缓存（`--clear`），否则命中旧 bundle 会导致 CDP 假失败。

---

## 三、未解决问题或风险 / 下一阶段优先事项

1. **预算基线口径（中）**：财政对账当前以「企业税收 − 贷款月供 − 在编行政经费」作为预算基线，贷款入账、投资拨付、专项施政支出属预算外专项，会触发偏差预警；后续可按「经常性预算 / 专项资本支出」分账呈现，降低误报。
2. **ArchiveHeader 覆盖度（中）**：目前已接入 12 页（tasks / calendar / departments / achievements / monthly-report / career-history / finance / fiscal / dept-detail / livelihood / petition-center / events），其余 36 页仍各自页头；建议按高频页面分批推广并补充打印样式。
3. **流水上限与归档（低）**：台账保留最近 120 条，超长存档早期流水会被裁剪；如需长期审计可另建年度归档表。
4. **lint warnings（低）**：剩余 43 条历史 warnings（未使用变量/导入等），可继续批量清理以达成 0 warning。
5. **建议下一阶段功能优先级**：
   - 将 6 套 CDP QA 接入 `.cnb.yml` CI 门禁（自动安装 Chromium 与 Noto CJK 字体、拉起 Expo Web），保证后续提交不回归。
   - 组织树扩展：副职/科员分层展示、空缺一键补员交互反馈、干部任免调整。
   - 财政对账细化：经常性预算与专项支出分类、月度收支对账表导出、预算执行偏差历史趋势。
   - 高层级（Lv12+）部委 / 国家中枢页面深度交互 QA，以及存档导入/导出的异常边界测试。
