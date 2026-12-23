# 工作交接日志 (worklog.md)

> 项目：人民公仆模拟器（ young.game/official-career-simulator ）
> 本轮：Issue #1 — 第 5 轮 CDP 数据一致性 QA 修复、成就时间线与档案页眉推广（v65）
> 更新时间：2026-12-24

---

## 一、项目当前状态描述 / 判断

- **技术栈**：Expo 55 + Expo Router 55 + React Native Web 0.83 + NativeWind 4，纯本地 localStorage 存档（`GAME_LOCAL_DB_V1`），无后端依赖。48 个路由页面、15 级晋升体系、50 枚成就。
- **上轮基线（v64）**：`tsc` 与 `lint` 通过；`smoke-all` 6/6、`deep-qa` 7/7、`feature-qa` 14/14 PASS；日历倒计时、真实历史采样、成就自动授予、组织树与公文式页眉已上线。
- **本轮环境**：工作区无 `node_modules` 与 Chromium，已安装 `chromium` + `fonts-noto-cjk` 并执行 `corepack pnpm install --frozen-lockfile --config.strict-dep-builds=false`；基线三套 CDP 套件全部通过。
- **深度 QA 发现的 4 个明确缺陷**（按「先修 bug」原则处理）：
  1. **金融台账与权威资金脱节**：`applyLoan` 同时写 `player_saves.fund_balance` 与 `city_finance.fund_balance`，`processFinanceMonth` 又用 `base.fundBalance` 覆盖月度结算，导致贷款 500 万后主账号 1000 万 / 台账 500 万，且月供被下月税收覆盖；`debtTotal` 逐月按 `monthlyPay` 递减而非按活跃贷款本金，与贷款明细不符。
  2. **重复建档残留旧存档**：`getOrCreateSave` 按 `created_at` 取最新一条后直接返回，本地单用户下若曾产生多条 `player_saves`，旧行永不清理，存在加载错档风险。
  3. **部门「在编人数」口径错误**：`getDeptStaffCounts` 统计所有 `is_appointed=true` 的下属（含正职、副职、科员），与 `fillDeptStaff` 的「科员 2~4 人」口径不一致，组织树与部门列表一度显示 `在编 14/N`。
  4. **数据一致性复核**：`processFinanceMonth` 扣款后需要把权威余额回传给 `GameContext` 月度结算，避免重复以 `base.fundBalance` 覆盖。

---

## 二、当前目标 / 已完成的修改 / 验证结果

### 2.1 本轮目标
1. 核对 `worklog.md`、`CHANGELOG.md`、`.autotest/` 报告与 `tsc/lint`，拆解详细 todo。
2. 用真实 Chromium CDP 运行既有三套套件 + 长周期交互、多分支资金/档案管理测试，定位缺陷。
3. 优先修复数据一致性、存档唯一性与部门编制口径问题。
4. 在稳定基线上推进新需求：成就稀有度筛选与授勋时间线、公文式档案页眉推广至工作报告/仕途履历。
5. 新增 v65 专项 CDP QA 脚本并更新 `CHANGELOG.md`、`worklog.md`。

### 2.2 已修复的 Bug
- **`src/db/gameApi.ts` / `src/ctx/GameContext.tsx`（P1 金融账本双写与债务口径）**：
  - `getOrCreateFinance` 以 `player_saves.fund_balance` 为唯一权威余额，读取/创建时自动同步 `city_finance.fund_balance` 与 `debt_total`（活跃贷款本金之和）。
  - `applyLoan` 仅维护金融明细与活跃本金债务，资金余额统一由调用方 `updateGameSave` 写入 `player_saves`。
  - `processFinanceMonth` 从权威余额扣月供，返回 `fundBalanceAfter`，`GameContext` 月度结算以该值叠加税收与部门收益，消除覆盖；`debtTotal` 由活跃贷款本金派生，不再随月供递减成错误值。
