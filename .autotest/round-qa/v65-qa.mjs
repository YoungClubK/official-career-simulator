// v65 专项 QA：金融台账一致性、重复存档清理、部门科员编制、成就时间线/稀有度筛选、档案页眉推广
import { writeFileSync } from 'node:fs';
import { launchCDP, sleep } from '../cdp.mjs';
import { createSave, clickText } from './smoke-all.mjs';

const BASE = process.argv[2] || 'http://localhost:8081';
const cdp = await launchCDP({ port: 9395, width: 430, height: 932 });
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + name, detail ? JSON.stringify(detail).slice(0, 180) : ''); };
const txt = () => cdp.evaluate('document.body.innerText');
const db = () => cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); const s=d.tables.player_saves?.[0]||{}; return { saves:d.tables.player_saves?.length||0, days:s.game_days, fund:s.fund_balance, finance:d.tables.city_finance?.[0], ach:d.tables.player_achievements||[], subs:d.tables.subordinates||[] }; })()`);
const noOverflow = async () => cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2');

try {
  await createSave(cdp, 'v65验收官');
  check('单存档唯一性', (await db()).saves === 1, { saves: (await db()).saves });

  // 1. 金融：贷款后权威余额与台账同步，债务=活跃贷款本金
  await cdp.navigate(`${BASE}/finance`); await sleep(450);
  await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); d.tables.city_finance=[]; localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d)); })()`);
  await sleep(120);
  await clickText(cdp, '银行贷款', true); await sleep(300);
  await clickText(cdp, '申请贷款', false); await sleep(900);
  let s = await db();
  check('贷款后资金/台账一致', Math.abs(s.fund - s.finance.fund_balance) < 0.01 && s.fund === 1000, { fund: s.fund, ledger: s.finance.fund_balance });
  check('未偿债务按活跃本金计算', s.finance.debt_total === 500, { debt: s.finance.debt_total });

  // 2. 月供扣款后仍一致（推进 3 个月）
  for (let i = 0; i < 3; i++) {
    await cdp.navigate(`${BASE}/home`); await sleep(280);
    await clickText(cdp, '手动推进', true); await sleep(1050);
    if ((await txt()).includes('成就达成')) { await clickText(cdp, '收下嘉奖', true); await sleep(150); }
  }
  s = await db();
  check('月供结算后资金/台账一致', Math.abs(s.fund - s.finance.fund_balance) < 0.01, { fund: s.fund, ledger: s.finance.fund_balance, days: s.days });
  check('月供后债务仍按活跃本金计算', s.finance.debt_total === 500, { debt: s.finance.debt_total });

  // 3. 一键分配后科员编制统计（仅 staff，不含正职）
  await cdp.navigate(`${BASE}/departments`); await sleep(450);
  await clickText(cdp, '一键分配空缺部门', false); await sleep(900);
  await clickText(cdp, '组织树', true); await sleep(350);
  const deptText = await txt();
  const staffSubs = await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); return d.tables.subordinates.filter(x=>x.is_appointed && x.dept_position==='staff' && x.appointed_dept).length; })()`);
  const shownStaff = (deptText.match(/在编 (\d+) 人/g) ?? []).map(m => Number(m.match(/在编 (\d+) 人/)[1]));
  const shownTotal = shownStaff.reduce((a, b) => a + b, 0);
  check('组织树在编人数仅统计科员', staffSubs > 0 && shownTotal === staffSubs && shownTotal < s.subs.length, { staffSubs, shownTotal, allSubs: s.subs.length, shownStaff });
  check('组织树无横向溢出', await noOverflow());

  // 4. 成就：注入一条已授勋记录以确定性验证时间线/日期/稀有度筛选
  await cdp.evaluate(`(() => {
    const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}');
    const save=d.tables.player_saves[0];
    d.tables.player_achievements=[{ id:'qa_ach_1', save_id:save.id, user_id:'local-player', achievement_key:'livelihood_good', category:'city', title:'民生改善', description:'民生满意度达到 60 以上。', game_day:90, created_at:new Date().toISOString() }];
    localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d));
  })()`);
  await cdp.navigate(`${BASE}/monthly-report`); await sleep(400);
  await cdp.navigate(`${BASE}/`); await sleep(700);
  await cdp.navigate(`${BASE}/achievements`); await sleep(650);
  const achText = await txt();
  check('成就档案页眉与授勋日期', achText.includes('荣档〔2020〕050号') && achText.includes('授勋于第 90 天'), { ach: (await db()).ach.length });
  await clickText(cdp, '稀有', true); await sleep(250);
  check('稀有度筛选', (await txt()).includes('徽章陈列 · 22 枚'));
  await clickText(cdp, '全部稀有度', true); await sleep(250);
  const toggled = await cdp.evaluate(`(() => { const els=Array.from(document.querySelectorAll('div,button,span,a')); const el=els.find(e=>e.children.length===0 && e.textContent.trim().startsWith('🕰 授勋时间线')); if(!el) return 'NOTFOUND'; let p=el; for(let i=0;i<4&&p;i++){if(p.onclick){p.click();return 'CLICKED';}p=p.parentElement;} return 'NOHANDLER'; })()`);
  await sleep(350);
  const tl = await txt();
  check('授勋时间线', tl.includes('授勋时间线 · 1 条') && tl.includes('第 90 天') && /\S+ 民生/.test(tl), { toggled, len: tl.length, snippet: tl.slice(0, 260) });
  check('成就墙无横向溢出', await noOverflow());

  // 5. 档案页眉推广：工作报告与述职 / 仕途履历
  await cdp.navigate(`${BASE}/monthly-report`); await sleep(450);
  const mr = await txt();
  check('工作报告档案页眉与三标签', /政报〔2020〕/.test(mr) && mr.includes('月度报告') && mr.includes('年度KPI') && mr.includes('述职报告'));
  check('工作报告无横向溢出', await noOverflow());
  await cdp.navigate(`${BASE}/career-history`); await sleep(450);
  const ch = await txt();
  check('仕途履历档案页眉', /履档〔2020〕/.test(ch) && ch.includes('干部履历'));
  check('仕途履历无横向溢出', await noOverflow());

  check('运行时错误=0', cdp.events.exceptions.length === 0 && cdp.events.consoleErrors.length === 0, { exceptions: cdp.events.exceptions, consoleErrors: cdp.events.consoleErrors });
} catch (e) {
  check('脚本执行无异常', false, { error: String(e) });
} finally {
  writeFileSync('.autotest/round-qa/v65-qa-results.json', JSON.stringify(checks, null, 2));
  await cdp.close();
}
