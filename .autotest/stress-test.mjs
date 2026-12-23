// Phase 3 压力稳定性测试脚本（小压）
// 基于 Phase 1 的 cdp.mjs 封装模式：Node 22 原生 WebSocket + Edge CDP，无第三方依赖。
// 只写 .autotest/ 目录，不改业务代码。
//
// 重要：本脚本为「写好待执行」状态。执行前请确认游戏实例 http://localhost:8081 可用，
// 且无其他测试会话占用 CDP（本脚本使用独立端口 9337 与独立 profile-stress，避免与小验冲突）。
//
// 运行：node .autotest/stress-test.mjs
// 输出：.autotest/stress-results.json（{ tests, summary, errors }）+ .autotest/screenshots/stress_*.png
//
// 覆盖场景：
//   1) 高频时间推进：连续点击「手动推进」40 次，期间读取页面文本确认无崩溃/无卡死
//   2) 快速入口切换：主页与 8 个功能页往返 20 次，确认每次都能正常返回主页
//   3) 长时间运行：开启「▶ 自动」推进 30 秒，周期采样观察异常，结束后「⏸ 暂停」
//   4) 存档完整性：压力前后读取 GAME_LOCAL_DB_V1，校验 tables.player_saves 数组等结构
//   5) 运行时错误监控：全程监听 Runtime.exceptionThrown 与 console.error，统计数量

import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sleep } from './cdp.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = __dirname;
const SHOTS = path.join(OUT, 'screenshots');
mkdirSync(SHOTS, { recursive: true });

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = Number(process.env.STRESS_CDP_PORT || 9337); // 默认 9337，避开功能测试常用 9336
const BASE = process.env.STRESS_BASE_URL || 'http://localhost:8081';
const USER_DATA = path.join(OUT, 'profile-stress'); // 独立 profile，自带建档，绝不碰小验的 profile
const RESULT_PATH = path.join(OUT, 'stress-results.json');

// 可调参数（用环境变量覆盖，便于后续按需加压）
const ADVANCE_CLICKS = Number(process.env.STRESS_ADVANCE_CLICKS || 40); // 场景1：30-50 次
const ROUND_TRIPS = Number(process.env.STRESS_ROUND_TRIPS || 20);        // 场景2：往返次数
const AUTO_RUN_MS = Number(process.env.STRESS_AUTO_RUN_MS || 30000);     // 场景3：自动推进时长
const ADVANCE_INTERVAL_MS = 120;                                          // 每次点击后等待（让 async 推进完成）

// 8 个代表功能页（路由来自 Phase 1 game-map.json / explore-report.md）
const FEATURE_ROUTES = [
  ['上司任务', 'tasks'],
  ['突发事件', 'events'],
  ['信访处置', 'petition-center'],
  ['施政行动', 'governance-actions'],
  ['下属管理', 'subordinates'],
  ['城市财政', 'fiscal'],
  ['派系关系', 'factions'],
  ['仕途履历', 'career-history'],
];

const log = (...a) => console.log('[stress]', ...a);
const CRASH_PATTERN = /Application error|Something went wrong|Unhandled Runtime Error|Runtime Error/i;

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}
// ── CDP 连接：在 cdp.mjs 的 send/evaluate 模式基础上，增加事件监听（运行时错误监控） ──
function isPortInUse(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(true));
    srv.once('listening', () => srv.close(() => resolve(false)));
    srv.listen(port, '127.0.0.1');
  });
}

