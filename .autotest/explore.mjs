// Phase 1 运行时探索：Edge headless + CDP（Node 22 原生 WebSocket，无第三方依赖）
// 只写 .autotest/ 目录，不改业务代码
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
const PORT = 9336;
const BASE = 'http://localhost:8081';
const USER_DATA = path.join(OUT, 'profile');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 主页 NavCard label -> route（源码 grep 得来，下面用真实 DOM 验证存在性）
const LABEL_ROUTE = {
  '上司任务': 'tasks', '突发事件': 'events', '信访处置': 'petition-center', '施政行动': 'governance-actions',
  '月度会议': 'meeting', '国务院会议': 'meeting', '工作报告': 'monthly-report', '述职报告': 'monthly-report',
  '专属秘书': 'secretary', '下属管理': 'subordinates', '管辖部门': 'subordinates', '职能管理': 'departments',
  '招募干部': 'recruit', '组织部分配': 'subordinates', '交流干部': 'exchange-officer', '领导班子': 'leadership',
  '民意舆情': 'public-opinion', '专项整治': 'special-campaign', '管辖区域': 'governing-areas',
  '城市建设': 'construction', '民生详情': 'livelihood', '城市财政': 'fiscal', '城市金融': 'finance',
  '派系关系': 'factions', '反腐行动': 'anti-corruption', '民意调查': 'public-survey', '政策研究': 'policy-research',
  '领导人名单': 'national-leaders', '军事力量': 'military', '部委治国': 'ministry', '总理办公室': 'premier-office',
  '副总理职权': 'vice-premier', '科技委': 'science-tech', '纪检委': 'discipline-inspection',
  '国家中枢': 'national-center', '晋升申请': 'promotion', '调研视察': 'field-research', '干部培训': 'training-center',
  '仕途履历': 'career-history', '政绩丰碑': 'monument', '家庭生活': 'family', '职务兼职': 'concurrent-posts',
  '年度排行': 'annual-report', '游戏百科': 'wiki', '更新说明': 'changelog',
};
// 实际进入的代表页面（label 必须精确匹配主页 NavCard 文本）
const REPRESENTATIVE = [
  '上司任务', '突发事件', '信访处置', '施政行动', '下属管理', '职能管理',
  '城市财政', '派系关系', '晋升申请', '仕途履历', '家庭生活', '游戏百科',
];

function getJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on('error', reject);
  });
}

const log = (...a) => console.log('[explore]', ...a);
// 从 innerText 提取非空短行作为 actions（react-native-web 无 role=button，文本行即功能标签）
const textActions = (text, max = 40) => [...new Set(
  (text || '').split('\n').map((s) => s.trim()).filter((s) => s && s.length <= 24)
)].slice(0, max);

