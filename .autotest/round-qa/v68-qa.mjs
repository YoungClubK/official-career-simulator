// v68 专项 QA：部门施政资金流水/日历归档、经常性/专项分账对账、总账勾稽、档案页眉推广
import { writeFileSync } from 'node:fs';
import { launchCDP, sleep } from '../cdp.mjs';
import { createSave, clickText } from './smoke-all.mjs';

const BASE = process.argv[2] || 'http://localhost:8081';
const cdp = await launchCDP({ port: 9398, width: 430, height: 932 });
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + name, detail ? JSON.stringify(detail).slice(0, 220) : ''); };
const txt = () => cdp.evaluate('document.body.innerText');
const db = () => cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); const s=d.tables.player_saves?.[0]||{}; return {
  days:s.game_days, fund:s.fund_balance, finance:d.tables.city_finance?.[0]||{},
  events:d.tables.event_records||[], ledger:d.tables.city_finance?.[0]?.ledger||[],
}; })()`);
const noOverflow = async () => cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2');

try {
  await createSave(cdp, 'v68财政审计官');
  await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); d.tables.player_saves[0].fund_balance=5000; localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d)); })()`);
  await cdp.navigate(`${BASE}/`); await sleep(600);

  // 1. 首页公文式页眉
  const home = await txt();
  check('首页执政驾驶舱档案页眉', /政驾〔2020〕/.test(home) && home.includes('执政实录') && home.includes('可用资金') && home.includes('5,000 万'));
  check('首页无横向溢出', await noOverflow());

  // 2. 部门施政行动：资金流水 + 政务日历归档
  await cdp.navigate(`${BASE}/dept-detail?type=police`); await sleep(650);
  const dept = await txt();
  check('部门详情档案页眉与施政行动', /政部〔2020〕/.test(dept) && dept.includes('施政行动') && dept.includes('增购警用装备'));
  await clickText(cdp, '执行', true); await sleep(1400);
  let cur = await db();
  check('部门施政归档至政务日历', cur.events.some(e => (e.title || '').includes('扫黄打非专项行动')), { events: cur.events.length });
  // 赋予政绩后执行真实资金支出行动「增购警用装备」（-30万）
  await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); d.tables.player_saves[0].merit_points=100; localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d)); })()`);
  await cdp.navigate(`${BASE}/`); await sleep(500);
  await cdp.navigate(`${BASE}/dept-detail?type=police`); await sleep(600);
  await cdp.evaluate(`(() => {
    const t=Array.from(document.querySelectorAll('div,button,span')).find(e=>e.children.length===0 && e.textContent.trim()==='增购警用装备');
    let card=t; for(let i=0;i<3;i++) card=card.parentElement;
    const btn=Array.from(card.querySelectorAll('div,button')).find(e=>e.children.length===0 && e.textContent.trim()==='执行');
    if(btn) btn.click();
  })()`); await sleep(1400);
  cur = await db();
  const deptEntry = cur.ledger.find(l => l.title.includes('部门施政') && l.title.includes('增购警用装备'));
  check('部门施政支出写入资金流水', !!deptEntry && deptEntry.amount === -30 && (deptEntry.category === 'capital' || deptEntry.budgetClass === 'special') && Math.abs(cur.fund - cur.finance.fund_balance) < 0.01, { fund: cur.fund, ledger: cur.ledger.length, entry: deptEntry });
  check('部门施政支出归档至政务日历', cur.events.some(e => (e.title || '').includes('增购警用装备')), { events: cur.events.length });
  check('部门详情无横向溢出', await noOverflow());

  // 3. 财政总览：经常性/专项分账 + 总账平衡校验
  await cdp.navigate(`${BASE}/fiscal`); await sleep(500);
  await clickText(cdp, '资金流水', true); await sleep(450);
  let fis = await txt();
  check('财政分账对账与总账勾稽', fis.includes('专项资本') && fis.includes('总账平衡校验') && fis.includes('账实相符'));
  check('财政台账展示部门施政专项', fis.includes('部门施政') && fis.includes('专项'));
  await clickText(cdp, '专项', true); await sleep(300);
  const fisSpe = await txt();
  check('专项资本科目筛选生效', fisSpe.includes('部门施政') && !fisSpe.includes('期初财政结转'));
  check('财政总览无横向溢出', await noOverflow());
  await cdp.screenshot('.autotest/screenshots/v68-fiscal-split.png');

  // 4. 晋升申请 / 施政行动 / 职能管理页眉与细节
  await cdp.navigate(`${BASE}/promotion`); await sleep(550);
  const promo = await txt();
  check('晋升申请档案页眉与考核摘要', /晋档〔2020〕/.test(promo) && promo.includes('干部任免') && promo.includes('干部晋升考核摘要') && promo.includes('晋升政绩门槛'));
  check('晋升申请无横向溢出', await noOverflow());
  await cdp.screenshot('.autotest/screenshots/v68-promotion.png');

  await cdp.navigate(`${BASE}/governance-actions`); await sleep(550);
  const gov = await txt();
  check('施政行动档案页眉与效能摘要', /政行〔2020〕/.test(gov) && gov.includes('施政归档') && gov.includes('施政效能摘要') && gov.includes('行动解锁与可用率'));
  check('施政行动无横向溢出', await noOverflow());
  await cdp.screenshot('.autotest/screenshots/v68-governance.png');

  await cdp.navigate(`${BASE}/departments`); await sleep(500);
  await clickText(cdp, '组织树', true); await sleep(350);
  const tree = await txt();
  check('组织树空缺预警与编制刻度', tree.includes('个部门正职空缺') && tree.includes('在编 0 人 / 编制') && tree.includes('本级主官'));
  check('组织树无横向溢出', await noOverflow());
  await cdp.screenshot('.autotest/screenshots/v68-org-tree.png');

  check('运行时错误=0', cdp.events.exceptions.length === 0 && cdp.events.consoleErrors.length === 0, cdp.events);
} catch (e) {
  check('执行未抛异常', false, { error: String(e) });
} finally {
  const passed = checks.filter(c => c.pass).length;
  writeFileSync('.autotest/round-qa/v68-qa-results.json', JSON.stringify({ passed, total: checks.length, checks }, null, 2));
  console.log(`SUMMARY ${passed}/${checks.length}`);
  await cdp.close();
}