async function connect() {
  // 防止静默连到别的会话遗留的 Edge（端口被占用时新 Edge 无法绑定，CDP 会误连旧实例）
  if (await isPortInUse(PORT)) {
    throw new Error(`端口 ${PORT} 已被占用，请先清理遗留 Edge 进程后重跑，避免误连其他实例`);
  }
  const edge = spawn(EDGE, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${USER_DATA}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-extensions',
    '--window-size=1280,2400', 'about:blank',
  ], { stdio: 'ignore' });
  log('Edge spawned pid=' + edge.pid + ' port=' + PORT);

  let targets = null;
  for (let i = 0; i < 100; i++) {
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
  const runtimeErrors = []; // 全程累计的运行时错误

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
      return;
    }
    // ── 事件：运行时异常 ──
    if (msg.method === 'Runtime.exceptionThrown') {
      const p = msg.params || {};
      const d = p.exceptionDetails || {};
      runtimeErrors.push({
        source: 'exceptionThrown',
        text: d.exception?.description || d.text || 'unknown exception',
        url: d.url || '',
        line: typeof d.lineNumber === 'number' ? d.lineNumber + 1 : null,
        at: new Date().toISOString(),
      });
    }
    // ── 事件：console.error ──
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      const text = (msg.params.args || [])
        .map((a) => a.value ?? a.description ?? a.preview?.value ?? '')
        .join(' ')
        .trim();
      runtimeErrors.push({ source: 'console.error', text: text || '(empty console.error)', at: new Date().toISOString() });
    }
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }
    }, 30000);
  });

  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) {
      throw new Error('Runtime.evaluate: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    }
    return r.result?.value;
  };
  const expr = (fn, ...args) => `(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`;

  const bodyText = () => evaluate(`document.body ? document.body.innerText : ''`).catch(() => '');
  // React 重渲染瞬间 innerText 可能短暂为空；稳定读取会重试等待非空（避免误判崩溃/卡死）
  const bodyTextStable = async (minLen = 50, tries = 10, interval = 120) => {
    let last = '';
    for (let i = 0; i < tries; i++) {
      const t = await bodyText();
      if (t && t.length >= minLen) return t;
      if (t.length > last.length) last = t;
      await sleep(interval);
    }
    return last;
  };
  const waitForText = async (needle, timeout = 15000, interval = 250) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const t = await bodyText();
      if (t && (!needle || t.includes(needle))) return t;
      await sleep(interval);
    }
    return null;
  };
  const navigate = async (url) => { await send('Page.navigate', { url }); await sleep(250); };

  // 精确文本点击（react-native-web 无 role=button，取叶子文本节点并向上找可点击容器）
  const clickByText = (target) => evaluate(expr((t) => {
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
  }, target));

  // 短文本包含点击（用于「▶ 自动」「⏸ 暂停」「确定」等带 emoji/动态文本的按钮）
  const clickByContains = (target) => evaluate(expr((t) => {
    const els = [...document.querySelectorAll('div,span,button,p,a')];
    const cand = els.find((e) => {
      const s = (e.textContent || '').trim();
      return s.length <= 12 && s.includes(t);
    });
    if (!cand) return { ok: false, reason: 'not found' };
    let clickEl = cand, p = cand;
    while (p && p !== document.body) {
      if (p.getAttribute && p.getAttribute('role') === 'button') { clickEl = p; break; }
      p = p.parentElement;
    }
    clickEl.click();
    return { ok: true, tag: clickEl.tagName };
  }, target));

  // 弹窗遮挡时尝试关闭（推进/自动过程中可能弹出事件卡片）
  const dismissModal = async () => {
    for (const t of ['确定', '知道了', '关闭', '好的', '收下']) {
      const r = await clickByContains(t);
      if (r && r.ok) return true;
    }
    return false;
  };

  // 点击重试：推进/自动过程中 React 会短暂重渲染，按钮 DOM 临时不可用，等待后重试
  const clickByTextRetry = async (target, tries = 8, interval = 150) => {
    for (let i = 0; i < tries; i++) {
      const r = await clickByText(target).catch(() => ({ ok: false }));
      if (r && r.ok) return r;
      if (i === 2) await dismissModal();
      await sleep(interval);
    }
    return { ok: false, reason: 'not found after retries' };
  };
  const clickByContainsRetry = async (target, tries = 8, interval = 150) => {
    for (let i = 0; i < tries; i++) {
      const r = await clickByContains(target).catch(() => ({ ok: false }));
      if (r && r.ok) return r;
      await sleep(interval);
    }
    return { ok: false, reason: 'not found after retries' };
  };

  const screenshot = async (file) => {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(path.join(SHOTS, file), Buffer.from(r.data, 'base64'));
    return 'screenshots/' + file;
  };

  const close = () => {
    try { ws.close(); } catch {}
    try { edge.kill(); } catch {}
  };

  await send('Page.enable');
  await send('Runtime.enable'); // 开启后才会收到 exceptionThrown / consoleAPICalled

  return { send, evaluate, expr, bodyText, bodyTextStable, waitForText, navigate, clickByText, clickByTextRetry, clickByContains, clickByContainsRetry, dismissModal, screenshot, close, runtimeErrors, edge };
}

