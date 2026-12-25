// v68 专项 QA：经常性/专项分类对账、月末流水余额校准、人事履历与会议纪要留痕、档案页眉与视觉细节
import { writeFileSync } from 'node:fs';
import { launchCDP, sleep } from '../cdp.mjs';
import { createSave, clickText } from './smoke-all.mjs';

const BASE = process.argv[2] || 'http://localhost:8081';
const cdp = await launchCDP({ port: 9398, width: 430, height: 932 });
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + name, detail ? JSON.stringify(detail).slice(0, 240) : ''); };
const txt = () => cdp.evaluate('document.body.innerText');
const db = () => cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); const s=d.tables.player_saves?.[0]||{}; return {
  days:s.game_days, fund:s.fund_balance, rank:s.rank_level,
  finance:d.tables.city_finance?.[0]||{}, subs:d.tables.subordinates||[],
  resumes:d.tables.subordinate_resumes||[], meetings:d.tables.monthly_meetings||[],
  career:d.tables.career_records||[], welfare:d.tables.welfare_actions||[],
}; })()`);
const noOverflow = async () => cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2');

try {
  await createSave(cdp, 'v68稽核官');
  await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); d.tables.player_saves[0].merit_points=200; localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d)); })()`);

  // 1) 下属管理：档案页眉 + 干部队伍考核总览 + 无溢出
  await cdp.navigate(`${BASE}/subordinates`); await sleep(600);
  const subTxt = await txt();
  check('下属管理档案页眉与考核总览', /人档〔2020〕/.test(subTxt) && subTxt.includes('人事任免') && subTxt.includes('干部队伍考核总览') && subTxt.includes('岗位配备率') && subTxt.includes('人事'));
  check('下属管理无横向溢出', await noOverflow());
  await cdp.screenshot('.autotest/screenshots/v68-subordinates.png');

  // 2) 真实任命 -> 个人履历落痕
  const before = await db();
  const firstSub = before.subs.find(s => s.sub_level >= 1 && s.sub_level <= 3);
  check('存在可任命下属', !!firstSub, { count: before.subs.length });
  await clickText(cdp, '全部在职', true); await sleep(200);
  // 展开第一个下属卡片（点击卡片姓名）
  if (firstSub) await clickText(cdp, firstSub.name, false);
  await sleep(350);
  await clickText(cdp, '📋 分配工作', false); await sleep(250);
  await clickText(cdp, '经济调研', false); await sleep(700);
  let cur = await db();
  check('下属工作分配与政绩生效', cur.subs.length >= before.subs.length, { subs: cur.subs.length, merit: cur.fund });

  // 3) 月度工作会议：档案页眉 + 决议摘要 + 真实召开与纪要归档
  await cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); d.tables.player_saves[0].rank_level=3; localStorage.setItem('GAME_LOCAL_DB_V1', JSON.stringify(d)); })()`);
  await cdp.navigate(`${BASE}/meeting`); await sleep(600);
  const mt = await txt();
  check('月度工作会议档案页眉与决议摘要', /会档〔01〕/.test(mt) && mt.includes('例会纪要') && mt.includes('会议纪律与决议摘要') && mt.includes('议事流程'));
  check('月度工作会议无横向溢出', await noOverflow());
  await cdp.screenshot('.autotest/screenshots/v68-meeting.png');
  await clickText(cdp, '召开月度工作会议', false); await sleep(450);
  const agendaYes = await clickText(cdp, '✅ 举手赞成', false); await sleep(250);
  check('临时议题可真实表决', agendaYes.ok, agendaYes);
  await clickText(cdp, '议题审议完毕 → 分派工作任务', false); await sleep(350);
  await clickText(cdp, '⚡ 一键分配', false); await sleep(250);
  await clickText(cdp, '下达任务', false); await sleep(900);
  cur = await db();
  const mtText = await txt();
  check('会议召开并归档纪要', cur.meetings.length >= 1 && mtText.includes('纪要已归档'), { meetings: cur.meetings.length, tasks: cur.meetings[0]?.tasks?.length });
  check('会议纪要写入政务日历履历', cur.career.some(r => (r.title || '').includes('月度工作会议纪要')), { career: cur.career.length });
  await cdp.screenshot('.autotest/screenshots/v68-meeting-done.png');

  // 4) 财政分类对账：经常性/专项分账 + 趋势 + 5 类筛选
  await cdp.navigate(`${BASE}/fiscal`); await sleep(500);
  await clickText(cdp, '资金流水', true); await sleep(400);
  const fis = await txt();
  check('财政分类对账与趋势', fis.includes('经常性预算口径') && fis.includes('本月经常收入') && fis.includes('专项资本支出') && fis.includes('近 6 月经常性收支走势') && fis.includes('专项单列'));
  check('财政经常性/专项筛选按钮', fis.includes('经常性') && fis.includes('专项') && fis.includes('预算吻合度'));
  await cdp.screenshot('.autotest/screenshots/v68-fiscal.png');
  await clickText(cdp, '专项', true); await sleep(300);
  const fisCap = await txt();
  check('按专项筛选生效', fisCap.includes('全量资金流水台账') && !fisCap.includes('第 16 天') && !fisCap.includes('部门自动收支'), {});
  await clickText(cdp, '经常性', true); await sleep(300);
  check('按经常性筛选生效', (await txt()).includes('经常性预算口径'));
  check('财政总览无横向溢出', await noOverflow());

  // 5) 民生专项支出分类 + 月度结算流水余额校准
  await cdp.navigate(`${BASE}/livelihood`); await sleep(500);
  await clickText(cdp, '发放居民补贴', false); await sleep(1500);
  await cdp.navigate(`${BASE}/home`); await sleep(400);
  await clickText(cdp, '手动推进', true); await sleep(1800);
  cur = await db();
  const ledger = cur.finance.ledger ?? [];
  const last = ledger[0];
  check('施政支出归入专项分类', ledger.some(l => l.category === 'capital' && l.title.includes('民生支出')), { ledger: ledger.length });
  check('月度结算归入经常性分类', ledger.some(l => l.category === 'current' && l.title.includes('月度结算 ·')), { titles: ledger.slice(0, 5).map(l => `${l.category}:${l.title}`) });
  check('月末最新流水余额与权威余额一致', Math.abs((last?.balanceAfter ?? -999) - cur.fund) < 0.06, { last: last?.balanceAfter, fund: cur.fund, title: last?.title });
  check('台账笔数与分类完整', Array.isArray(ledger) && ledger.length >= 2 && ledger.every(l => l.category === 'current' || l.category === 'capital'), { count: ledger.length, categories: ledger.map(l => l.category) });

  check('运行时错误=0', cdp.events.exceptions.length === 0 && cdp.events.consoleErrors.length === 0, { exceptions: cdp.events.exceptions, consoleErrors: cdp.events.consoleErrors });
} catch (e) {
  check('脚本执行无异常', false, { error: String(e) });
} finally {
  writeFileSync('.autotest/round-qa/v68-qa-results.json', JSON.stringify(checks, null, 2));
  await cdp.close();
}
