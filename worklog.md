# 工作交接日志 (worklog.md)

> 项目：人民公仆模拟器（ young.game/official-career-simulator ）
> 本轮：Issue #1 — 第 6 轮 CDP 财政口径与金融闭环修复、资金流水台账与档案页眉推广（v66）
> 更新时间：2026-12-24

---

## 一、项目当前状态描述 / 判断

- **技术栈**：Expo 55 + Expo Router 55 + React Native Web 0.83 + NativeWind 4，纯本地 localStorage 存档（`GAME_LOCAL_DB_V1`），无后端依赖。48 个路由页面、15 级晋升体系、50 枚成就。
- **上轮基线（v65）**：`tsc` 与 `lint` 通过；`smoke-all` 6/6、`deep-qa` 7/7、`feature-qa` 14/14、`v65-qa` 16/16 PASS；金融主账号/台账双写与部门科员编制已修复，`ArchiveHeader` 覆盖 6 页。
- **本轮环境**：工作区无 `node_modules` 与 Chromium，已安装 `chromium` + `fonts-noto-cjk` 并执行 `corepack pnpm install --frozen-lockfile --config.strict-dep-builds=false`；基线四套 CDP 套件全部通过。
- **本轮深度 QA 发现的 4 个明确缺陷**（按「先修 bug」原则处理）：
  1. **财政汇总在编人数口径不一致**：`getFiscalSummary` 仍统计所有 `is_appointed=true` 的下属（含正副职），例如组织树显示 8 名科员时财政页显示 34 人，月度行政经费虚高 4 倍；与 v65 修复后的 `getDeptStaffCounts` 口径冲突。
  2. **投资集团成立当日失效**：`investGroupEstDay = 0`（第 0 天成立）被 `!finance.investGroupEstDay` 判为未成立，用户刚点「立即成立」后立刻又回到「成立城市投资集团」界面，无法启动任何招商项目。
  3. **投资拨付资金与权威余额脱节**：`startInvestment` 只检查/扣减 `city_finance.fund_balance`，未读写 `player_saves.fund_balance`，若主页资金与账本有差异会导致投资扣错账户或余额不更新。
  4. **投资到期收益未落账**：`processFinanceMonth` 仅加城市指数与政绩，从未向资金余额发放任何现金回报，资金概览展示的「预计盈利」与「年化盈利率」无法兑现；`deleteSave` 仅删 12 张表，重复建档自愈时会残留孤儿数据。

---

## 二、当前目标 / 已完成的修改 / 验证结果

### 2.1 本轮目标
1. 核对 `worklog.md`、`CHANGELOG.md`、`.autotest/` 报告与 `tsc/lint`，拆解详细 todo。
2. 用真实 Chromium CDP 跑既有四套套件 + 财政/金融专项长链路交互，定位缺陷。
3. 优先修复财政口径、投资集团成立态、投资授权与收益落账、删档全表清理。
4. 在稳定基线上推进新需求：资金流水台账、提前结清贷款、投资到期收益端到端、`ArchiveHeader` 推广至金融/财政/部门详情与细节样式深化。
5. 新增 v66 专项 CDP QA 脚本并更新 `CHANGELOG.md`、`regression-report.md`、`worklog.md`。

### 2.2 已修复的 Bug
- **`src/db/gameApi.ts`（P1 财政在编口径）**：`getFiscalSummary` 增加 `dept_position='staff'` 过滤，财政总览在编人数、月度行政经费与组织树/部门列表完全一致。
- **`src/app/(app)/finance.tsx`（P1 投资集团成立当日失效）**：`investGroupEstDay` 的五处判断由 falsy 改为 `== null` / `!= null`，第 0 天成立也能正确显示投资集团与项目列表。
- **`src/db/gameApi.ts`（P1 投资资金授权）**：`startInvestment` 以 `player_saves.fund_balance` 为权威余额校验与扣款，同时同步 `city_finance.fund_balance` 并写入资金流水。
- **`src/db/gameApi.ts` / `src/types/game.ts`（P2 投资收益与账本）**：`InvestmentRecord` 增加 `profit` 累计收益；`processFinanceMonth` 在途投资按月计提年化收益、到期一次性兑现城市指数加成与政绩并同步权威余额与流水；`getOrCreateFinance` 按活跃贷款本金双向同步 `debt_total`；`deleteSave` 扩展为全 22 张业务表清理。

