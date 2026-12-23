// Phase 2 功能验证：Edge headless + CDP（Node 22 原生 WebSocket，无第三方依赖）
// 基于 explore.mjs 骨架改造，依次执行 6 项核心路径验证；只写 .autotest/ 目录
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = __dirname;
const SHOTS = path.join(OUT, 'screenshots');
mkdirSync(SHOTS, { recursive: true });

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
// 随机调试端口，避免与残留 Edge 实例冲突
const PORT = 9400 + Math.floor(Math.random() * 500);
const BASE = 'http://localhost:8081';
const USER_DATA = path.join(OUT, 'profile-func-' + Date.now()); // 每次全新 profile，保证建档流程可测
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const log = (...a) => console.log('[func]', ...a);

// ---- 测试结果容器 ----
const tests = [];
const runtimeErrors = []; // { type, text }
let consoleErrorCount = 0;
let exceptionCount = 0;

function record(name, status, detail, screenshot = '') {
  tests.push({ name, status, detail, screenshot });
  log(`[${status}] ${name} :: ${detail}`);
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

async function main() {
  // 使用全新 profile 目录（每次换名即可，不删除用户目录）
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
  log('CDP ws=' + page.webSocketDebuggerUrl);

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
      if (msg.error) reject(new Error(JSON.stringify(msg.error))); else resolve(msg.result);
      return;
    }
    // ---- 事件监听：运行时异常 + console error ----
    if (msg.method === 'Runtime.exceptionThrown') {
      exceptionCount++;
      const d = msg.params?.exceptionDetails;
      const text = (d?.exception?.description || d?.text || 'unknown exception');
      runtimeErrors.push({ type: 'exceptionThrown', text: String(text).slice(0, 500) });
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      consoleErrorCount++;
      const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      runtimeErrors.push({ type: 'console.error', text: String(text).slice(0, 500) });
    } else if (msg.method === 'Log.entryAdded' && msg.params?.entry?.level === 'error') {
      consoleErrorCount++;
      const text = msg.params.entry.text || 'log error';
      runtimeErrors.push({ type: 'log.error', text: String(text).slice(0, 500) });
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
    setTimeout(() => {
      if (pending.has(id)) { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }
    }, 30000);
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result?.value;
  };
  const expr = (fn, ...args) => `(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`;
  const shot = async (file) => {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    writeFileSync(path.join(SHOTS, file), Buffer.from(r.data, 'base64'));
    return 'screenshots/' + file;
  };
  const waitBody = async (needle, timeout = 30000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const txt = await evaluate(`document.body ? document.body.innerText : ''`).catch(() => '');
      if (txt && (!needle || txt.includes(needle))) return txt;
      await sleep(300);
    }
    return await evaluate(`document.body ? document.body.innerText : ''`).catch(() => '');
  };
  // 导航到 /home 后，等待 URL 与页面文本双重稳定，避免 SPA 旧 DOM 残留导致误判
  const gotoHome = async () => {
    await send('Page.navigate', { url: BASE + '/home' });
    let prev = '', stable = 0;
    const t0 = Date.now();
    while (Date.now() - t0 < 15000) {
      const snap = await evaluate(`location.href + '|' + (document.body ? document.body.innerText.length : 0) + '|' + (document.body ? document.body.innerText : '')`).catch(() => '');
      const href = snap.split('|')[0] || '';
      const body = snap.slice(snap.indexOf('|') + 1);
      if (href.endsWith('/home') && body.includes('日常政务') && snap === prev) {
        if (++stable >= 2) return body;
      } else {
        stable = 0;
      }
      prev = snap;
      await sleep(300);
    }
    return await evaluate(`document.body ? document.body.innerText : ''`).catch(() => '');
  };
  const clickByText = async (target) => evaluate(expr((t) => {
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

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // ============ 测试 1：启动与建档 ============
  let t1pass = false, t1detail = '';
  try {
    await send('Page.navigate', { url: BASE });
    let text = await waitBody('', 30000);
    if (text.includes('确认建档')) {
      // 角色创建页：填 input[0] 姓名并点击建档
      const filled = await evaluate(expr((name) => {
        const inp = document.querySelector('input');
        if (!inp) return 'NO_INPUT';
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(inp, name);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        return inp.value;
      }, '功能测试官员'));
      await shot('func_01_character-create.png');
      const clk = await clickByText('确认建档，开始仕途');
      text = await waitBody('日常政务', 20000);
      t1pass = clk.ok && text.includes('日常政务');
      t1detail = `角色创建页建档：填名=${filled}，点击=${JSON.stringify(clk)}，进入主页=${text.includes('日常政务')}`;
    } else {
      t1pass = text.includes('日常政务') || text.includes('干部管理');
      t1detail = `直接进入主页（无需建档）：${t1pass ? '已检测到主页标志文本' : '未检测到主页'}`;
      await shot('func_01_home-direct.png');
    }
  } catch (e) {
    t1detail = '异常：' + (e.message || e);
    await shot('func_01_error.png').catch(() => {});
  }
  record('1. 启动与建档', t1pass ? 'PASS' : 'FAIL', t1detail, t1pass ? 'screenshots/func_01_character-create.png' : 'screenshots/func_01_error.png');

  // ============ 测试 2：顶栏数值 ============
  let t2pass = false, t2detail = '';
  try {
    const homeText = await evaluate(`document.body.innerText`);
    const labels = ['政绩', '资金', '道德', '上司'];
    const found = labels.filter((l) => homeText.includes(l));
    // 提取每个标签后紧跟的数值（形如 政绩\n0 或 政绩 0）
    const nums = {};
    for (const l of labels) {
      const m = homeText.match(new RegExp(l + '\\s*\\n?\\s*(\\d+)'));
      nums[l] = m ? m[1] : null;
    }
    const allNum = labels.every((l) => nums[l] !== null);
    t2pass = found.length === 4 && allNum;
    t2detail = `命中标签=${found.join('/')}；数值=${JSON.stringify(nums)}`;
    await shot('func_02_topbar.png');
  } catch (e) {
    t2detail = '异常：' + (e.message || e);
    await shot('func_02_error.png').catch(() => {});
  }
  record('2. 顶栏数值', t2pass ? 'PASS' : 'FAIL', t2detail, t2pass ? 'screenshots/func_02_topbar.png' : 'screenshots/func_02_error.png');

  // ============ 测试 3：时间推进 ============
  let t3pass = false, t3detail = '';
  try {
    const beforeText = await evaluate(`document.body.innerText`);
    const dateRe = /(\d{4})年(\d{1,2})月(\d{1,2})日/g;
    const beforeDates = [...beforeText.matchAll(dateRe)].map((m) => m[0]);
    const perfRe = /政绩\s*\n?\s*(\d+)/;
    const beforePerf = (beforeText.match(perfRe) || [])[1];
    const clk = await clickByText('手动推进');
    await sleep(1200);
    const afterText = await evaluate(`document.body.innerText`);
    const afterDates = [...afterText.matchAll(dateRe)].map((m) => m[0]);
    const afterPerf = (afterText.match(perfRe) || [])[1];
    const dateChanged = JSON.stringify(beforeDates) !== JSON.stringify(afterDates);
    const perfChanged = beforePerf !== afterPerf;
    t3pass = clk.ok && (dateChanged || perfChanged);
    t3detail = `点击=${JSON.stringify(clk)}；日期 ${beforeDates[0]}→${afterDates[0]}（变化=${dateChanged}）；政绩 ${beforePerf}→${afterPerf}（变化=${perfChanged}）`;
    await shot('func_03_time-advance.png');
  } catch (e) {
    t3detail = '异常：' + (e.message || e);
    await shot('func_03_error.png').catch(() => {});
  }
  record('3. 时间推进', t3pass ? 'PASS' : 'FAIL', t3detail, t3pass ? 'screenshots/func_03_time-advance.png' : 'screenshots/func_03_error.png');

  // ============ 测试 4：功能入口跳转 ============
  const ENTRIES = ['上司任务', '突发事件', '信访处置', '下属管理', '城市财政', '晋升申请', '仕途履历', '家庭生活'];
  const entryResults = [];
  for (const label of ENTRIES) {
    let pass = false, detail = '', screenshot = '';
    try {
      // 每次回到主页（等待 URL + 内容稳定）
      await gotoHome();
      const before = await evaluate(`location.href`);
      const clk = await clickByText(label);
      if (!clk.ok) {
        detail = '主页未找到入口元素';
        screenshot = await shot(`func_04_${label}_notfound.png`).catch(() => '');
      } else {
        let after = before;
        for (let k = 0; k < 20; k++) {
          after = await evaluate(`location.href`).catch(() => before);
          if (after !== before) break;
          await sleep(200);
        }
        const bodyLen = await evaluate(`document.body ? document.body.innerText.length : 0`).catch(() => 0);
        pass = after !== before && bodyLen > 50;
        detail = `URL ${before}→${after}（变化=${after !== before}）；bodyLen=${bodyLen}`;
        screenshot = await shot(`func_04_${label}${pass ? '' : '_fail'}.png`).catch(() => '');
      }
    } catch (e) {
      detail = '异常：' + (e.message || e);
      screenshot = await shot(`func_04_${label}_error.png`).catch(() => '');
    }
    entryResults.push({ label, pass, detail, screenshot });
    record(`4. 入口跳转-${label}`, pass ? 'PASS' : 'FAIL', detail, screenshot);
  }
  const t4pass = entryResults.every((r) => r.pass);
  log(`入口跳转汇总：${entryResults.filter((r) => r.pass).length}/${ENTRIES.length} 通过`);

  // ============ 测试 5：存档持久化 ============
  let t5pass = false, t5detail = '';
  try {
    await gotoHome();
    const beforePerf = ((await evaluate(`document.body.innerText`)).match(/政绩\s*\n?\s*(\d+)/) || [])[1];
    const currentUrl = BASE + '/home'; // 固定在主页刷新，避免残留子页面 URL
    // 刷新（Page.navigate 同一 URL）
    await send('Page.navigate', { url: currentUrl });
    await waitBody('日常政务', 15000);
    await sleep(500);
    const afterPerf = ((await evaluate(`document.body.innerText`)).match(/政绩\s*\n?\s*(\d+)/) || [])[1];
    t5pass = beforePerf !== undefined && beforePerf === afterPerf;
    t5detail = `刷新前政绩=${beforePerf}，刷新后政绩=${afterPerf}，保持=${t5pass}（URL=${currentUrl}）`;
    await shot('func_05_persist.png');
  } catch (e) {
    t5detail = '异常：' + (e.message || e);
    await shot('func_05_error.png').catch(() => {});
  }
  record('5. 存档持久化', t5pass ? 'PASS' : 'FAIL', t5detail, t5pass ? 'screenshots/func_05_persist.png' : 'screenshots/func_05_error.png');

  // ============ 测试 6：无运行时错误 ============
  const t6pass = exceptionCount === 0 && consoleErrorCount === 0;
  const t6detail = `Runtime.exceptionThrown=${exceptionCount}，console.error/log.error=${consoleErrorCount}，合计=${runtimeErrors.length}`;
  const t6shot = await shot('func_06_runtime.png').catch(() => '');
  record('6. 无运行时错误', t6pass ? 'PASS' : 'FAIL', t6detail, t6shot);

  // ---- 汇总 ----
  const pass = tests.filter((t) => t.status === 'PASS').length;
  const fail = tests.filter((t) => t.status === 'FAIL').length;
  const results = {
    generated_at: new Date().toISOString(),
    base_url: BASE,
    tests,
    summary: { pass, fail, total: tests.length },
    errors: runtimeErrors,
  };
  writeFileSync(path.join(OUT, 'functional-results.json'), JSON.stringify(results, null, 2));
  log(`WROTE functional-results.json  PASS=${pass} FAIL=${fail} TOTAL=${tests.length}`);

  // ---- 中文报告 ----
  const lines = [];
  lines.push('# 功能验证报告（Phase 2）');
  lines.push('');
  lines.push(`- 生成时间：${results.generated_at}`);
  lines.push(`- 目标地址：${BASE}`);
  lines.push(`- 汇总：PASS ${pass} / FAIL ${fail} / 共 ${tests.length} 项`);
  lines.push('');
  lines.push('## 逐项结果');
  lines.push('');
  lines.push('| 项 | 状态 | 说明 |');
  lines.push('| --- | --- | --- |');
  for (const t of tests) {
    lines.push(`| ${t.name} | ${t.status} | ${String(t.detail).replace(/\|/g, '\\|')} |`);
  }
  lines.push('');
  lines.push('## 运行时错误');
  lines.push('');
  if (runtimeErrors.length === 0) {
    lines.push('无（exceptionThrown=0，console.error=0）。');
  } else {
    runtimeErrors.forEach((e, i) => lines.push(`${i + 1}. [${e.type}] ${e.text}`));
  }
  lines.push('');
  writeFileSync(path.join(OUT, 'functional-report.md'), lines.join('\n'));
  log('WROTE functional-report.md');

  try { ws.close(); } catch {}
  // 彻底杀掉 Edge 进程树，避免子进程残留占用调试端口
  try { spawn('taskkill', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore' }); } catch {}
  await sleep(500);
  process.exit(0);
}

main().catch((e) => { log('FATAL', e.stack || e); process.exit(1); });
