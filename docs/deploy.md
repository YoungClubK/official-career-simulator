# 部署教程

本项目是 **Expo / React Native 单仓库多端** 应用：一份代码同时产出 Web（静态站点）与 Android / iOS 原生应用。
存档走设备本地存储（`localStorage` / `expo-sqlite` 兼容层，键 `GAME_LOCAL_DB_V1`），**没有后端、没有数据库、不需要任何环境变量**，
所以部署只需要「把静态产物丢到任意 HTTP 服务器」或「把原生包打出来」。

> 下面所有命令都在仓库根目录执行。

## 0. 前置条件

| 项 | 要求 | 说明 |
|---|---|---|
| Node.js | `>= 20.19.4` | React Native 0.83 的 engines 下限；实测 Node 26 可正常构建 |
| pnpm | 建议 10+，仓库用 corepack 或全局装 | 仓库只有 `pnpm-lock.yaml`，**不要**用 `npm install` / `yarn` |
| 磁盘 | 约 2 GB | 依赖约 1027 个包 |
| 浏览器 | Chromium / Chrome / Edge | 仅跑 `.autotest/` CDP 冒烟时需要 |

```bash
corepack enable                        # 或 npm i -g pnpm
pnpm install --frozen-lockfile         # 安装依赖
pnpm lint                              # oxlint + biome + tsc --noEmit，提交前自查
```

### 依赖装不上的两个已知坑

- **`ERR_PNPM_IGNORED_BUILDS`**：pnpm 12 默认拦截依赖的 postinstall 脚本，会报
  `@sentry/cli` / `esbuild` / `unrs-resolver` 被忽略。仓库已在 `pnpm-workspace.yaml` 的
  `allowBuilds` 中放行这三个包，正常情况下无需再处理；
  若你的 pnpm 版本不认 `allowBuilds`，用 `pnpm approve-builds --all` 交互放行一次即可。
- **`esbuild: Failed to install correctly`**：就是上一条引发的连带错误（esbuild 二进制没下载）。
  放行后执行 `node node_modules/.pnpm/esbuild@*/node_modules/esbuild/install.js`，或直接重装依赖。
- **老版本 pnpm 报 ignored builds 终止安装**：加 `--config.strict-dep-builds=false`。旧版 pnpm 不读 `package.json` 的 `pnpm` 字段（overrides / patchedDependencies），
  目前仓库的 `overrides` 已由 pnpm 12 忽略，如遇相关行为差异属正常。

## 1. 本地开发（不部署）

```bash
pnpm start          # Expo Dev Server，按终端提示按 w / a / i 切换平台
pnpm web            # 直接跑 Web（默认 http://localhost:8081）
pnpm android        # 连真机或模拟器跑 Android
pnpm ios            # 仅在 macOS 可用
```

局域网真机调试：`pnpm start --tunnel`（需要外网），或用 `pnpm start --host lan` 后用 `exp://<本机IP>:8081` 打开。

首次进入会跳转建档页；存档只存在当前浏览器 / 设备的本地存储里，清数据即重开。

## 2. Web 静态部署（最常用）

### 2.1 构建产物

```bash
CI=1 pnpm exec expo export --platform web          # 产物输出到 dist/
# 等价写法：pnpm exec expo export -p web --output-dir dist --clear
```

产物结构（实测约 4.4 MB）：

```text
dist/
  index.html                    唯一入口 HTML
  favicon.ico  metadata.json
  _expo/static/js/web/entry-*.js
  _expo/static/css/web-*.css
  assets/...
```

**注意：本应用是单页应用（SPA），导出只生成一个 `index.html`。**
所有路由（`/home`、`/fiscal`、`/departments` 等 48 个）都靠前端路由处理，
服务器必须把未命中的路径回退到 `index.html`，否则直接访问 `/home` 会 404。

### 2.2 上线前本地自检

```bash
# 启动任一带 SPA 回退的静态服务器，例如：
pnpm dlx serve dist -s -l 8099      # -s = 单页应用模式

# 另开终端，对线上地址跑全路由冒烟（48 路由 + 建档 + 时间推进 + 存档完整性 + 0 运行时错误）
node .autotest/round-qa/smoke-all.mjs http://127.0.0.1:8099
```

