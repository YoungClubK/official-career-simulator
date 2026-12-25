// 第 4 轮新功能深度 QA：日历倒计时、真实四维走势、成就自动授予、组织树与徽章详情
import { writeFileSync } from 'node:fs';
import { launchCDP, sleep } from '../cdp.mjs';
import { createSave, clickText } from './smoke-all.mjs';

const BASE = process.argv[2] || 'http://localhost:8081';
const cdp = await launchCDP({ port: 9367, width: 430, height: 932 });
const checks = [];
const check = (name, pass, detail) => { checks.push({ name, pass, detail }); console.log((pass ? 'PASS' : 'FAIL') + ' ' + name, detail ? JSON.stringify(detail).slice(0, 200) : ''); };
const text = () => cdp.evaluate('document.body.innerText');
const db = () => cdp.evaluate(`(() => { const d=JSON.parse(localStorage.getItem('GAME_LOCAL_DB_V1')||'{}'); return { hist:d.tables.player_saves?.[0]?.governance_history||[], ach:d.tables.player_achievements||[] }; })()`);

try {
  await createSave(cdp, 'QA组织官');

  // 1. 日历临期任务倒计时不再出现负数
  await cdp.navigate(`${BASE}/calendar`); await sleep(650);
  const cal0 = await text();
  const neg = cal0.match(/剩\s*-\d+\s*天/g);
  check('日历无负数倒计时', !neg && (!cal0.includes('临期任务') || /剩 \d+ 天|今日截止/.test(cal0)), { neg, sample: cal0.slice(cal0.indexOf('临期任务'), cal0.indexOf('全部')) });

  // 2. 组织树与档案页眉
  await cdp.navigate(`${BASE}/departments`); await sleep(650);
  const dept = await text();
  check('职能管理档案页眉与配备概览', /政组〔\d{4}〕14号/.test(dept) && dept.includes('正职配备率') && dept.includes('平均能力'));
  await clickText(cdp, '组织树', true); await sleep(400);
  const tree = await text();
  check('干部人事组织树', tree.includes('干部人事组织树') && tree.includes('本级主官') && tree.includes('派出所'), { len: tree.length });

  // 3. 推进 4 个月，检查真实历史采样与成就自动授予；等待异步落库完成
  for (let i = 0; i < 4; i++) {
    await cdp.navigate(`${BASE}/home`); await sleep(400);
    await clickText(cdp, '手动推进', true); await sleep(1300);
    for (let w = 0; w < 10; w++) {
      const s = await db();
      if ((s.hist.length >= i + 2) && (s.ach.length > 0 || i < 2)) break;
      await sleep(300);
    }
    if ((await text()).includes('成就达成')) { await clickText(cdp, '收下嘉奖', true); await sleep(250); }
  }
  const state = await db();
  check('真实月度治理历史采样', state.hist.length >= 5, { points: state.hist.length, lastDay: state.hist.at(-1)?.day });
  check('成就自动授予并落库', state.ach.length >= 1, { keys: state.ach.map(a => a.achievement_key) });

  // 4. 成就墙：筛选与徽章详情弹窗
  await cdp.navigate(`${BASE}/achievements`); await sleep(650);
  const achText = await text();
  check('成就墙档案文号与新解锁标记', /荣档〔\d{4}〕050号/.test(achText) && (achText.includes('新解锁') || achText.includes('已获')));
  await clickText(cdp, '初入仕途', false); await sleep(350);
  const modal = await text();
  check('徽章详情弹窗', modal.includes('荣誉档案 · 徽章详情') && modal.includes('归档收起'));
  await clickText(cdp, '归档收起', true); await sleep(250);
  await clickText(cdp, '□ 仅看已解锁', true); await sleep(350);
  const filtered = await text();
  const shown = filtered.match(/徽章陈列 · (\d+) 枚/)?.[1];
  const unlockedN = filtered.match(/已解锁 (\d+) \/ \d+ 枚/)?.[1];
  check('仅看已解锁筛选', filtered.includes('✓ 仅看已解锁') && shown === unlockedN && Number(shown) >= 1, { shown, unlockedN });

  // 5. 关键页面公文式页眉 + 无溢出 + 运行时错误
  for (const r of ['tasks', 'calendar', 'departments', 'achievements', 'home']) {
    await cdp.navigate(`${BASE}/${r}`); await sleep(500);
    const info = await cdp.evaluate(`({sw:document.documentElement.scrollWidth, iw:window.innerWidth, len:document.body.innerText.length})`);
    check(`${r} 无横向溢出`, info.sw <= info.iw + 2 && info.len > 20, info);
  }
  check('运行时错误=0', cdp.events.exceptions.length + cdp.events.consoleErrors.length === 0, { exceptions: cdp.events.exceptions, consoleErrors: cdp.events.consoleErrors });
  writeFileSync(new URL('./feature-qa-results.json', import.meta.url), JSON.stringify(checks, null, 2));
  process.exit(checks.every(c => c.pass) ? 0 : 1);
} finally { await cdp.close(); }
