// Phase 4 视觉回归测试脚本（视觉测试成员「小视」）
// ------------------------------------------------------------------
// 【重要】本脚本需串行独占游戏实例后执行。执行前请确认小验的功能测试已结束、
// 没有其它 Edge 进程占用 .autotest/profile/。本阶段只写脚本，不要运行。
//
// 基于 Phase 1 的 cdp.mjs 封装（复用其 sleep）与 explore.mjs 的 CDP 连接模式，
// 复用已建档的 .autotest/profile/ 直接进入主页，不重建角色。
//
// 功能：
//   1. 对 game-map.json 中的 13 个场景重新截图 -> .autotest/visual-current/
//   2. 纯 Node 对比基线截图与当前截图的字节大小差异（>30% 标记可疑）
//   3. Runtime.evaluate 读取当前 innerText，与 keyElements 比对算文本保留率
//   4. Runtime.evaluate 检查 document.documentElement.scrollWidth <= window.innerWidth（横向溢出）
//   5. 关键文本校验：每场景至少 3 个 keyElements 命中
//   6. 输出 .autotest/visual-results.json
// 运行：node .autotest/visual-test.mjs
// ------------------------------------------------------------------

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import { sleep } from './cdp.mjs'; // 复用 CDP 封装的 sleep（无第三方依赖）

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE = 'http://localhost:8081';
const PORT = 9338; // 与 explore(9336)/diag(9337) 区分，避免残留进程干扰
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const USER_DATA = path.join(__dirname, 'profile'); // 复用已建档 profile
const CURRENT_DIR = path.join(__dirname, 'visual-current');
const MAP_PATH = path.join(__dirname, 'game-map.json');
const RESULT_PATH = path.join(__dirname, 'visual-results.json');

// 判定阈值
const SIZE_DIFF_THRESHOLD = 0.30; // 截图字节大小差异 > 30% 标记可疑
const MIN_KEY_ELEMENTS = 3;       // 每场景至少 3 个 keyElements 命中
const RETENTION_WARN_THRESHOLD = 0.70; // 文本保留率低于此值标记可疑

const log = (...a) => console.log('[visual]', ...a);
mkdirSync(CURRENT_DIR, { recursive: true });

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

// 把函数序列化成可在页面里执行的表达式（与 explore.mjs 一致）
const expr = (fn, ...args) => `(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`;