`smoke-all` 需要 Chromium，找不到时用 `CHROME_BIN=/usr/local/bin/chromium` 指定。
其余套件（`deep-qa` / `feature-qa` / `v65-qa` …）同样接受 baseUrl 参数，见 README。

### 2.3 Nginx

```nginx
server {
  listen 80;
  server_name game.example.com;
  root /var/www/official-career-simulator/dist;
  index index.html;

  # SPA 回退：先找文件，再找目录，都没有则交给 index.html
  location / {
    try_files $uri $uri/ /index.html;
  }

  # 带 hash 的静态资源可长期强缓存
  location /_expo/static/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }

  # index.html 不缓存，保证发版后立刻生效
  location = /index.html {
    add_header Cache-Control "no-cache, must-revalidate";
  }

  gzip on;
  gzip_types text/css application/javascript application/json image/svg+xml;
  gzip_min_length 1024;
}
```

### 2.4 Caddy / Apache

```caddyfile
# Caddyfile
game.example.com {
  root * /var/www/official-career-simulator/dist
  try_files {path} /index.html
  file_server
  encode gzip zstd
}
```

```apache
# .htaccess（放在 dist/ 下）
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule . /index.html [L]
```

### 2.5 部署到子路径（如 `https://example.com/game/`）

在 `app.json` 的 `expo.experiments` 里加 `baseUrl`，再重新导出：

```json
{
  "expo": {
    "experiments": {
      "typedRoutes": false,
      "baseUrl": "/game"
    }
  }
}
```

导出后资源引用会变成 `/game/_expo/static/...`（已验证）。若子路径随环境变化，
可改在 `app.config.js` 里读环境变量注入。部署到根域名则保持现在的默认配置即可。

### 2.6 Docker 部署

镜像里只放静态产物，用 nginx 托管（多阶段构建，构建阶段与运行阶段分离）：

```dockerfile
# 构建阶段
FROM node:22-bookworm-slim AS build
RUN npm i -g pnpm@12
WORKDIR /app
COPY . .
RUN pnpm install --frozen-lockfile && CI=1 pnpm exec expo export -p web

# 运行阶段
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
# nginx 官方镜像默认没有 SPA 回退，必须替换默认站点配置
COPY deploy-nginx.conf /etc/nginx/conf.d/default.conf
```

