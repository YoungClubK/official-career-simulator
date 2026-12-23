// CDP 连接封装：Node 22 原生 WebSocket，无第三方依赖
// 自动探测本机 Chromium / Chrome / Edge，支持 Linux 与 Windows
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CANDIDATES = [
  process.env.CHROME_BIN,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);

function detectBrowser() {
  for (const bin of CANDIDATES) {
    if (existsSync(bin)) return bin;
  }
  throw new Error('未找到 Chromium/Chrome/Edge，请设置 CHROME_BIN 环境变量');
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launchCDP({ port = 9336, width = 430, height = 932 } = {}) {
  const browserBin = detectBrowser();
  const profileDir = mkdtempSync(join(tmpdir(), 'game-cdp-'));
  const browser = spawn(browserBin, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profileDir}`,
    `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: 'ignore' });

  let page = null;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await r.json();
      page = targets.find((t) => t.type === 'page');
      if (page) break;
    } catch {}
    await sleep(200);
  }
  if (!page) {
    try { browser.kill(); } catch {}
    throw new Error('无法获取 CDP page target');
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let id = 0;
  const pending = new Map();
  const events = { exceptions: [], consoleErrors: [] };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      events.exceptions.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      events.consoleErrors.push(msg.params.args.map((a) => a.value || a.description).join(' '));
    }
  };

  function send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = ++id;
      pending.set(msgId, { resolve, reject });
      ws.send(JSON.stringify({ id: msgId, method, params }));
      setTimeout(() => {
        if (pending.has(msgId)) {
          pending.delete(msgId);
          reject(new Error(`CDP timeout: ${method}`));
        }
      }, 30000);
    });
  }

  async function evaluate(expression) {
    const r = await send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true,
    });
    if (r.exceptionDetails) {
      throw new Error('Runtime.evaluate: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    }
    return r.result?.value;
  }

  async function navigate(url) {
    await send('Page.navigate', { url });
    await waitFor(() => evaluate('document.readyState === "complete" && document.body && document.body.innerText.length > 0'), 20000);
  }

  async function waitFor(fn, timeout = 15000, interval = 250) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      try {
        const v = await fn();
        if (v) return v;
      } catch {}
      await sleep(interval);
    }
    throw new Error('waitFor timeout');
  }

  async function screenshot(path) {
    const { writeFileSync } = await import('node:fs');
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    writeFileSync(path, Buffer.from(r.data, 'base64'));
  }

  async function close() {
    try { ws.close(); } catch {}
    try { browser.kill(); } catch {}
  }

  await send('Page.enable');
  await send('Runtime.enable');

  return { send, evaluate, navigate, waitFor, screenshot, close, events, browser };
}
