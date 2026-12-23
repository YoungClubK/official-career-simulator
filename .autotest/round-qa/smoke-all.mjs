// 常态化 CDP 冒烟：全 48 路由 + 建档/时间推进/存档完整性/运行时错误
// 用法：node .autotest/round-qa/smoke-all.mjs [baseUrl]
import { writeFileSync } from 'node:fs';
import { launchCDP, sleep } from '../cdp.mjs';

const BASE = process.argv[2] || 'http://localhost:8081';
const ROUTES = [
  'home','tasks','events','petition-center','governance-actions','subordinates','fiscal','promotion',
  'career-history','family','recruit','satisfaction','achievements','calendar','departments','finance',
  'meeting','secretary','annual-report','anti-corruption','changelog','concurrent-posts','construction',
  'dept-detail','discipline-inspection','enterprise-list','exchange-officer','factions','field-research',
  'governing-areas','leadership','livelihood','military','ministry','monthly-report','monument',
  'national-center','national-leaders','police','policy-research','premier-office','public-opinion',
  'public-survey','science-tech','special-campaign','training-center','vice-premier','wiki',
];

export async function clickText(cdp, text, exact = false) {
  return cdp.evaluate(`(() => {
    const t = ${JSON.stringify(text)}; const exact = ${!!exact};
    const els = Array.from(document.querySelectorAll('div,button,span,a'));
    let el = els.find(e => e.children.length === 0 && (exact ? e.textContent.trim() === t : e.textContent.trim().includes(t)));
    if (!el) return { ok: false };
    let p = el;
    for (let i = 0; i < 4 && p; i++) {
      if (p.onclick) { p.click(); return { ok: true, tag: p.tagName, text: p.textContent.trim().slice(0, 30) }; }
      p = p.parentElement;
    }
    el.click();
    return { ok: true, tag: el.tagName };
  })()`);
}

export async function createSave(cdp, name = 'CDP验收官', skipTutorial = true) {
  await cdp.navigate(`${BASE}/`);
  await sleep(1800);
  const created = await cdp.evaluate(`(() => {
    const inp = Array.from(document.querySelectorAll('input')).find(i => i.placeholder && i.placeholder.includes('姓名')) || document.querySelectorAll('input')[0];
    if (inp) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, ${JSON.stringify(name)}); inp.dispatchEvent(new Event('input', { bubbles: true })); }
    return !!inp;
  })()`);
  await sleep(250);
  await clickText(cdp, '确认建档，开始仕途');
  await sleep(1400);
  if (skipTutorial) { await clickText(cdp, '跳过全部引导', true); await sleep(350); }
  return created;
}

export async function runSmoke({ create = true, routes = ROUTES } = {}) {
  const cdp = await launchCDP({ port: 9351, width: 430, height: 932 });
  const results = { checks: [], routes: [], exceptions: [], consoleErrors: [] };
  const check = (name, pass, detail) => { results.checks.push({ name, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + name); };
  try {
    if (create) {
      await createSave(cdp);
      check('建档进入主页', (await cdp.evaluate('location.href')).includes('/home'));
      const before = await cdp.evaluate(`(() => { const t=document.body.innerText; return (t.match(/2020年\\d+月\\d+日/)||[])[0]; })()`);
      await clickText(cdp, '手动推进', true);
      await sleep(1400);
      const after = await cdp.evaluate(`(() => { const t=document.body.innerText; return (t.match(/2020年\\d+月\\d+日/)||[])[0]; })()`);
      check('时间推进', before !== after, { before, after });
      const db = await cdp.evaluate(`(() => { const raw=localStorage.getItem('GAME_LOCAL_DB_V1')||''; const d=JSON.parse(raw||'{}'); const bad=[]; const walk=(v,p)=>{ if(typeof v==='number'&&!Number.isFinite(v)) bad.push(p); else if(v&&typeof v==='object') Object.keys(v).forEach(k=>walk(v[k],p+'.'+k)); }; walk(d,'db'); return {bytes:raw.length, tables:Object.keys(d.tables||{}).length, bad:bad.slice(0,10)}; })()`);
      check('本地存档完整', db.bad.length === 0, db);
      const real = await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); const h=d.tables.player_saves?.[0]?.governance_history||[]; return {points:h.length, lastDay:h.at(-1)?.day}; })()`);
      check('真实治理历史采样', real.points >= 2, real);
    } else {
      await cdp.navigate(`${BASE}/home`);
      await sleep(1000);
    }
    const startErr = cdp.events.exceptions.length + cdp.events.consoleErrors.length;
    for (const r of routes) {
      const s = cdp.events.exceptions.length + cdp.events.consoleErrors.length;
      try {
        await cdp.navigate(`${BASE}/${r}`);
        await sleep(450);
        const info = await cdp.evaluate(`({len:document.body.innerText.length, sw:document.documentElement.scrollWidth, iw:window.innerWidth, text:document.body.innerText.slice(0,80), url:location.href})`);
        results.routes.push({ route: r, ...info, errs: cdp.events.exceptions.length + cdp.events.consoleErrors.length - s });
      } catch (e) { results.routes.push({ route: r, error: String(e) }); }
    }
    const bad = results.routes.filter(r => r.error || r.errs || r.len < 3 || r.sw > r.iw + 2);
    check(`全路由无崩溃/溢出(${routes.length}页)`, bad.length === 0, bad.map(r => ({ route: r.route, err: r.error, len: r.len, sw: r.sw, iw: r.iw, text: r.text })));
    results.exceptions = cdp.events.exceptions;
    results.consoleErrors = cdp.events.consoleErrors;
    check('全局运行时错误=0', cdp.events.exceptions.length + cdp.events.consoleErrors.length === startErr, { exceptions: results.exceptions, consoleErrors: results.consoleErrors });
    return results;
  } finally { await cdp.close(); }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const results = await runSmoke();
  writeFileSync(new URL('./smoke-results.json', import.meta.url), JSON.stringify(results, null, 2));
  process.exit(results.checks.every(c => c.pass) ? 0 : 1);
}