- **`src/db/gameApi.ts`（P2 重复存档清理）**：`getOrCreateSave` 选中最新存档后清理同用户其余 `player_saves` 行（含关联数据），保证本地单用户仅存一份档案。
- **`src/db/gameApi.ts`（P2 部门编制口径）**：`getDeptStaffCounts` 增加 `dept_position='staff'` 过滤，组织树与部门列表的在编人数仅统计科员/科长，与 `fillDeptStaff` 口径一致。

### 2.3 新增功能与细节样式
- **成就徽章墙扩展（`src/app/(app)/achievements.tsx`）**：
  - 稀有度筛选（全部 / 普通 / 稀有 / 史诗 / 传说），与类别、仅看已解锁组合生效。
  - 「授勋时间线」视图：按获得时间倒序展示授勋记录、获得天数与成就描述；徽章卡片与详情弹窗显示「授勋于第 N 天」，未解锁卡片显示统一「未解锁」提示。
- **公文式 `ArchiveHeader` 推广**：`src/app/(app)/monthly-report.tsx`（政报文号 + 述职档案印章 +  watermark + 三标签导航保持）与 `src/app/(app)/career-history.tsx`（履档文号 + 机要密级 + 干部履历印章 + 水印），累计接入 6 个核心页面。
- **常态化 QA 脚本**：`.autotest/round-qa/v65-qa.mjs` 与 `v65-qa-results.json`（16 项专项校验）。
- **`CHANGELOG.md`**：新增 `[v65]` 条目。

### 2.4 验证结果
- `corepack pnpm exec tsc --noEmit`：通过（0 error）。
- `corepack pnpm lint`：0 error（45 warnings，与 v64 持平；本轮新增代码未引入新 warning）。
- **CDP smoke-all**：6/6 PASS（48 路由 0 崩溃 / 横向溢出、0 运行时错误、真实历史采样落库）。
- **CDP deep-qa**：7/7 PASS（月度履历、突发事件、信访归档与日历筛选联动）。
- **CDP feature-qa**：14/14 PASS（日历无负数倒计时、组织树、真实采样、成就自动授予、徽章详情与筛选）。
- **CDP v65-qa**：16/16 PASS（单存档唯一性、贷款/月供后资金与台账一致、债务按活跃本金、组织树在编人数仅统计科员、成就授勋日期/稀有度筛选/时间线、工作报告与仕途履历档案页眉、无横向溢出、0 运行时错误）。
- **截图目检**：成就徽章墙、工作报告与述职、仕途履历、组织树（`/tmp/v65-*.png`）。
- **环境备注**：`CI=1 corepack pnpm exec expo start --web --host localhost --port 8081 --clear` 启动；CI 模式下改代码需重启 Metro 并清缓存（`--clear`），否则可能命中旧 bundle。

---

## 三、未解决问题或风险 / 下一阶段优先事项

1. **lint warnings（低）**：剩余 45 条历史 warnings（未使用变量/导入等），可继续批量清理以达成 0 warning。
2. **`ArchiveHeader` 覆盖度（中）**：目前接入 6 页（tasks / calendar / departments / achievements / monthly-report / career-history），其余 42 页仍使用各自页头；建议分批统一，并补充打印样式与表格斑马纹。
3. **存档导入/导出与删档重来边界（中）**：`deleteSave` 仅清理部分关联表，若从 UI 触发「删档重来」应复用 `clearLocalSave()`；本轮已修复 `getOrCreateSave` 的重复行自愈，但建议下一阶段补齐全表清理并做 CDP 专项验证。
4. **成就触发随机性（低）**：城市四维增长受随机事件影响，部分成就（如民生 ≥70）达成时间存在波动；v65 QA 对时间线采用注入已授勋记录做确定性验证。
5. **建议下一阶段功能优先级**：
   - 将 `smoke-all` / `deep-qa` / `feature-qa` / `v65-qa` 接入 `.cnb.yml` CI 门禁（自动安装 Chromium 与 Noto CJK 字体、拉起 Expo Web）。
   - 组织树扩展：副职/科员分层展示、空缺一键补员交互反馈、干部任免调整。
   - 成就系统扩展：按稀有度展示进度条、成就关联政绩/解锁奖励。
   - 高层级（Lv12+）部委 / 国家中枢页面深度交互 QA，以及金融投资到期收益的端到端验证。
