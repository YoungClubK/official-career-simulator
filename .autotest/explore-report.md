# Phase 1 运行时探索报告 — 人民公仆模拟器

- 探索员：小探
- 时间：2026-12-23
- 方式：真实游戏实例运行时探索（Edge headless + CDP），非源码静态推断
- 平台：Expo Web（http://localhost:8081）
- 技术方案：Node 22 原生 WebSocket + Edge CDP（`--headless=new --remote-debugging-port=9336`），零第三方依赖
- 可复现脚本：`.autotest/explore.mjs`

## 一、概览

| 指标 | 数值 |
|---|---|
| 游戏类型 | 官场 / 职业生涯模拟 |
| 探索场景数 | **14**（角色创建 1 + 主页 1 + 功能页 12） |
| 主页功能入口(NavCard) | **32** 个可见入口（源码共 45 个 label，含锁定态/重复） |
| 实际进入功能页 | **12** 个，全部成功 |
| 基线截图 | **14** 张（见 `screenshots/`） |
| 异常 | **0** |

## 二、场景清单

| # | 场景 | 路由 | 截图 |
|---|---|---|---|
| 1 | 角色创建 | `/character-create` | `01_character-create.png` |
| 2 | 主页 | `/home` | `02_home.png` |
| 3 | 上司任务 | `/tasks` | `03_01_tasks.png` |
| 4 | 突发事件 | `/events` | `03_02_events.png` |
| 5 | 信访处置 | `/petition-center` | `03_03_petition-center.png` |
| 6 | 施政行动 | `/governance-actions` | `03_04_governance-actions.png` |
| 7 | 下属管理 | `/subordinates` | `03_05_subordinates.png` |
| 8 | 职能管理 | `/departments` | `03_06_departments.png` |
| 9 | 城市财政 | `/fiscal` | `03_07_fiscal.png` |
| 10 | 派系关系 | `/factions` | `03_08_factions.png` |
| 11 | 晋升申请 | `/promotion` | `03_09_promotion.png` |
| 12 | 仕途履历 | `/career-history` | `03_10_career-history.png` |
| 13 | 家庭生活 | `/family` | `03_11_family.png` |
| 14 | 游戏百科 | `/wiki` | `03_12_wiki.png` |

## 三、关键发现

### 1. 角色创建（首次进入）
- 存档为空时，`/` 自动重定向到 `/character-create`。
- 表单字段：姓名（必填，maxLength=6）、性别（男/女）、头像（9 个 emoji）、入职年龄（18–25 岁）、毕业院校（985/211/普通本科/大专，带能力加成）。
- 提交按钮文本：`确认建档，开始仕途`；提交后 `router.replace('/home')`。
- 运行时验证：填入「测试官员」→ 点击提交 → 成功进入主页（body 出现「日常政务」）。

### 2. 主页结构
- 顶栏数值区：政绩、资金、道德、上司、任期进度条、政绩进度条。
- 城市运营面板：城市趋势（GDP/民生/生态/营商）、干部档案、考核、直属上司。
- 时间推进控件：显示当前日期（2020年1月1日），含「4项待办」提示。
- 功能入口按分组：日常政务 / 干部管理 / 城市建设 / 政治生态 / 高层特权 / 个人发展 / 更多功能。
- 部分入口带 `locked` 态（按 `rankLevel` 解锁，如专属秘书 Lv5、领导班子 Lv3、城市金融 Lv4），这些不渲染为可点击入口。

### 3. 路由映射（主页 NavCard）
完整 32 个可见入口的 label→route 映射已写入 `game-map.json` 的 `home.navCards`。示例：
- 上司任务→tasks、突发事件→events、信访处置→petition-center、施政行动→governance-actions
- 下属管理/管辖部门→subordinates、职能管理→departments、招募干部→recruit、交流干部→exchange-officer
- 城市财政→fiscal、城市金融→finance、派系关系→factions、反腐行动→anti-corruption
- 晋升申请→promotion、仕途履历→career-history、家庭生活→family、游戏百科→wiki 等。

### 4. 场景跳转关系
```
/  →  /character-create  →  /home
/home  →  { tasks, events, petition-center, governance-actions, subordinates,
            departments, fiscal, factions, promotion, career-history, family, wiki }
```
（完整 12 条主页出边见 `game-map.json` 的 `scene_graph`）

## 四、异常与说明

- **0 个功能异常**：12 个代表页面全部成功进入，路由跳转正常，无超时/报错。
- **入口计数说明**：源码共 45 个 label，运行时命中 32 个；差异来自锁定态卡片（未解锁不渲染为可点击）与重复 label（如「国家中枢」「副总理」「工作报告/述职报告」共用路由），属正常设计，非缺陷。
- **actions 采集方式**：react-native-web 的 Pressable 不渲染为 `role=button`，故 `actions` 采用页面可见文本行提取（功能标签/按钮文案），足以支撑后续脚本生成的文本匹配定位。
- **存档持久化**：首次建档后存档写入服务端，profile 清空也不会重置；后续脚本可直接访问 `/home`，无需重复建档。

## 五、产出物

- `.autotest/game-map.json` — 14 场景地图（scenes / scene_graph / home.navCards / anomalies）
- `.autotest/explore-report.md` — 本报告
- `.autotest/explore.mjs` — 可复现的 CDP 探索脚本
- `.autotest/screenshots/` — 14 张基线截图
