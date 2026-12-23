# 工作交接日志 (worklog.md)

> 项目：人民公仆模拟器（ young.game/official-career-simulator ）
> 本轮：Issue #1 — CDP 深度 QA、归档修复与真实治理采样（v63）
> 更新时间：2026-12-23

---

## 一、项目当前状态描述 / 判断

- **技术栈**：Expo 55 + Expo Router 55 + React Native Web 0.83 + NativeWind 4，纯本地 localStorage 存档（`GAME_LOCAL_DB_V1`），无后端依赖。48 个路由页面、15 级晋升体系。
- **上轮基线（v62）**：已修复 `/recruit` Hook 顺序崩溃、满意度雷达图浅色不可见；上线「政务速览」、\(MetricTrend\)、民情热榜与 `DetailDecor` / `NavCard` 细节；`tsc` 与 `lint` 通过，48 路由低阶 + Lv15 高阶 0 错误。
- **本轮起点判断**：v62 记录的风险基本可控（静态扫描出的「Hook 在 `if (!save) return` 之后」经逐页核验，均位于客户端组件顶层 early return 之前，当前无实际 Hook 顺序风险）。但本轮用 Linux Chromium + CDP 做真实交互 QA 后发现 **3 个明确缺陷**：
  1. 主页「综合执政评估」出现 `115 / 100` 越界值（加权前未归一）；
  2. 政务日历的「事件 / 履历 / 信访」筛选长期 0 条（处置与考核未写入对应归档表），任务时间轴误用截止日显示「第 750 天」；
  3. `.autotest/cdp.mjs` 硬编码 Windows Edge 路径，Linux 环境无法直接跑既有的 QA 套件。
- 因此本轮先修 bug，再在稳定基线上推进「真实历史采样 + 样式细节深化」。

---

## 二、当前目标 / 已完成的修改 / 验证结果

### 2.1 本轮目标
1. 核对 `worklog.md`、`CHANGELOG.md`、`.autotest/` 报告与 `tsc/lint` 状态，拆解详细 todo。
2. 使用真实 Chromium CDP 完成建档、时间推进、存档完整性、48 路由巡检、深度交互 QA 与截图目检。
3. 优先修复发现的 bug、报错、数据异常与 QA 问题。
4. 在稳定基线上自主推进新功能与样式细节深化。
5. 同步更新 `CHANGELOG.md`、`worklog.md` 与 CDP 测试证据。

### 2.2 已修复的 Bug
- **`src/components/ExecutiveBrief.tsx`（P1 数据溢出）**：三项加权时政绩/任期未按 100 归一，超额政绩导致总分 115/100。改为 `meritScore`、`tenureScore` 各自 clamp 到 0~100 后再 `0.45 / 0.25 / 0.30` 加权，色阶阈值调整为 75 / 45，并显式标注权重。
- **政务日历归档缺口（P1 功能缺陷）**：
  - `src/db/gameApi.ts` 新增统一归档入口 `archiveCalendarEntry(table, row)`；
  - `src/app/(app)/petition-center.tsx`：普通信访与群体性事件处置后写入 `petition_events`；
  - `src/ctx/GameContext.tsx`：月度施政纪要与年度考核评定写入 `career_records`；
  - `src/app/(app)/calendar.tsx`：兼容 `career_records` 任期字段，任务时间轴按 `created_day` 定位并保留 `deadlineDay` 用于临期任务排序。
- **`.autotest/cdp.mjs`（P1 测试基础设施）**：自动探测 Chromium/Chrome/Edge（支持 `CHROME_BIN` 覆盖），内置 `Runtime.exceptionThrown` / `console.error` 事件采集，`navigate` 兼容「部门不存在」等短文本空态页。

### 2.3 新增功能与细节样式
- **真实治理历史采样（替代伪随机走势）**：
  - `src/types/game.ts`：`PlayerSave.governanceHistory: GovernanceHistoryPoint[]`（day / gdp / livelihood / ecology / business / satisfaction）；
  - `src/db/gameApi.ts`：建档写入 day=0 初始点，`rowToPlayerSave` 与 `updateSave` 支持读写，限量 36 期；
  - `src/ctx/GameContext.tsx`：每月推进追加一次真实月度采样；
  - 主页顶栏「城市趋势」、城市运营面板「城市综合走势」、满意度页四维度走势改为优先读取真实采样，不足 2 期时回退占位曲线。