// ── 读取并校验存档：GAME_LOCAL_DB_V1 = { tables: { player_saves: [...] }, seq } ──
const readDbExpression = `(() => {
  try {
    const raw = localStorage.getItem('GAME_LOCAL_DB_V1');
    if (!raw) return { ok: false, reason: 'NO_RAW' };
    const o = JSON.parse(raw);
    const tables = o && o.tables;
    const saves = tables && tables.player_saves;
    const first = Array.isArray(saves) && saves[0] ? saves[0] : null;
    return {
      ok: true,
      bytes: raw.length,
      isObject: !!o && typeof o === 'object',
      tableNames: tables ? Object.keys(tables) : [],
      player_saves_isArray: Array.isArray(saves),
      saveCount: Array.isArray(saves) ? saves.length : -1,
      seq: o && o.seq,
      seqIsNumber: typeof (o && o.seq) === 'number',
      // 存档行是 snake_case（与 Supabase 表结构一致）：game_days / player_name / merit_points
      // 读取时由 rowToPlayerSave 才转成 camelCase，故此处必须读 snake_case
      sample: first ? {
        id: first.id,
        name: first.player_name ?? first.name ?? null,
        gameDays: first.game_days ?? first.gameDays ?? null,
        meritPoints: first.merit_points ?? first.meritPoints ?? null,
      } : null,
      hasBadNumber: /NaN|Infinity/.test(raw),
    };
  } catch (e) { return { ok: false, reason: String(e) }; }
})()`;

const readDb = (c) => c.evaluate(readDbExpression).catch((e) => ({ ok: false, reason: String(e) }));

function test(name, status, detail) {
  return { name, status, detail };
}

// 单个场景独立异常包裹：某场景意外抛错时不影响其余场景继续执行
function upsertTest(result, t) {
  const idx = result.tests.findIndex((x) => x.name === t.name);
  if (idx >= 0) result.tests[idx] = t;
  else result.tests.push(t);
}

async function safeTest(result, name, run) {
  try {
    upsertTest(result, await run());
  } catch (e) {
    upsertTest(result, test(name, 'fail', { message: String((e && e.stack) || e) }));
  }
}

// --only=高频时间推进,长时间运行：仅重跑指定场景，其余场景保留原结果
let ONLY = (() => {
  const arg = process.argv.find((a) => a.startsWith('--only='));
  return arg ? arg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean) : null;
})();
const shouldRun = (name) => !ONLY || ONLY.includes(name);

// ── 场景 1：高频时间推进 ──
async function testHighFrequencyAdvance(c) {
  const before = await readDb(c);
  let clicked = 0, notFound = 0, emptyReads = 0, crashed = false;
  const lengths = [];
  const t0 = Date.now();

  for (let i = 0; i < ADVANCE_CLICKS; i++) {
    const r = await c.clickByTextRetry('手动推进');
    if (r && r.ok) clicked++; else notFound++;
    await sleep(ADVANCE_INTERVAL_MS);

    const t = await c.bodyTextStable();
    lengths.push(t.length);
    if (t.length < 50) emptyReads++;
    if (CRASH_PATTERN.test(t)) crashed = true;
  }
  // localDb 合并写入 120ms + gameApi 防抖 600ms，留足落盘时间
  await sleep(900);

  const after = await readDb(c);
  const daysGained = (after.sample?.gameDays ?? 0) - (before.sample?.gameDays ?? 0);
  const minLen = lengths.length ? Math.min(...lengths) : 0;
  const maxLen = lengths.length ? Math.max(...lengths) : 0;
  const ok = notFound === 0 && emptyReads === 0 && !crashed && after.ok && after.player_saves_isArray && daysGained > 0;
  const detail = {
    clicks: ADVANCE_CLICKS, clicked, notFound, emptyReads, crashed,
    bodyLenMin: minLen, bodyLenMax: maxLen,
    gameDaysBefore: before.sample?.gameDays ?? null,
    gameDaysAfter: after.sample?.gameDays ?? null,
    daysGained,
    durationMs: Date.now() - t0,
    screenshot: await c.screenshot('stress_01_after_advance.png'),
  };
  return test('高频时间推进', ok ? 'pass' : 'fail', detail);
}

// ── 场景 2：快速入口切换（主页 ↔ 8 功能页，往返 20 次） ──
async function testRapidNavigation(c) {
  let okCount = 0, failCount = 0;
  const failures = [];
  const t0 = Date.now();

  for (let i = 0; i < ROUND_TRIPS; i++) {
    const [label, route] = FEATURE_ROUTES[i % FEATURE_ROUTES.length];
    await c.navigate(`${BASE}/${route}`);
    const featureText = await c.waitForText(null, 8000);
    if (!featureText || featureText.length < 30) {
      failCount++;
      failures.push(`第${i + 1}次：进入「${label}」失败（页面文本过短）`);
      continue;
    }
    await c.navigate(`${BASE}/home`);
    const homeText = await c.waitForText('日常政务', 8000);
    if (homeText && homeText.includes('日常政务')) okCount++;
    else {
      failCount++;
      failures.push(`第${i + 1}次：从「${label}」返回主页失败`);
    }
  }
  const ok = failCount === 0;
  const detail = {
    roundTrips: ROUND_TRIPS, okCount, failCount, failures,
    durationMs: Date.now() - t0,
    screenshot: await c.screenshot('stress_02_after_navigation.png'),
  };
  return test('快速入口切换', ok ? 'pass' : 'fail', detail);
}