### 2.3 新增功能与细节样式
- **城市金融（`src/app/(app)/finance.tsx`）**：
  - 接入 `ArchiveHeader`（金档文号 / 财政印鉴 / 金库水印 / 可用资金速览 / 骑缝装订点）。
  - 新增「资金流水台账」卡：贷款、月供、提前结清、投资拨付、投资收益均留痕（保留最近 60 条），展示日期、金额、记账后余额与留痕笔数印章。
  - 贷款还款计划新增「提前结清本金」按钮（自动判断余额是否充足，结清后债务清零）。
  - 在运投资新增 10 格进度刻度与累计收益；新增「已兑现投资」卡与累计收益印章。
- **城市财政总览（`src/app/(app)/fiscal.tsx`）**：接入 `ArchiveHeader`（财综文号 / 财政决算印章 / 月净现金流），`SectionCard` 增加金色竖条与页眉线，新增「财政稳健度」刻度与偿债覆盖率、在编口径说明。
- **部门详情（`src/app/(app)/dept-detail.tsx`）**：接入 `ArchiveHeader`（政部文号 / 在编人数印章 / 主官姓名 / 职掌水印），部门职能卡增加影响领域与编制文号条。
- **成就徽章墙与公共组件**：`ArchiveHeader` 增加骑缝装订点；成就完成度仪表新增四档稀有度进度条。

### 2.4 验证结果
- `corepack pnpm exec tsc --noEmit`：通过（0 error）。
- `corepack pnpm lint`：0 error（45 warnings，与 v65 持平；本轮新增代码未引入新 warning）。
- **CDP smoke-all**：6/6 PASS（48 路由 0 崩溃 / 横向溢出、0 运行时错误、真实历史采样落库）。
- **CDP deep-qa**：7/7 PASS（月度履历、突发事件、信访归档与日历筛选联动）。
- **CDP feature-qa**：14/14 PASS（日历无负数倒计时、组织树、真实采样、成就自动授予、徽章详情与筛选）。
- **CDP v65-qa**：16/16 PASS（单存档唯一性、贷款月供与台账一致、债务按活跃本金、组织树科员编制、成就时间线与档案页眉回归）。
- **CDP v66-qa**：14/14 PASS（金融/财政/部门详情档案页眉与无溢出、财政在编与组织树口径一致、贷款流水、提前结清后债务清零、投资拨付一致、投资到期收益兑现与落账、已兑现投资展示、0 运行时错误）。
- **截图目检**：城市金融概览与资金流水台账、城市财政总览、部门详情（派出所）、成就徽章墙（稀有度进度条）。
- **环境备注**：`CI=1 corepack pnpm exec expo start --web --host localhost --port 8081 --clear` 启动；CI 模式下改代码需重启 Metro 并清缓存（`--clear`），否则会命中旧 bundle，导致 CDP 验证假失败。

---

## 三、未解决问题或风险 / 下一阶段优先事项

1. **资金流水覆盖范围（中）**：目前流水记录贷款/月供/提前结清/投资拨付/收益；各部门施政行动（如发改委项目批复、教育局设备采购）直接改 `fund_balance`，尚未写入流水。建议扩展 `updateSave` 或提供 `recordFundChange` 统一记账入口。
2. **投资到期收益与预计盈利口径（低）**：`processFinanceMonth` 逐月按年化 1/12 计提，到期月按剩余期数一次性补齐，短期项目的实际到账与「预计盈利」可能有四舍五入差异；后续可改为按天精确计息并展示到账明细。
3. **ArchiveHeader 覆盖度（中）**：目前接入 9 页（tasks / calendar / departments / achievements / monthly-report / career-history / finance / fiscal / dept-detail），其余 39 页仍各自页头；建议分批推广并补充打印样式。
4. **lint warnings（低）**：剩余 45 条历史 warnings（未使用变量/导入等），可继续批量清理以达成 0 warning。
5. **建议下一阶段功能优先级**：
   - 将 `smoke-all` / `deep-qa` / `feature-qa` / `v65-qa` / `v66-qa` 接入 `.cnb.yml` CI 门禁（自动安装 Chromium 与 Noto CJK 字体、拉起 Expo Web）。
   - 组织树扩展：副职/科员分层展示、空缺一键补员交互反馈、干部任免调整。
   - 资金流水与财政总览联动：财政总览「资金流水」标签页、月度收支对账表、预算执行偏差预警。
   - 高层级（Lv12+）部委 / 国家中枢页面深度交互 QA，以及存档导入/导出的异常边界测试。