- **样式与细节深化**：
  - `src/components/DetailDecor.tsx` 新增 `DossierCode`（公文文号 + 密级角标，支持 `dark`）与 `BenchmarkBar`（带目标刻度与达标印章的对照条）；
  - `ExecutiveBrief`：抬头文号条、权重说明、任期政绩目标 / 年限双对照条；
  - `MetricTrend` 支持 `dark` 深色面板（网格、末点、起止标签适配）；主页城市运营面板新增真实月度走势卡（首期→本期变化 + 民情详情直达）；
  - 满意度页：深色页眉文号、民情热榜进度条与「重点督办 / 持续关注 / 保持巩固」分级标签、市民评价「达标维度 / 预警维度 / 民调期数」三格统计。
- **常态化 CDP 脚本**：
  - `.autotest/round-qa/smoke-all.mjs`：建档 → 时间推进 → 存档完整性 → 真实历史采样 → 48 路由巡检 → 全局错误；
  - `.autotest/round-qa/deep-qa.mjs`：月度履历 / 突发事件 / 信访归档与日历筛选联动；
  - `.autotest/round-qa/regression-report.md`、`smoke-results.json`、`deep-qa-results.json`。
- **`CHANGELOG.md`**：新增 `[v63]` 条目。

### 2.4 验证结果
- `corepack pnpm exec tsc --noEmit`：通过（0 error）。
- `corepack pnpm lint`：0 error（50 warnings 为历史遗留未使用变量/导入）。
- **Chromium CDP 冒烟**（`smoke-all.mjs`）：6/6 PASS，48 路由 0 崩溃 / 0 横向溢出 / 0 运行时错误，真实历史采样落库。
- **Chromium CDP 深度 QA**（`deep-qa.mjs`）：7/7 PASS，月度履历、突发事件、信访归档与日历「履历 / 事件」筛选全部联动，0 运行时错误。
- **截图目检**：主页政务速览与城市走势、满意度仪表盘、政务日历（`final-home.png` / `final-satisfaction.png` / `final-calendar.png` 于 `/tmp`，文号深底配色已修正）。

### 2.5 环境备注
- 本机无浏览器，已安装 `chromium` 与 `fonts-noto-cjk`。启动：`corepack pnpm install --frozen-lockfile --config.strict-dep-builds=false` 后 `corepack pnpm exec expo start --web --host localhost --port 8081`。
- **重要**：Expo/Metro 在 CI 模式下修改文件不会自动刷新已打包的 web bundle，改代码后需重启 Metro（否则 CDP 测到旧 bundle）。
- 运行 QA：`node .autotest/round-qa/smoke-all.mjs` 与 `node .autotest/round-qa/deep-qa.mjs`（需先启动 Web）。

---

## 三、未解决问题或风险 / 下一阶段优先事项

1. **lint warnings（低）**：50 条历史 warnings（未使用变量/导入、空文件 `src/db/supabase.ts` 等），可批量清理以达成 0 warning。
2. **依赖版本提示（低）**：Expo 55 提示部分依赖落后小版本（如 `expo-router@55.0.5` vs `~55.0.18`），当前构建与运行正常，暂不升级以免引入回归。
3. **历史存档兼容（低）**：旧存档无 `governanceHistory`，首次推进前趋势仍走占位曲线；如需立即展示真实走势，可在导入/迁移时按当前城市指数补一个基线点。
4. **建议下一阶段功能优先级**：
   - 把 `smoke-all.mjs` 与 `deep-qa.mjs` 接入 `.cnb.yml` CI 门禁（自动拉起 Chromium 与 Expo Web）。
   - 成就徽章墙解锁反馈动画与「干部人事」可视化组织树（延续 v62 建议）。
   - 高层级（Lv12+）部委 / 国家中枢页面的交互深度 QA（本轮仅做低阶全路由冒烟，v62 曾做过高阶无崩溃巡检）。
   - 继续深化公文式视觉细节：页眉水印、档案骑缝章、表格斑马纹与打印样式。