async function main() {
  const map = JSON.parse(readFileSync(MAP_PATH, 'utf-8'));
  const scenes = Array.isArray(map.scenes) ? map.scenes : [];
  log('目标场景数=' + scenes.length, 'BASE=' + BASE);

  // 启动 Edge（复用已建档 profile，直接进主页）
  const edge = spawn(EDGE, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${USER_DATA}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-extensions',
    '--window-size=1280,2400', 'about:blank',
  ], { stdio: 'ignore' });
  log('Edge spawned pid=' + edge.pid);

  let targets = null;
  for (let i = 0; i < 80; i++) {
    try { targets = await getJson(`http://127.0.0.1:${PORT}/json/list`); } catch {}
    if (targets && targets.length) break;
    await sleep(250);
  }
  if (!targets || !targets.length) throw new Error('CDP endpoint not ready');
  const page = targets.find((t) => t.type === 'page') || targets[0];

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener('open', res, { once: true });
    ws.addEventListener('error', rej, { once: true });
  });

  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => {
      if (pending.has(id)) { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }
    }, 30000);
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    }
    return r.result?.value;
  };

  const waitBody = async (needle, timeout = 20000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const txt = await evaluate(`document.body ? document.body.innerText : ''`).catch(() => '');
      if (txt && (!needle || txt.includes(needle))) return txt;
      await sleep(300);
    }
    return await evaluate(`document.body ? document.body.innerText : ''`).catch(() => '');
  };

  // 截图参数与 Phase 1 基线保持一致：1280x900 视口 + captureBeyondViewport
  const capture = async (file) => {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    writeFileSync(path.join(CURRENT_DIR, file), Buffer.from(r.data, 'base64'));
  };

  // 点击主页 nav card（与 explore.mjs 相同的定位策略）
  const clickByText = (label) => evaluate(expr((t) => {
    const els = [...document.querySelectorAll('div,span,button,p,a')];
    const leaf = els.find((e) => e.children.length === 0 && (e.textContent || '').trim() === t);
    const m = leaf || els.find((e) => (e.textContent || '').trim() === t);
    if (!m) return { ok: false, reason: 'not found' };
    let clickEl = m, p = m;
    while (p && p !== document.body) {
      if (p.getAttribute && p.getAttribute('role') === 'button') { clickEl = p; break; }
      p = p.parentElement;
    }
    clickEl.click();
    return { ok: true, tag: clickEl.tagName };
  }, label));

  // 打开目标场景：先回主页，再点击 nav card（主页场景直接进入）
  const openScene = async (scene) => {
    // 一次性建档页：已建档存档无法复现，尝试直接导航，按特征文本判断是否可复现
    if (scene.route === '/character-create') {
      await send('Page.navigate', { url: BASE + '/character-create' });
      await sleep(1200);
      const txt = await evaluate(`document.body ? document.body.innerText : ''`).catch(() => '');
      if (txt.includes('确认建档') || txt.includes('干部履历登记表')) {
        return { ok: true, reason: '' };
      }
      return { ok: false, skip: true, reason: '一次性建档页，已有存档无法复现（基线截图保留）' };
    }
    await send('Page.navigate', { url: BASE + '/home' });
    await waitBody('日常政务', 20000);
    if (scene.route === '/home') return { ok: true, reason: '' };
    const before = await evaluate(`location.href`).catch(() => BASE + '/home');
    const clk = await clickByText(scene.name);
    if (!clk.ok) return { ok: false, reason: '入口未找到：' + scene.name };
    let after = before;
    for (let k = 0; k < 20; k++) {
      after = await evaluate(`location.href`).catch(() => before);
      if (after !== before) break;
      await sleep(200);
    }
    if (after === before) return { ok: false, reason: '点击后路由未变化：' + scene.name };
    await sleep(400); // 等待 React 渲染稳定
    await waitBody('', 8000);
    return { ok: true, reason: '' };
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 900, deviceScaleFactor: 1, mobile: false,
  });

  const results = [];
  try {
    for (const scene of scenes) {
      const entry = {
        name: scene.name,
        route: scene.route,
        status: 'pass',
        reasons: [],
      };
      const baseRel = scene.screenshot || '';
      const basePath = path.join(__dirname, baseRel);
      const fileName = path.basename(baseRel) || (scene.route.replace(/^\//, '') + '.png');
      const curRel = 'visual-current/' + fileName;
      const curPath = path.join(CURRENT_DIR, fileName);

      // --- 1) 打开场景并重新截图 ---
      let nav = { ok: false, reason: '未执行' };
      try {
        nav = await openScene(scene);
        if (nav.ok) await capture(fileName);
      } catch (e) {
        nav = { ok: false, reason: String(e?.message || e) };
      }
      entry.screenshot = nav.skip ? baseRel : curRel;
      entry.navigated = nav.ok;
      if (nav.skip) entry.reproducible = false;

      // --- 2) 截图字节大小对比 ---
      const baseSize = existsSync(basePath) ? statSync(basePath).size : 0;
      const curSize = existsSync(curPath) ? statSync(curPath).size : 0;
      const sizeDiff = baseSize > 0 ? Math.abs(curSize - baseSize) / baseSize : (curSize > 0 ? 1 : 0);
      const sizeSuspicious = sizeDiff > SIZE_DIFF_THRESHOLD;
      entry.baseSize = baseSize;
      entry.currentSize = curSize;
      entry.sizeDiff = Math.round(sizeDiff * 1000) / 1000;
      entry.sizeSuspicious = sizeSuspicious;

      // --- 3) 文本保留率 + 4) 布局溢出 + 5) 关键文本校验 ---
      let currentText = '';
      let layout = { scrollWidth: null, innerWidth: null, overflow: null };
      if (nav.ok) {
        try {
          const probe = await evaluate(`(() => ({
            text: document.body ? document.body.innerText : '',
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth
          }))()`);
          currentText = probe?.text || '';
          layout = {
            scrollWidth: probe?.scrollWidth ?? null,
            innerWidth: probe?.innerWidth ?? null,
            overflow: (probe?.scrollWidth ?? 0) > (probe?.innerWidth ?? 0),
          };
        } catch (e) {
          entry.reasons.push('DOM 探测失败：' + String(e?.message || e));
        }
      }

      const keyElements = Array.isArray(scene.keyElements) ? scene.keyElements : [];
      const lines = (currentText || '').split('\n').map((s) => s.trim()).filter(Boolean);
      const matched = keyElements.filter((k) => {
        const key = String(k).trim();
        if (!key) return false;
        return lines.some((l) => l === key || (key.length >= 2 && l.includes(key)));
      });
      const textRetention = keyElements.length ? matched.length / keyElements.length : 0;
      const keyTextOk = matched.length >= MIN_KEY_ELEMENTS;

      entry.textRetention = Math.round(textRetention * 1000) / 1000;
      entry.keyElementsTotal = keyElements.length;
      entry.keyElementsMatched = matched.length;
      entry.keyTextOk = keyTextOk;
      entry.overflow = layout.overflow;
      entry.layout = layout;

      // --- 综合判定：skip > fail > suspect > pass ---
      let status = 'pass';
      if (nav.skip) {
        status = 'skip';
        entry.reasons.push('跳过：' + nav.reason);
      } else {
        if (!nav.ok) { status = 'fail'; entry.reasons.push('场景打开失败：' + nav.reason); }
        if (!keyTextOk) { status = 'fail'; entry.reasons.push(`关键文本命中不足 ${MIN_KEY_ELEMENTS} 个（实际 ${matched.length}）`); }
        if (layout.overflow === true) { status = 'fail'; entry.reasons.push('存在横向溢出'); }
        if (sizeSuspicious) { status = status === 'fail' ? status : 'suspect'; entry.reasons.push(`截图大小差异 ${(sizeDiff * 100).toFixed(1)}% > 30%`); }
        if (textRetention < RETENTION_WARN_THRESHOLD) { status = status === 'fail' ? status : 'suspect'; entry.reasons.push(`文本保留率 ${(textRetention * 100).toFixed(1)}% 偏低`); }
      }
      if (status === 'pass' && entry.reasons.length === 0) entry.reasons.push('全部检查通过');
      entry.status = status;

      results.push(entry);
      log(`[${entry.status}] ${entry.name} retention=${(textRetention * 100).toFixed(1)}% overflow=${layout.overflow} sizeDiff=${(sizeDiff * 100).toFixed(1)}%`);
    }
  } finally {
    try { ws.close(); } catch {}
    try { edge.kill(); } catch {}
  }

  const count = (s) => results.filter((r) => r.status === s).length;
  const effective = results.filter((r) => r.status !== 'skip');
  const avgRet = effective.length
    ? effective.reduce((a, r) => a + (r.textRetention || 0), 0) / effective.length
    : 0;
  const summary = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE,
    totalScenes: results.length,
    passed: count('pass'),
    suspect: count('suspect'),
    failed: count('fail'),
    skipped: count('skip'),
    avgTextRetention: Math.round(avgRet * 1000) / 1000,
    overflowScenes: effective.filter((r) => r.overflow === true).map((r) => r.name),
    sizeSuspiciousScenes: effective.filter((r) => r.sizeSuspicious).map((r) => r.name),
    keyTextFailedScenes: effective.filter((r) => !r.keyTextOk).map((r) => r.name),
    thresholds: {
      sizeDiff: SIZE_DIFF_THRESHOLD,
      minKeyElements: MIN_KEY_ELEMENTS,
      retentionWarn: RETENTION_WARN_THRESHOLD,
    },
  };

  const output = { scenes: results, summary };
  writeFileSync(RESULT_PATH, JSON.stringify(output, null, 2), 'utf-8');
  log('已写出', RESULT_PATH, '场景=' + results.length, 'pass=' + summary.passed, 'suspect=' + summary.suspect, 'fail=' + summary.failed, 'skip=' + summary.skipped);
  console.log('\n===== 视觉回归汇总 =====');
  console.table(results.map((r) => ({
    场景: r.name, 状态: r.status, 文本保留率: r.textRetention,
    关键文本: `${r.keyElementsMatched}/${r.keyElementsTotal}`,
    横向溢出: r.overflow, 大小差异: r.sizeDiff,
  })));
}

main().catch((e) => { log('FATAL', e.stack || e); process.exit(1); });
