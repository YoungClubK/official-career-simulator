// 深度功能 QA：事件处置归档、信访处置归档、政务日历联动、存档完整性
import { writeFileSync } from 'node:fs';
import { launchCDP, sleep } from '../cdp.mjs';
import { createSave, clickText } from './smoke-all.mjs';

const BASE = process.argv[2] || 'http://localhost:8081';
const cdp = await launchCDP({ port: 9355, width: 430, height: 932 });
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + name, detail ? JSON.stringify(detail).slice(0, 220) : ''); };
const db = () => cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); return { career:d.tables.career_records?.length||0, events:d.tables.event_records?.length||0, petition:d.tables.petition_events?.length||0, reports:d.tables.monthly_reports?.length||0 }; })()`);

try {
  await createSave(cdp);
  await clickText(cdp, '手动推进', true);
  await sleep(1600);
  check('月度履历归档', (await db()).career >= 1, await db());

  // 事件处置：确保有待处置事件（随机触发，最多模拟 6 次推进）
  await cdp.navigate(`${BASE}/events`);
  await sleep(600);
  let evtText = await cdp.evaluate('document.body.innerText');
  for (let i = 0; i < 8 && evtText.includes('当前无待处置事件'); i++) {
    await cdp.navigate(`${BASE}/home`);
    await sleep(400);
    await clickText(cdp, '手动推进', true);
    await sleep(1200);
    await cdp.navigate(`${BASE}/events`);
    await sleep(500);
    evtText = await cdp.evaluate('document.body.innerText');
  }
  const choiceLine = evtText.split('\n').find(l => l.startsWith('A.') || l.includes('第一时间救援'));
  const opt = await clickText(cdp, choiceLine ? choiceLine.slice(0, 30) : 'A.', false);
  await sleep(1000);
  check('突发事件处置归档', (await db()).events >= 1, { opt, db: await db() });

  // 信访处置
  await cdp.navigate(`${BASE}/petition-center`);
  await sleep(600);
  const cat = await clickText(cdp, '个人申诉', false);
  await sleep(400);
  const firstCase = await cdp.evaluate(`(() => { const els=Array.from(document.querySelectorAll('*')).filter(e=>e.children.length===0 && (e.textContent||'').length>8 && (e.textContent||'').length<40); return els.slice(0,15).map(e=>e.textContent.trim()); })()`);
  console.log('PETITION LIST HINTS:', firstCase);
  const openCase = await clickText(cdp, '点击查看处置方案', false);
  await sleep(400);
  const resolve = await clickText(cdp, '调解化解', false);
  await sleep(1000);
  check('信访处置归档', (await db()).petition >= 1, { cat, openCase, resolve, db: await db() });

  // 政务日历联动
  await cdp.navigate(`${BASE}/calendar`);
  await sleep(700);
  const cal = await cdp.evaluate('document.body.innerText');
  check('政务日历显示归档记录', cal.includes('共归档') && /\d+ 条/.test(cal), { head: cal.slice(0, 220) });
  await clickText(cdp, '履历', true);
  await sleep(400);
  const careerTab = await cdp.evaluate('document.body.innerText');
  check('日历履历筛选', careerTab.includes('月度施政纪要'), { len: careerTab.length, sample: careerTab.slice(0, 260) });
  await clickText(cdp, '事件', true);
  await sleep(400);
  const eventTab = await cdp.evaluate('document.body.innerText');
  check('日历事件筛选', eventTab.includes('突发事件') || eventTab.includes('自然灾害') || eventTab.includes('重大交通'), { sample: eventTab.slice(0, 260) });

  check('运行时错误=0', cdp.events.exceptions.length + cdp.events.consoleErrors.length === 0, { exceptions: cdp.events.exceptions, consoleErrors: cdp.events.consoleErrors });
  writeFileSync(new URL('./deep-qa-results.json', import.meta.url), JSON.stringify(checks, null, 2));
  process.exit(checks.every(c => c.pass) ? 0 : 1);
} finally { await cdp.close(); }
