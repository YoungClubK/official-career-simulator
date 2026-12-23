/**
 * 新增功能验收：政务日历 / 政务态势条 / 存档备份导出导入
 * 使用无头 Edge + CDP，零第三方依赖。
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'http://localhost:8081';
const PORT = 9791;
const PROFILE = path.resolve(`.autotest/profile-newfeat-${Date.now()}`);

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  // 使用全新 profile 目录（不删除用户目录，避免 Windows 占用）
  const edge = spawn(EDGE, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--disable-extensions',
    '--window-size=1280,900', 'about:blank',
  ], { stdio: 'ignore' });

  const results = [];
  const errors = [];
  let ws;

  try {
    let target;
    for (let i = 0; i < 60; i++) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
        target = list.find(t => t.type === 'page');
        if (target) break;
      } catch {}
      await sleep(200);
    }
    if (!target) throw new Error('CDP target not found');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

    let id = 0;
    const pending = new Map();
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pending.has(m.id)) {
        const { res, rej } = pending.get(m.id);
        pending.delete(m.id);
        if (m.error) rej(new Error(m.error.message)); else res(m.result);
      }
      if (m.method === 'Runtime.exceptionThrown') {
        errors.push('exception: ' + (m.params?.exceptionDetails?.text || 'unknown'));
      }
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
        errors.push('console.error: ' + m.params.args.map(a => a.value || a.description).join(' '));
      }
    };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const n = ++id; pending.set(n, { res, rej });
      ws.send(JSON.stringify({ id: n, method, params }));
    });
    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      return r.result?.value;
    };
    const stableText = async () => {
      for (let i = 0; i < 15; i++) {
        const t = await evalJs('document.body.innerText || ""');
        if (t && t.length > 30) return t;
        await sleep(250);
      }
      return '';
    };
    const clickText = async (txt) => evalJs(`(() => {
      const t = ${JSON.stringify(txt)};
      const els = [...document.querySelectorAll('div,span,button,p,a')];
      const leaf = els.find(e => e.children.length === 0 && (e.textContent || '').trim() === t);
      const m = leaf || els.find(e => (e.textContent || '').trim() === t);
      if (!m) return { ok: false, reason: 'not found' };
      let clickEl = m, p = m;
      while (p && p !== document.body) {
        if (p.getAttribute && p.getAttribute('role') === 'button') { clickEl = p; break; }
        p = p.parentElement;
      }
      clickEl.click();
      return { ok: true, tag: clickEl.tagName };
    })()`);

    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: BASE + '/' });
    let text = await stableText();

    // 若未建档，自动建档
    if (text.includes('确认建档') || text.includes('入职年龄')) {
      await evalJs(`(() => {
        const inp = document.querySelector('input');
        if (inp) {
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(inp, '新功能验收');
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
      })()`);
      await sleep(300);
      await clickText('确认建档，开始仕途');
      text = await stableText();
    }
    results.push({ name: '主页加载', pass: text.includes('日常政务') || text.includes('政务'), detail: `bodyLen=${text.length}` });

    // 1. 政务态势条
    const hasSituation = text.includes('考核态势') && text.includes('组织信任');
    results.push({ name: '政务态势条细节', pass: hasSituation, detail: `考核态势=${text.includes('考核态势')}, 组织信任=${text.includes('组织信任')}` });

    // 2. 存档备份弹窗
    const clickBackup = await clickText('存档备份', true);
    await sleep(400);
    text = await stableText();
    const hasBackupModal = text.includes('生成备份文本') && text.includes('导入覆盖');
    results.push({ name: '存档备份弹窗', pass: hasBackupModal, detail: `click=${JSON.stringify(clickBackup)}, modal=${hasBackupModal}` });

    // 3. 导出备份文本
    if (hasBackupModal) {
      await clickText('生成备份文本', true);
      await sleep(400);
      const exported = await evalJs(`(() => {
        const ta = document.querySelector('textarea');
        return ta ? ta.value : '';
      })()`);
      let valid = false;
      try { const j = JSON.parse(exported); valid = j.format === 'official-career-simulator-save' && !!j.data?.tables?.player_saves?.length; } catch {}
      results.push({ name: '存档导出 JSON', pass: valid, detail: `len=${exported.length}, valid=${valid}` });

      // 4. 导入覆盖（把导出内容重新导入）
      if (valid) {
        await clickText('导入覆盖', true);
        await sleep(600);
        text = await stableText();
        results.push({ name: '存档导入覆盖', pass: !text.includes('生成备份文本'), detail: `弹窗已关闭=${!text.includes('生成备份文本')}` });
      }
    }

    // 5. 政务日历页
    const clickCal = await clickText('政务日历', true);
    await sleep(700);
    text = await stableText();
    const url = await evalJs('location.pathname');
    const hasCal = url.includes('calendar') && (text.includes('政务日历') || text.includes('本月政务密度'));
    results.push({ name: '政务日历页', pass: hasCal, detail: `url=${url}, 密度=${text.includes('本月政务密度')}, 时间轴=${text.includes('时间轴')}, bodyLen=${text.length}` });

    // 6. 成就徽章墙
    await send('Page.navigate', { url: BASE + '/home' });
    await sleep(800);
    text = await stableText();
    const clickAch = await clickText('成就徽章墙', true);
    await sleep(800);
    text = await stableText();
    const achUrl = await evalJs('location.pathname');
    const hasAch = achUrl.includes('achievements') && text.includes('成就徽章墙') && text.includes('已解锁');
    results.push({ name: '成就徽章墙页', pass: hasAch, detail: `click=${JSON.stringify(clickAch)}, url=${achUrl}, 徽章=${text.includes('徽章陈列')}, bodyLen=${text.length}` });

    // 7. 市民满意度仪表盘
    await send('Page.navigate', { url: BASE + '/home' });
    await sleep(800);
    text = await stableText();
    const clickSat = await clickText('市民满意度', true);
    await sleep(800);
    text = await stableText();
    const satUrl = await evalJs('location.pathname');
    const hasSat = satUrl.includes('satisfaction') && text.includes('综合满意度指数') && text.includes('市民评价');
    results.push({ name: '市民满意度页', pass: hasSat, detail: `click=${JSON.stringify(clickSat)}, url=${satUrl}, 指数=${text.includes('综合满意度指数')}, 评价=${text.includes('市民评价')}, bodyLen=${text.length}` });

    // 截图
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync('.autotest/screenshots/newfeat_calendar.png', Buffer.from(shot.data, 'base64'));

  } catch (e) {
    results.push({ name: '脚本异常', pass: false, detail: String(e) });
  } finally {
    try { ws?.close(); } catch {}
    try { process.kill(edge.pid, 'force'); } catch {}
  }

  const pass = results.filter(r => r.pass).length;
  console.log('\n=== 新增功能验收 ===');
  for (const r of results) console.log(`[${r.pass ? 'PASS' : 'FAIL'}] ${r.name} :: ${r.detail}`);
  console.log(`SUMMARY ${pass}/${results.length}  errors=${errors.length}`);
  if (errors.length) console.log('ERRORS', errors.slice(0, 5));
  fs.writeFileSync('.autotest/newfeat-results.json', JSON.stringify({ results, errors }, null, 2));
  process.exit(pass === results.length && errors.length === 0 ? 0 : 1);
}

main();