// ── 场景 3：长时间运行（自动推进 30 秒） ──
async function testLongRun(c) {
  await c.navigate(`${BASE}/home`);
  await c.waitForText('日常政务', 12000);

  // 确保处于「自动」状态：若已有「⏸ 暂停」说明正在运行，先停掉再重开，保证计时起点干净
  let text = await c.bodyTextStable();
  if (text.includes('⏸ 暂停')) await c.clickByContainsRetry('⏸ 暂停');
  const autoBtn = await c.clickByContainsRetry('▶ 自动');
  const started = autoBtn && autoBtn.ok;

  const samples = [];
  let anomaly = 0;
  const t0 = Date.now();
  let nextSampleAt = 2000;

  while (Date.now() - t0 < AUTO_RUN_MS) {
    await sleep(500);
    if (Date.now() - t0 < nextSampleAt) continue;
    nextSampleAt += 2000;
    const t = await c.bodyTextStable();
    const db = await readDb(c);
    samples.push({
      atMs: Date.now() - t0,
      bodyLen: t.length,
      gameDays: db.sample?.gameDays ?? null,
      crashed: CRASH_PATTERN.test(t),
    });
    if (t.length < 50 || CRASH_PATTERN.test(t) || !db.ok) anomaly++;
  }

  // 结束后停止自动推进：重试点击直到按钮变回「▶ 自动」确认已暂停
  const pauseBtn = await c.clickByContainsRetry('⏸ 暂停');
  await sleep(300);
  const afterPauseText = await c.bodyTextStable();
  const paused = !!(pauseBtn && pauseBtn.ok) && afterPauseText.includes('▶ 自动') && !afterPauseText.includes('⏸ 暂停');
  const daysStart = samples.length ? samples[0].gameDays : null;
  const daysEnd = samples.length ? samples[samples.length - 1].gameDays : null;
  const ok = started && paused && anomaly === 0 && samples.length >= 10;
  const detail = {
    requestedMs: AUTO_RUN_MS,
    actualMs: Date.now() - t0,
    started, paused,
    sampleCount: samples.length,
    anomaly,
    daysStart, daysEnd,
    daysGained: (daysStart != null && daysEnd != null) ? daysEnd - daysStart : null,
    firstSamples: samples.slice(0, 3),
    lastSamples: samples.slice(-3),
    screenshot: await c.screenshot('stress_03_after_longrun.png'),
  };
  return test('长时间运行', ok ? 'pass' : 'fail', detail);
}

// ── 场景 4：存档完整性（压力前后对比） ──
function validateSave(before, after) {
  const reasons = [];
  for (const [tag, db] of [['before', before], ['after', after]]) {
    if (!db.ok) { reasons.push(`${tag}: 读取失败 ${db.reason || ''}`); continue; }
    if (!db.player_saves_isArray) reasons.push(`${tag}: player_saves 不是数组`);
    if (db.saveCount < 1) reasons.push(`${tag}: player_saves 为空`);
    if (!db.seqIsNumber) reasons.push(`${tag}: seq 非数字`);
    if (db.hasBadNumber) reasons.push(`${tag}: 存在 NaN/Infinity`);
    if (!db.sample || !db.sample.id) reasons.push(`${tag}: 首个存档缺少 id`);
  }
  if (before.ok && after.ok && after.bytes < before.bytes * 0.5) {
    reasons.push(`after 存档体积异常缩小（${before.bytes} -> ${after.bytes}）`);
  }
  const ok = reasons.length === 0;
  return test('存档完整性', ok ? 'pass' : 'fail', {
    before, after, reasons,
    notes: '校验 GAME_LOCAL_DB_V1 可解析、tables.player_saves 为非空数组、seq 为数字、无 NaN/Infinity、前后体积合理',
  });
}

