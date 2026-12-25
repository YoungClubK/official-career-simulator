# 人民公仆模拟器（official-career-simulator）

一款基于 Expo / React Native 的本地存档公务员晋升策略模拟游戏。玩家从「乡镇科员」公考上岸起步，通过处理政务、经营城市、任免下属与应对突发事件积累政绩，沿 15 级职级体系一路晋升至最高层；同时兼顾家庭生活与子女培养。

界面采用「体制内案牍风」：档案纸白底色、权威印泥红主色、公文式页眉与印章，配合 NativeWind 4 实现 Web 与移动端统一风格。

## 核心能力

- **15 级晋升体系**：从乡镇科员到国务院总理、总书记/国家主席/军委主席，含政绩与任期门槛、年度考核与晋升申请。
- **城市治理**：GDP、民生、生态、营商环境四维城市指数，月度/年度结算、城市趋势采样、建设项目与辖区投资。
- **政务与事件**：上司任务、突发事件、信访处置中心、政治/行政施政行动、政务日历与档案归档。
- **人事与组织**：下属任命/考核/调动、部门组织树、干部人事与招聘、秘书与新任公务员选拔、派系关系。
- **财政与民生**：城市财政台账、贷款与投资、民生投入、企业列表、民意调查与满意度仪表盘。
- **高层玩法**：部委、副总理、总理办公室、国家中枢、军事与科技、纪检与反腐专项行动、政策研究院。
- **生活与记录**：婚姻与子女成长、仕途履历、政绩丰碑、成就徽章墙（稀有度筛选与授勋时间线）、更新日志与游戏内 Wiki。
- **新手引导**：分步教程与提示气泡，可在开局跳过。

## 技术栈

- Expo 55 / Expo Router 55 / React Native 0.83 / React 19 / TypeScript 5.9
- NativeWind 4 + Tailwind CSS 3 + `@rn-primitives` 组件原语
- 本地存档：`src/lib/localDb.ts` 以 `localStorage` 模拟 Supabase QueryBuilder，持久化键 `GAME_LOCAL_DB_V1`；App 端通过 `expo-sqlite/localStorage/install` 提供兼容层。**无需后端或环境变量**。

## 安装与运行

需要 Node.js 与 pnpm（仓库使用 `corepack` 管理包管理器）。

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm start          # 启动 Expo Dev Server，按提示在 iOS / Android / Web 打开
corepack pnpm web            # 直接启动 Web 版
corepack pnpm android        # 启动 Android
corepack pnpm ios            # 启动 iOS（需 macOS）
corepack pnpm lint           # oxlint + biome lint + tsc --noEmit
```

首次进入会跳转建档页，填写姓名后即可开始仕途；游戏进度保存在当前设备的本地存储中，清除浏览器/应用数据会重置存档。

> pnpm 12 默认拦截依赖的 postinstall 脚本，仓库已在 `pnpm-workspace.yaml` 的 `allowBuilds` / `onlyBuiltDependencies` 中放行
> `@sentry/cli`、`esbuild`、`unrs-resolver` 等必需构建项；若仍报 `ERR_PNPM_IGNORED_BUILDS`，执行一次 `pnpm approve-builds --all`。
> 老版本 pnpm 可加 `--config.strict-dep-builds=false`。

## 部署

完整教程见 **[docs/deploy.md](./docs/deploy.md)**，含 Web 静态部署（Nginx / Caddy / Apache / Docker / 静态托管平台）、
子路径部署、CNB 云原生构建自动部署、原生 App 打包与上线自检。

最短路径（Web 静态站点）：

```bash
pnpm install --frozen-lockfile
CI=1 pnpm exec expo export -p web        # 产物输出到 dist/
```

`dist/` 是纯静态单页应用产物，丢到任意 HTTP 服务器即可；**服务器需配置 SPA 回退**（未命中路径回退到 `index.html`），
上线后用 `node .autotest/round-qa/smoke-all.mjs <你的站点地址>` 跑一遍全路由冒烟校验。

## 目录结构

```text
app.json                  Expo 应用配置（名称、图标、插件、路由根目录）
src/
  app/                    Expo Router 页面（(app)/ 下为游戏主页面）
  components/             通用 UI 组件与 ui/ 原语封装
  ctx/                    GameContext（存档与全局状态）、TutorialContext
  db/                     gameApi.ts 业务数据层、tutorialApi.ts、supabase 兼容导出
  lib/                    localDb.ts 本地存档层、eventTemplates.ts 事件模板、主题与工具
  types/game.ts           职级、城市池、存档与游戏核心类型
docs/deploy.md            部署教程（Web / Docker / CNB / 原生 App）
docs/prd.md               产品设计需求文档
CHANGELOG.md              版本更新日志
worklog.md                开发交接日志
.autotest/                CDP 自动化冒烟、功能与视觉 QA 脚本及报告
```

## 自动化测试

`.autotest/` 内含基于 Chromium CDP 的 Web 端 QA 脚本。先启动 Web 服务（`CI=1 corepack pnpm exec expo start --web --host localhost --port 8081 --clear`），再执行，例如：

```bash
node .autotest/round-qa/smoke-all.mjs http://localhost:8081
node .autotest/round-qa/deep-qa.mjs http://localhost:8081
node .autotest/round-qa/feature-qa.mjs http://localhost:8081
node .autotest/round-qa/v65-qa.mjs http://localhost:8081
node .autotest/round-qa/v66-qa.mjs http://localhost:8081
node .autotest/round-qa/v67-qa.mjs http://localhost:8081
```

测试结果与截图保存在 `.autotest/round-qa/` 与 `.autotest/screenshots/`。

## 许可

本项目采用 [MIT](./LICENSE) 许可证。
