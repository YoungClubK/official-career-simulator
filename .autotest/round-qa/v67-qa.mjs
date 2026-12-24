// v67 专项 QA：统一资金流水覆盖施政支出、财政月度对账与偏差预警、档案页眉推广
import { writeFileSync } from 'node:fs';
import { launchCDP, sleep } from '../cdp.mjs';
import { createSave, clickText } from './smoke-all.mjs';

const BASE = process.argv[2] || 'http://localhost:8081';
const cdp = await launchCDP({ port: 9397, width: 430, height: 932 });
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + name, detail ? JSON.stringify(detail).slice(0, 220) : ''); };
const txt = () => cdp.evaluate('document.body.innerText');
const db = () => cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); const s=d.tables.player_saves?.[0]||{}; return {
  days:s.game_days, fund:s.fund_balance, merit:s.merit_points,
  finance:d.tables.city_finance?.[0]||{}, subs:d.tables.subordinates||[], welfare:d.tables.welfare_actions||[],
}; })()`);
const noOverflow = async () => cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2');

try {
  await createSave(cdp, 'v67审计官');
  // 赋予足额政绩与资金，真实操作民生支出
  await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); d.tables.player_saves[0].merit_points=200; localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d)); })()`);
  await cdp.navigate(`${BASE}/livelihood`); await sleep(500);
  const liv = await txt();
  check('民生详情档案页眉与考核对照', /民档〔2020〕/.test(liv) && liv.includes('民心档案') && liv.includes('民生考核对照') && liv.includes('民心达标线'));
  check('民生详情无横向溢出', await noOverflow());
  await clickText(cdp, '发放居民补贴', false); await sleep(1600);
  await cdp.screenshot('.autotest/screenshots/v67-livelihood.png');
  let cur = await db();
  check('民生施政支出写入资金流水', cur.finance.ledger?.some(l => l.type === 'expense' && l.amount === -30 && l.title.includes('民生支出')) && Math.abs(cur.fund - cur.finance.fund_balance) < 0.01 && cur.welfare.length === 1, { fund: cur.fund, ledger: cur.finance.ledger?.length });

  // 施政行动（联席会议）同样记账
  await cdp.navigate(`${BASE}/governance-actions`); await sleep(500);
  await clickText(cdp, '🏛️联席会议', false); await sleep(350);
  await clickText(cdp, '起草报送', false); await sleep(1600);
  cur = await db();
  check('政策起草经费写入资金流水', cur.finance.ledger?.some(l => l.type === 'expense' && l.title.includes('政策起草')) && Math.abs(cur.fund - cur.finance.fund_balance) < 0.01, { fund: cur.fund, ledger: cur.finance.ledger?.length });

  // 城市金融台账筛选与收支结构细节
  await cdp.navigate(`${BASE}/finance`); await sleep(500);
  const fin = await txt();
  check('城市金融流水筛选与收支结构条', fin.includes('资金流水台账') && fin.includes('收支结构') && fin.includes('民生支出') && fin.includes('完整台账请见'));
  await cdp.screenshot('.autotest/screenshots/v67-finance-ledger.png');
  check('城市金融无横向溢出', await noOverflow());

  // 财政总览：资金流水页签、月度收支对账、预算偏差预警
  await cdp.navigate(`${BASE}/fiscal`); await sleep(500);
  await clickText(cdp, '资金流水', true); await sleep(400);
  const fis = await txt();
  check('财政总览月度收支对账与偏差预警', fis.includes('月度收支对账') && fis.includes('预算执行偏差预警') && fis.includes('本月实际收入') && fis.includes('本月实际支出') && fis.includes('预算吻合度'));
  check('财政总览全量流水展示施政支出', fis.includes('全量资金流水台账') && fis.includes('民生支出') && fis.includes('政策起草') && fis.includes('累计入账'));
  await cdp.screenshot('.autotest/screenshots/v67-fiscal-reconcile.png');
  await clickText(cdp, '收入', true); await sleep(300);
  const fisIn = await txt();
  check('财政总览收入筛选生效', fisIn.includes('累计入账') && !fisIn.includes('民生支出'));
  check('财政总览无横向溢出', await noOverflow());

  // 信访中心档案页眉与办理进度
  await cdp.navigate(`${BASE}/petition-center`); await sleep(500);
  const pet = await txt();
  check('信访中心档案页眉与办理进度', /信档〔2020〕/.test(pet) && pet.includes('信访归档') && pet.includes('办理进度') && pet.includes('化解率'));
  check('信访中心无横向溢出', await noOverflow());
  await cdp.screenshot('.autotest/screenshots/v67-petition.png');
  await clickText(cdp, '个人申诉', false); await sleep(350);
  await clickText(cdp, '点击查看处置方案', false); await sleep(350);
  await clickText(cdp, '调解化解', false); await sleep(900);
  const petDb = await db();
  check('信访处置归档不回归', (await cdp.evaluate(`(() => JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}').tables.petition_events?.length||0)()`)) >= 1, { petition: petDb.days >= 0 });

  // 突发事件档案页眉与摘要
  await cdp.navigate(`${BASE}/events`); await sleep(500);
  await cdp.screenshot('.autotest/screenshots/v67-events.png');
  const ev = await txt();
  check('突发事件档案页眉与应急摘要', /应档〔2020〕/.test(ev) && ev.includes('应急督办') && ev.includes('应急档案摘要'));
  check('突发事件无横向溢出', await noOverflow());

  // 月度推进后真实流水包含月度结算收入
  await cdp.navigate(`${BASE}/home`); await sleep(350);
  await clickText(cdp, '手动推进', true); await sleep(1600);
  cur = await db();
  check('月度结算收入写入资金流水', cur.finance.ledger?.some(l => l.type === 'revenue' && l.title.includes('月度结算')) && Math.abs(cur.fund - cur.finance.fund_balance) < 0.01, { fund: cur.fund, ledger: cur.finance.ledger?.length });

  check('运行时错误=0', cdp.events.exceptions.length === 0 && cdp.events.consoleErrors.length === 0, { exceptions: cdp.events.exceptions, consoleErrors: cdp.events.consoleErrors });
} catch (e) {
  check('脚本执行无异常', false, { error: String(e) });
} finally {
  writeFileSync('.autotest/round-qa/v67-qa-results.json', JSON.stringify(checks, null, 2));
  await cdp.close();
}