// ── 场景 5：运行时错误监控 ──
function monitorErrors(c) {
  const errors = c.runtimeErrors.slice();
  const exceptionCount = errors.filter((e) => e.source === 'exceptionThrown').length;
  const consoleErrorCount = errors.filter((e) => e.source === 'console.error').length;
  // favicon 404 等资源类噪声单独归类，不计入致命异常
  const fatal = errors.filter((e) => e.source === 'exceptionThrown' || !/favicon|404|net::ERR/i.test(e.text));
  const ok = exceptionCount === 0 && consoleErrorCount === 0;
  return test('运行时错误监控', ok ? 'pass' : (fatal.length === 0 ? 'warn' : 'fail'), {
    total: errors.length,
    exceptionThrown: exceptionCount,
    consoleError: consoleErrorCount,
    fatalCount: fatal.length,
    sample: errors.slice(0, 20),
  });
}

async function main() {
  const freshResult = () => ({
    generated_at: new Date().toISOString(),
    target: BASE,
    tool: 'stress-test.mjs',
    tests: [],
    summary: {},
    errors: [],
  });
  let result = freshResult();
  if (ONLY) {
    try {
      const prev = JSON.parse(readFileSync(RESULT_PATH, 'utf-8'));
      if (Array.isArray(prev.tests)) result = prev;
      log('仅重跑场景:', ONLY.join(', '), '（其余场景保留原结果）');
    } catch {
      log('未找到已有结果文件，退化为全量运行');
      ONLY = null;
    }
  }
  result.generated_at = new Date().toISOString();
  result.target = BASE;
  const originalErrors = (result.errors || []).slice();
  const wallStart = Date.now();
  let c = null;

  try {
    c = await connect();

    // 建档：独立 profile 首次进入为角色创建页，自动填名建档（复用 Phase 1 的可靠做法）
    await c.navigate(BASE);
    let text = await c.waitForText(null, 30000);
    if (text && text.includes('确认建档')) {
      log('检测到角色创建页，填名建档');
      await c.evaluate(c.expr((name) => {
        const inp = document.querySelector('input');
        if (!inp) return 'NO_INPUT';
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(inp, name);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        return 'FILLED:' + inp.value;
      }, '压力测试官员'));
      const r = await c.clickByText('确认建档，开始仕途');
      log('点击建档:', JSON.stringify(r));
      text = await c.waitForText('日常政务', 20000);
    }
    if (!text || !(text.includes('日常政务') || text.includes('干部管理'))) {
      throw new Error('未能进入主页（未检测到「日常政务/干部管理」）');
    }
    await c.screenshot('stress_00_home_baseline.png');

    const saveBefore = await readDb(c);
    log('存档(前):', JSON.stringify(saveBefore));

    if (shouldRun('高频时间推进')) {
      await safeTest(result, '高频时间推进', () => testHighFrequencyAdvance(c));
      log('场景1 完成');
    }

    if (shouldRun('快速入口切换')) {
      await safeTest(result, '快速入口切换', () => testRapidNavigation(c));
      log('场景2 完成');
    }

    if (shouldRun('长时间运行')) {
      await safeTest(result, '长时间运行', () => testLongRun(c));
      log('场景3 完成');
    }

    if (shouldRun('存档完整性')) {
      await sleep(300);
      const saveAfter = await readDb(c);
      log('存档(后):', JSON.stringify(saveAfter));
      upsertTest(result, validateSave(saveBefore, saveAfter));
    }

    if (shouldRun('运行时错误监控')) {
      upsertTest(result, monitorErrors(c));
    }
    // 合并本次重跑期间捕获的错误（保留原有 errors，不丢失历史记录）
    const merged = originalErrors.concat(c.runtimeErrors);
    result.errors = merged;

    await c.screenshot('stress_04_final.png');
  } catch (e) {
    log('FATAL', e.stack || e);
    upsertTest(result, test('脚本执行', 'fail', { message: String(e && e.stack || e) }));
    if (c) result.errors = originalErrors.concat(c.runtimeErrors);
  } finally {
    const passed = result.tests.filter((t) => t.status === 'pass').length;
    const failed = result.tests.filter((t) => t.status === 'fail').length;
    const warned = result.tests.filter((t) => t.status === 'warn').length;
    result.summary = {
      total: result.tests.length,
      passed, failed, warned,
      totalRuntimeErrors: result.errors.length,
      durationMs: Date.now() - wallStart,
      finishedAt: new Date().toISOString(),
    };
    writeFileSync(RESULT_PATH, JSON.stringify(result, null, 2), 'utf-8');
    log('已写入', RESULT_PATH, JSON.stringify(result.summary));
    if (c) c.close();
  }

  process.exit(result.summary.failed > 0 ? 1 : 0);
}

main();