```nginx
# deploy-nginx.conf
server {
  listen 80;
  root /usr/share/nginx/html;
  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

```bash
docker build -t official-career-simulator:latest .
docker run -d -p 8080:80 --name ocs official-career-simulator:latest
# 浏览器打开 http://localhost:8080
```

> 仓库当前**未内置** Dockerfile，需要时按上面的片段自建即可；
> 构建阶段务必让 `pnpm install` 的依赖 postinstall 能跑（见第 0 节）。

### 2.7 静态托管平台

本仓库是纯静态产物，任何支持「静态站点 + SPA 重写（rewrite to /index.html）」的托管平台都能直接用：
腾讯云 COS 静态网站托管、腾讯云 EdgeOne Pages、Vercel、Netlify、Cloudflare Pages、GitHub Pages。

共同要点：

- 构建命令：`pnpm install --frozen-lockfile && CI=1 pnpm exec expo export -p web`
- 输出目录：`dist`
- 回退规则：`/* → /index.html`（不同平台叫法不同，如 rewrite / redirects / fallback）
- 不需要任何环境变量、不需要数据库

`app.json` 里 `ios.bundleIdentifier` / `android.package` 目前是 `com.miaoda.appbochysnr083m`，
这是模板生成的值，正式发布前建议改成自己的反向域名（改完需重新构建）。

## 3. 用 CNB 云原生构建自动部署

仓库当前没有 `.cnb.yml`，需要自动化发布时可直接添加。两种常见玩法：

### 3.1 构建 + 推送到静态托管

```yaml title=".cnb.yml"
main:
  push:
    - name: build-web
      stages:
        - name: 安装依赖
          script: pnpm install --frozen-lockfile
        - name: 构建 Web 静态产物
          script: CI=1 pnpm exec expo export -p web
        - name: 上传 dist 到静态托管
          # 用你自己的上传步骤替换，例如 coscmd / rsync / 平台 CLI
          script: echo "upload dist/"
```

构建机镜像默认已含 node / pnpm；如需固定版本可用 `image: node:22-bullseye`。

### 3.2 带环境与审批的部署流程

CNB 提供 `.cnb/tag_deploy.yml` 定义部署环境（development / staging / production）、
权限控制、前置审批与自定义部署按钮，配合 `.cnb.yml` 里的 `tag_deploy.<环境名>` 事件流水线：

```yaml title=".cnb/tag_deploy.yml"
environments:
  - name: production
    description: 生产环境
    env:
      name: production
      tag_name: $CNB_BRANCH
    require:
      - approver:
          roles:
            - master
        title: 生产发布审批
```

```yaml title=".cnb.yml"
$:
  tag_deploy.production:
    - name: deploy-web
      stages:
        - name: 构建
          script: pnpm install --frozen-lockfile && CI=1 pnpm exec expo export -p web
        - name: 发布
          script: echo "publish dist/ to production"
```

字段细节（权限、`require`、`deploy` 按钮、重新构建限制）见官方文档
[自定义部署流程](https://docs.cnb.cool/zh/build/deploy.html) 与 [配置文件](https://docs.cnb.cool/zh/build/configuration.html)。

## 4. 原生 App 打包（Android / iOS）

Web 与 App 共用同一份代码，App 端额外需要原生工程。

```bash
# 生成原生工程（已实测 Android 可正常 prebuild）
CI=1 pnpm exec expo prebuild --platform android --no-install
# 之后可用本地 Android Studio / Gradle 打包
cd android && ./gradlew assembleRelease
```

- `prebuild` 会把 `package.json` 的 `android` / `ios` 脚本改写成 `expo run:*`，如不希望被改动，
  执行前先 `git stash` 或事后 `git checkout package.json`。
- `/android`、`/ios` 已在 `.gitignore` 中，属于生成物，不入库。
- 云打包推荐 **EAS Build**（需 Expo 账号，仓库暂未配置 `eas.json`）：

```bash
pnpm dlx eas-cli login
pnpm dlx eas-cli build -p android --profile production
```

- 应用图标 / 名称 / 包名在 `app.json` 中维护；`app.json` 的 `plugins` 已包含
  `expo-router`、`expo-sqlite`、`expo-font`、`expo-image` 等，改动后需重新 prebuild。

## 5. 可选环境变量

| 变量 | 用途 | 是否必需 |
|---|---|---|
| `EXPO_PUBLIC_SENTRY_DSN` | `src/app/_layout.tsx` 里 Sentry 上报地址 | 否。不配置时 `Sentry.init({ dsn: undefined })`，应用照常运行（本地不做任何上报） |
| `CI=1` | 让 expo 以 CI 模式构建（不进入交互、不提示安装） | 构建流水线里建议带上 |

仓库的 `.env` 只有注释说明「无需任何后端环境变量」，不要往里写密钥并提交。

## 6. 部署后常见问题

| 现象 | 原因 / 处理 |
|---|---|
| 直接访问 `/home` 返回 404 | 缺少 SPA 回退，见 2.3 Nginx `try_files` |
| 刷新后白屏 / 资源 404 | 子路径部署但没配 `baseUrl`，或配了 `baseUrl` 却部署在根域名 |
| 发版后还是旧界面 | `index.html` 被缓存。给 `index.html` 加 `no-cache`，`/_expo/static/` 长期缓存即可 |
| 改了代码构建结果没变 | Metro 缓存。重新导出时加 `--clear`（即 `expo export -p web --clear`） |
| 换域名后存档没了 | 正常：存档在浏览器 `localStorage`，按域名隔离；迁移需自行导出导入 `GAME_LOCAL_DB_V1` |
| 构建报 esbuild 相关错误 | 见第 0 节，放行依赖 postinstall 后重装 |
| 只想要接口/不要静态 HTML | `expo export -p web --api-only`（本项目纯前端，一般用不到） |

## 7. 参考

- [Expo 官方：Web 部署](https://docs.expo.dev/deploy/web/)
- [Expo 官方：静态渲染 / 导出](https://docs.expo.dev/router/reference/static-rendering/)
- [Expo 官方：EAS Build](https://docs.expo.dev/build/introduction/)
- [CNB 自定义部署流程](https://docs.cnb.cool/zh/build/deploy.html)
