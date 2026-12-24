// v66 专项 QA：财政在编口径一致、资金流水台账、提前结清贷款、投资到期收益、档案页眉推广
import { writeFileSync } from 'node:fs';
import { launchCDP, sleep } from '../cdp.mjs';
import { createSave, clickText } from './smoke-all.mjs';

const BASE = process.argv[2] || 'http://localhost:8081';
const cdp = await launchCDP({ port: 9396, width: 430, height: 932 });
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + name, detail ? JSON.stringify(detail).slice(0, 220) : ''); };
const txt = () => cdp.evaluate('document.body.innerText');
const db = () => cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); const s=d.tables.player_saves?.[0]||{}; return {
  saves:d.tables.player_saves?.length||0, days:s.game_days, fund:s.fund_balance,
  finance:d.tables.city_finance?.[0]||{}, subs:d.tables.subordinates||[],
}; })()`);
const noOverflow = async () => cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2');

try {
  await createSave(cdp, 'v66财政官');

  // 1. 档案页眉推广检查（finance / fiscal / dept-detail）
  await cdp.navigate(`${BASE}/finance`); await sleep(500);
  const fin = await txt();
  check('城市金融档案页眉与文号', /金档〔2020〕/.test(fin) && fin.includes('财政印鉴') && fin.includes('资金流水台账'));
  check('城市金融无横向溢出', await noOverflow());

  await cdp.navigate(`${BASE}/fiscal`); await sleep(500);
  const fis = await txt();
  check('财政总览档案页眉与稳健度', /财综〔2020〕/.test(fis) && fis.includes('财政决算') && fis.includes('财政稳健度'));
  check('财政总览无横向溢出', await noOverflow());

  await cdp.navigate(`${BASE}/dept-detail?type=police`); await sleep(500);
  const dd = await txt();
  check('部门详情档案页眉与职能文号', /政部〔2020〕/.test(dd) && dd.includes('公安局') && dd.includes('部门职能'));
  check('部门详情无横向溢出', await noOverflow());

  // 2. 一键分配后，财政总览在编人数与组织树/财政汇总完全一致（仅 staff）
  await cdp.navigate(`${BASE}/departments`); await sleep(450);
  await clickText(cdp, '一键分配空缺部门', false); await sleep(900);
  await clickText(cdp, '组织树', true); await sleep(300);
  const tree = await txt();
  const treeStaff = (tree.match(/在编 (\d+) 人/g) ?? []).reduce((s, m) => s + Number(m.match(/\d+/)[0]), 0);
  await cdp.navigate(`${BASE}/fiscal`); await sleep(500);
  await clickText(cdp, '支出明细', true); await sleep(400);
  const exp = await txt();
  const staffLine = exp.match(/共 (\d+) 人在编/)?.[1];
  const s = await db();
  const staffSubs = s.subs.filter(x => x.is_appointed && x.dept_position === 'staff' && x.appointed_dept).length;
  check('财政在编人数与组织树口径一致', staffSubs > 0 && treeStaff === staffSubs && Number(staffLine) === staffSubs, { staffSubs, treeStaff, fiscalStaff: staffLine });

  // 3. 贷款 → 资金流水留痕 → 提前结清 → 债务清零
  await cdp.navigate(`${BASE}/finance`); await sleep(450);
  await clickText(cdp, '银行贷款', true); await sleep(250);
  await clickText(cdp, '申请贷款', false); await sleep(800);
  let cur = await db();
  check('贷款入账写入资金流水', cur.finance.ledger?.some(l => l.type === 'loan' && l.amount === 500) && Math.abs(cur.fund - cur.finance.fund_balance) < 0.01, { ledger: cur.finance.ledger?.length, fund: cur.fund });
  await clickText(cdp, '资金概览', true); await sleep(250);
  await clickText(cdp, '提前结清本金', false); await sleep(800);
  cur = await db();
  check('提前结清贷款后债务与余额一致', cur.finance.debt_total === 0 && Math.abs(cur.fund - cur.finance.fund_balance) < 0.01 && cur.finance.ledger?.some(l => l.type === 'repay'), { debt: cur.finance.debt_total, fund: cur.fund, ledger: cur.finance.ledger?.length });

  // 4. 投资集团 + 启动投资 + 月度收益计提 + 到期收益兑现
  await clickText(cdp, '招商投资', true); await sleep(250);
  await clickText(cdp, '立即成立', true); await sleep(700);
  // 注入充足资金以保证可投资，统一写入权威余额
  await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); d.tables.player_saves[0].fund_balance=10000; d.tables.city_finance[0].fund_balance=10000; localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d)); })()`);
  await cdp.navigate(`${BASE}/monthly-report`); await sleep(350);
  await cdp.navigate(`${BASE}/finance`); await sleep(450);
  await clickText(cdp, '招商投资', true); await sleep(300);
  await clickText(cdp, '启动投资项目', false); await sleep(800);
  cur = await db();
  check('投资拨付后资金与台账一致', cur.finance.investments?.length === 1 && Math.abs(cur.fund - cur.finance.fund_balance) < 0.01 && cur.finance.ledger?.some(l => l.type === 'invest'), { inv: cur.finance.investments?.length, fund: cur.fund, ledger: cur.finance.ledger?.length });

  // 注入到期项目（180天周期，当前第1天 → 设 endDay=30），推进 1 个月
  await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); const f=d.tables.city_finance[0]; f.investments[0].endDay=30; localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d)); })()`);
  await cdp.navigate(`${BASE}/home`); await sleep(350);
  await clickText(cdp, '手动推进', true);
  for (let w = 0; w < 12; w++) {
    await sleep(350);
    const probe = await db();
    if (probe.days >= 30 && Math.abs(probe.fund - probe.finance.fund_balance) < 0.01) { cur = probe; break; }
    cur = probe;
  }
  if ((await txt()).includes('成就达成')) { await clickText(cdp, '收下嘉奖', true); await sleep(200); }
  const inv = cur.finance.investments?.[0];
  check('投资到期收益兑现并落账', inv?.status === 'done' && (inv.profit ?? 0) > 0 && cur.finance.ledger?.some(l => l.type === 'profit') && Math.abs(cur.fund - cur.finance.fund_balance) < 0.01, { status: inv?.status, profit: inv?.profit, fund: cur.fund, ledger: cur.finance.ledger?.length, curBalance: cur.finance.fund_balance });

  await cdp.navigate(`${BASE}/finance`); await sleep(450);
  await clickText(cdp, '资金概览', true); await sleep(300);
  const fin2 = await txt();
  check('资金概览展示台账与累计收益', fin2.includes('资金流水台账') && fin2.includes('累计收益'), { hasLedger: fin2.includes('资金流水台账'), hasProfit: fin2.includes('累计收益') });
  check('城市金融页面无横向溢出', await noOverflow());

  check('运行时错误=0', cdp.events.exceptions.length === 0 && cdp.events.consoleErrors.length === 0, { exceptions: cdp.events.exceptions, consoleErrors: cdp.events.consoleErrors });
} catch (e) {
  check('脚本执行无异常', false, { error: String(e) });
} finally {
  writeFileSync('.autotest/round-qa/v66-qa-results.json', JSON.stringify(checks, null, 2));
  await cdp.close();
}