async function main() {
  // 每次清空 profile，保证首次建档流程完整可复现
  try { rmSync(USER_DATA, { recursive: true, force: true }); } catch {}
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
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });

  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error))); else resolve(msg.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result?.value;
  };
  const expr = (fn, ...args) => `(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`;
  const screenshot = async (file) => {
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

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  const anomalies = [];
  const scenes = [];
  log('navigate', BASE);
  let text = '';
  for (let nav = 0; nav < 3; nav++) {
    await send('Page.navigate', { url: BASE });
    text = await waitBody('', 15000);
    if (text && text.length > 50 && !text.includes('ERR_CONNECTION') && !text.includes('无法访问此页面')) break;
    log('导航重试', nav + 1);
    await sleep(1200);
  }
  log('initial body len=' + text.length, 'head:', text.slice(0, 120).replace(/\n/g, ' | '));

  // ---- 角色创建页 ----
  if (text.includes('确认建档')) {
    log('检测到角色创建页，填写姓名并建档');
    const r1 = await evaluate(expr((name) => {
      const inp = document.querySelector('input');
      if (!inp) return 'NO_INPUT';
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, name);
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      return 'FILLED:' + inp.value;
    }, '测试官员'));
    log('填名:', r1);
    await screenshot('01_character-create.png');
    const createFields = await evaluate(`(() => ({
      inputs: [...document.querySelectorAll('input')].map(i => ({placeholder: i.placeholder, maxLength: i.maxLength})),
      buttons: [...document.querySelectorAll('[role="button"],button')].map(b => (b.textContent||'').trim()).filter(Boolean).slice(0,60),
      text: document.body.innerText
    }))()`);
    scenes.push({
      name: '角色创建', route: '/character-create',
      keyElements: createFields.text.split('\n').map((s) => s.trim()).filter((s) => s && s.length < 40).slice(0, 40),
      actions: textActions(createFields.text),
      screenshot: 'screenshots/01_character-create.png',
    });
    await sleep(300);
    const r2 = await evaluate(expr(() => {
      const target = '确认建档，开始仕途';
      const els = [...document.querySelectorAll('div,span,button,p,a')];
      const leaf = els.find((e) => e.children.length === 0 && (e.textContent || '').trim() === target);
      const m = leaf || els.find((e) => (e.textContent || '').trim() === target);
      if (!m) return 'BTN_NOT_FOUND';
      m.click();
      return 'CLICKED';
    }));
    log('点击建档:', r2);
    text = await waitBody('日常政务', 20000);
    log('建档后 body len=' + text.length, 'has 日常政务:', text.includes('日常政务'));
  }

  const isHome = text.includes('日常政务') || text.includes('干部管理');
  if (!isHome) {
    anomalies.push('建档后未进入主页（未检测到“日常政务/干部管理”）');
    log('WARN: 未进入主页');
  }

  // ---- 主页 dump ----
  const home = await evaluate(`(() => ({
    href: location.href,
    title: document.title,
    text: document.body.innerText,
    buttons: [...document.querySelectorAll('[role="button"],button')].map(b => (b.textContent||'').trim()).filter(Boolean),
    inputs: [...document.querySelectorAll('input')].length
  }))()`);
  const homeLabels = Object.keys(LABEL_ROUTE).filter((l) => home.text.includes(l));
  log('主页 label 命中=' + homeLabels.length + '/' + Object.keys(LABEL_ROUTE).length, 'href=' + home.href);
  const homeShot = await screenshot('02_home.png');
  const homeScene = {
    name: '主页', route: '/home',
    keyElements: home.text.split('\n').map((s) => s.trim()).filter((s) => s && s.length < 40).slice(0, 80),
    actions: homeLabels.slice(),
    screenshot: homeShot,
    navCards: homeLabels.map((l) => ({ label: l, route: LABEL_ROUTE[l] })),
  };
  scenes.push(homeScene);

  // ---- 逐个进入代表页面 ----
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

  for (let i = 0; i < REPRESENTATIVE.length; i++) {
    const label = REPRESENTATIVE[i];
    const route = LABEL_ROUTE[label];
    // 回到主页
    await send('Page.navigate', { url: BASE + '/home' });
    await waitBody('日常政务', 15000);
    const before = await evaluate(`location.href`);
    const clk = await clickByText(label);
    if (!clk.ok) {
      anomalies.push(`入口「${label}」在主页未找到可点击元素`);
      log('SKIP', label, 'not found');
      continue;
    }
    // 等待路由变化
    let after = before;
    for (let k = 0; k < 20; k++) {
      after = await evaluate(`location.href`).catch(() => before);
      if (after !== before) break;
      await sleep(200);
    }
    if (after === before) {
      anomalies.push(`入口「${label}」点击后路由未变化（可能锁定/无跳转）`);
      log('LOCKED?', label, 'route unchanged', before);
      continue;
    }
    const pg = await evaluate(`(() => ({
      href: location.href,
      title: document.title,
      text: document.body.innerText,
      buttons: [...document.querySelectorAll('[role="button"],button')].map(b => (b.textContent||'').trim()).filter(Boolean)
    }))()`);
    const file = `03_${String(i + 1).padStart(2, '0')}_${route}.png`;
    const shot = await screenshot(file);
    scenes.push({
      name: label, route: '/' + route,
      keyElements: pg.text.split('\n').map((s) => s.trim()).filter((s) => s && s.length < 40).slice(0, 50),
      actions: textActions(pg.text),
      screenshot: shot,
    });
    log('OK', label, '->', after, 'len=' + pg.text.length, 'btns=' + pg.buttons.length);
  }

  // ---- scene graph ----
  const sceneGraph = { '/': ['/character-create', '/home'], '/character-create': ['/home'], '/home': REPRESENTATIVE.map((l) => '/' + LABEL_ROUTE[l]) };

  const map = {
    game_type: '官场/职业生涯模拟',
    platform: 'expo-web',
    generated_at: new Date().toISOString(),
    total_scenes: scenes.length,
    home_entry_count: homeLabels.length,
    scenes,
    scene_graph: sceneGraph,
    anomalies,
  };
  writeFileSync(path.join(OUT, 'game-map.json'), JSON.stringify(map, null, 2));
  log('WROTE game-map.json scenes=' + scenes.length + ' navCards=' + homeLabels.length + ' anomalies=' + anomalies.length);

  ws.close();
  edge.kill();
  process.exit(0);
}

main().catch((e) => { log('FATAL', e.stack || e); process.exit(1); });
