// 专项整治行动 — 五大专项行动 / 派系协调加成 / 冷却机制 / 整治成果档案

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';

// ============ 类型定义 ============
type CampaignKey = 'crime' | 'ecology' | 'food' | 'illegal_build' | 'traffic';
type CampaignPhase = 'prepare' | 'active' | 'summary';
type FactionBonus = { key: 'reform' | 'pragmatic'; label: string; require: number; desc: string; bonusDesc: string };

interface CampaignDef {
  key: CampaignKey;
  name: string;
  icon: string;
  desc: string;
  tagline: string;
  color: string;
  bg: string;
  cooldown: number; // 冷却天数
  fundCost: number;
  effects: { label: string; delta: number; field: 'cityGdp' | 'cityLivelihood' | 'cityEcology' | 'cityBusiness' | 'securityIndex' | 'bossFavor' | 'reformFaction' | 'pragmaticFaction' }[];
  riskDesc: string; // 副作用说明
  factionBonus: FactionBonus;
  phases: { phase: CampaignPhase; label: string; duration: string; desc: string }[];
}

interface CampaignRecord {
  key: CampaignKey;
  day: number;
  meritGain: number;
  factionUsed: boolean;
}

// ============ 专项行动库 ============
const CAMPAIGNS: CampaignDef[] = [
  {
    key: 'crime',
    name: '扫黑除恶专项行动',
    icon: '🚔',
    desc: '依法打击黑恶势力，清除辖区涉黑组织，整治"保护伞"问题，净化社会治安环境。',
    tagline: '维护社会公平正义，打击黑恶保护伞',
    color: '#A62121',
    bg: '#FFEBEE',
    cooldown: 90,
    fundCost: 40,
    effects: [
      { label: '治安指数', delta: 15, field: 'securityIndex' },
      { label: '民生指数', delta: 5, field: 'cityLivelihood' },
      { label: '上司好感', delta: 6, field: 'bossFavor' },
      { label: '营商指数', delta: -3, field: 'cityBusiness' },
    ],
    riskDesc: '大规模执法行动可能短期影响营商环境，部分企业反映执法过于严格。',
    factionBonus: { key: 'pragmatic', label: '务实派支持', require: 50, desc: '务实派≥50可激活派系协调', bonusDesc: '治安+5，上司好感再+3，务实派+5' },
    phases: [
      { phase: 'prepare', label: '部署阶段', duration: '0-15天', desc: '成立专案组，摸排线索，协调公检法机关联合行动。' },
      { phase: 'active', label: '打击阶段', duration: '15-60天', desc: '集中收网，依法打处涉黑涉恶人员，同步开展"打伞破网"。' },
      { phase: 'summary', label: '总结阶段', duration: '60-90天', desc: '形成战报，公开通报成果，建立长效防范机制。' },
    ],
  },
  {
    key: 'ecology',
    name: '环保专项整治行动',
    icon: '🌿',
    desc: '对辖区高污染企业实施限产停产，开展饮用水源保护专项检查，集中整治黑臭水体。',
    tagline: '守护绿水青山，打赢蓝天保卫战',
    color: '#2A7A3B',
    bg: '#E8F5E9',
    cooldown: 60,
    fundCost: 30,
    effects: [
      { label: '生态指数', delta: 18, field: 'cityEcology' },
      { label: '民生指数', delta: 4, field: 'cityLivelihood' },
      { label: '上司好感', delta: 5, field: 'bossFavor' },
      { label: 'GDP增长', delta: -5, field: 'cityGdp' },
      { label: '营商指数', delta: -5, field: 'cityBusiness' },
    ],
    riskDesc: '限产整治将短期压缩工业产值，部分企业主反映经营压力增大，需做好安抚工作。',
    factionBonus: { key: 'reform', label: '改革派支持', require: 40, desc: '改革派≥40可激活派系协调', bonusDesc: '生态+8，改革派+8，上司好感再+2' },
    phases: [
      { phase: 'prepare', label: '排查阶段', duration: '0-10天', desc: '组织环保、水利等部门联合排查，建立污染源清单。' },
      { phase: 'active', label: '整治阶段', duration: '10-45天', desc: '对超标企业实施限期整改，对拒不整改者依法停产。' },
      { phase: 'summary', label: '验收阶段', duration: '45-60天', desc: '开展环保达标验收，对整改到位企业解除限制，公布整治成果。' },
    ],
  },
  {
    key: 'food',
    name: '食品安全专项整治',
    icon: '🥗',
    desc: '对农贸市场、餐饮门店、学校食堂、冷链物流开展全链条排查，严打食品安全违法行为。',
    tagline: '让群众吃得安心、放心、舒心',
    color: '#B36800',
    bg: '#FDF6ED',
    cooldown: 45,
    fundCost: 20,
    effects: [
      { label: '民生指数', delta: 10, field: 'cityLivelihood' },
      { label: '上司好感', delta: 4, field: 'bossFavor' },
      { label: '营商指数', delta: -2, field: 'cityBusiness' },
    ],
    riskDesc: '整治期间部分食品经营户暂停营业，引发少量经营者投诉，需做好政策解释。',
    factionBonus: { key: 'pragmatic', label: '务实派支持', require: 35, desc: '务实派≥35可激活派系协调', bonusDesc: '民生+5，务实派+5，上司好感再+2' },
    phases: [
      { phase: 'prepare', label: '摸底阶段', duration: '0-7天', desc: '对辖区食品经营主体开展全面排查登记，确定重点检查对象。' },
      { phase: 'active', label: '整治阶段', duration: '7-35天', desc: '对违规行为依法处罚，曝光典型案例，开展食品安全宣传。' },
      { phase: 'summary', label: '固化阶段', duration: '35-45天', desc: '总结整治成果，推动建立餐饮业诚信档案长效管理机制。' },
    ],
  },
  {
    key: 'illegal_build',
    name: '违法建筑专项清查',
    icon: '🏗️',
    desc: '对辖区违法占地、违规加建、违法用地等问题进行集中清查整治，维护土地管理秩序。',
    tagline: '守护红线意识，规范土地利用秩序',
    color: '#9B7340',
    bg: '#FDF6ED',
    cooldown: 75,
    fundCost: 25,
    effects: [
      { label: '民生指数', delta: 6, field: 'cityLivelihood' },
      { label: '政绩指标', delta: 8, field: 'bossFavor' },
      { label: '营商指数', delta: -4, field: 'cityBusiness' },
    ],
    riskDesc: '强制拆违过程中可能引发当事人抗拒，需做好社会稳定工作，防范群体性事件。',
    factionBonus: { key: 'reform', label: '改革派支持', require: 45, desc: '改革派≥45可激活派系协调', bonusDesc: '民生+5，改革派+6，上司好感再+3' },
    phases: [
      { phase: 'prepare', label: '普查阶段', duration: '0-15天', desc: '城管、自然资源等部门联合开展违建普查，建立整治台账。' },
      { phase: 'active', label: '拆违阶段', duration: '15-55天', desc: '发出限期整改通知，对逾期不拆除的依法强制拆除。' },
      { phase: 'summary', label: '建档阶段', duration: '55-75天', desc: '对清理地块进行规范管理，建立防止违建反弹长效机制。' },
    ],
  },
  {
    key: 'traffic',
    name: '交通秩序专项整治',
    icon: '🚦',
    desc: '集中整治闯红灯、超速、酒驾、货车超载等交通违法行为，大力改善道路通行秩序。',
    tagline: '文明出行，守护每一条回家的路',
    color: '#1D2D44',
    bg: '#E8EDF5',
    cooldown: 30,
    fundCost: 15,
    effects: [
      { label: '治安指数', delta: 8, field: 'securityIndex' },
      { label: '民生指数', delta: 7, field: 'cityLivelihood' },
      { label: '上司好感', delta: 3, field: 'bossFavor' },
    ],
    riskDesc: '大规模整治期间部分市民对执法力度表示不满，短期内投诉量可能上升。',
    factionBonus: { key: 'pragmatic', label: '务实派支持', require: 30, desc: '务实派≥30可激活派系协调', bonusDesc: '治安+4，民生+3，务实派+4' },
    phases: [
      { phase: 'prepare', label: '部署阶段', duration: '0-5天', desc: '确定重点路段和违法行为类型，配齐执法力量和设备。' },
      { phase: 'active', label: '执法阶段', duration: '5-22天', desc: '全天候执法，重点整治"两客一危"和城区重点路口乱象。' },
      { phase: 'summary', label: '巩固阶段', duration: '22-30天', desc: '总结整治成效，推动交通文明宣教进社区、进学校。' },
    ],
  },
];

const PHASE_COLOR: Record<CampaignPhase, string> = {
  prepare: '#1D2D44',
  active: '#A62121',
  summary: '#2A7A3B',
};

// ============ 辅助函数 ============
function getCooldownLeft(key: CampaignKey, records: CampaignRecord[], gameDays: number, cd: number): number {
  const last = records.filter(r => r.key === key).sort((a, b) => b.day - a.day)[0];
  if (!last) return 0;
  return Math.max(0, cd - (gameDays - last.day));
}

function getMeritGain(c: CampaignDef, useBonus: boolean): number {
  const base = c.fundCost * 2 + c.effects.reduce((s, e) => s + Math.abs(e.delta), 0);
  return base + (useBonus ? 15 : 0);
}

// ============ 主组件 ============
export default function SpecialCampaignScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();

  const [records, setRecords] = useState<CampaignRecord[]>([]);
  const [selected, setSelected] = useState<CampaignDef | null>(null);
  const [useBonus, setUseBonus] = useState(false);
  const [acting, setActing] = useState(false);
  const [msg, setMsg] = useState('');
  const [view, setView] = useState<'list' | 'detail' | 'records'>('list');

  useFocusEffect(useCallback(() => {
    setView('list');
  }, []));

  if (!save) return null;

  const showMsg = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 3500);
  };

  // ---- 执行专项行动 ----
  const handleLaunch = async (c: CampaignDef) => {
    if (acting) return;
    if (save.fundBalance < c.fundCost) {
      showMsg(`💰 资金不足，需 ${c.fundCost} 万元`);
      return;
    }
    const cdLeft = getCooldownLeft(c.key, records, save.gameDays, c.cooldown);
    if (cdLeft > 0) {
      showMsg(`⏳ 冷却中，还需 ${cdLeft} 天`);
      return;
    }

    // 检查派系加成条件
    const factionVal = c.factionBonus.key === 'reform' ? save.reformFaction : save.pragmaticFaction;
    const canBonus = factionVal >= c.factionBonus.require;
    const applyBonus = useBonus && canBonus;

    setActing(true);

    // 计算指标变动
    const updates: Parameters<typeof updateGameSave>[0] = {
      fundBalance: save.fundBalance - c.fundCost,
      meritPoints: save.meritPoints + getMeritGain(c, applyBonus),
    };

    for (const eff of c.effects) {
      const base = (save[eff.field] as number) ?? 0;
      const newVal = Math.min(100, Math.max(0, base + eff.delta));
      (updates as Record<string, number>)[eff.field] = newVal;
    }

    // 派系加成
    if (applyBonus) {
      if (c.factionBonus.key === 'reform') {
        updates.reformFaction = Math.min(100, save.reformFaction + 8);
        updates.bossFavor = Math.min(100, (updates.bossFavor as number ?? save.bossFavor) + 2);
        updates.cityEcology = Math.min(100, ((updates.cityEcology as number) ?? save.cityEcology) + 8);
      } else {
        updates.pragmaticFaction = Math.min(100, save.pragmaticFaction + 5);
        updates.bossFavor = Math.min(100, (updates.bossFavor as number ?? save.bossFavor) + 3);
        updates.securityIndex = Math.min(100, ((updates.securityIndex as number) ?? save.securityIndex) + 5);
      }
    }

    await updateGameSave(updates);

    const newRecord: CampaignRecord = {
      key: c.key,
      day: save.gameDays,
      meritGain: getMeritGain(c, applyBonus),
      factionUsed: applyBonus,
    };
    setRecords(prev => [newRecord, ...prev]);

    const bonusNote = applyBonus ? `（含派系加成）` : '';
    showMsg(`✅ 「${c.name}」已正式启动${bonusNote}！政绩+${getMeritGain(c, applyBonus)}`);
    setActing(false);
    setView('list');
    setSelected(null);
  };

  // ============ 渲染 ============
  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="dark" />

      {/* 页头 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 56, paddingBottom: 16, paddingHorizontal: 20 }}>
        <Pressable onPress={() => { if (view !== 'list') { setView('list'); setSelected(null); } else { router.back(); } }} style={{ marginBottom: 10 }}>
          <Text style={{ color: '#a0b4cc', fontSize: 12 }}>{view !== 'list' ? '← 返回列表' : '← 返回主页'}</Text>
        </Pressable>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: 2 }}>专项整治行动</Text>
        <Text style={{ color: '#a0b4cc', fontSize: 11, marginTop: 4 }}>五大领域集中整治 · 派系协调加成 · 政绩显著提升</Text>
      </View>

      {/* 统计栏 */}
      <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#EDEBE6' }}>
        {[
          { label: '已开展', value: records.length, unit: '次' },
          { label: '政绩累计', value: records.reduce((s, r) => s + r.meritGain, 0), unit: 'pt' },
          { label: '派系协调', value: records.filter(r => r.factionUsed).length, unit: '次' },
        ].map(item => (
          <View key={item.label} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRightWidth: 1, borderRightColor: '#EDEBE6' }}>
            <Text style={{ fontSize: 18, fontWeight: '900', color: '#1D2D44', fontVariant: ['tabular-nums'] }}>{item.value}</Text>
            <Text style={{ fontSize: 10, color: '#888' }}>{item.label}</Text>
          </View>
        ))}
      </View>

      {/* 反馈消息 */}
      {msg !== '' && (
        <View style={{ margin: 14, marginBottom: 0, backgroundColor: '#1D2D44', padding: 10 }}>
          <Text style={{ color: '#fff', fontSize: 12, lineHeight: 18 }}>{msg}</Text>
        </View>
      )}

      {/* Tab */}
      <View style={{ flexDirection: 'row', marginHorizontal: 14, marginTop: 12, marginBottom: 4, borderWidth: 1, borderColor: '#D9D9D9' }}>
        {[{ k: 'list' as const, l: '行动库' }, { k: 'records' as const, l: `历史记录(${records.length})` }].map(t => (
          <Pressable key={t.k} onPress={() => { setView(t.k); setSelected(null); }}
            style={{ flex: 1, paddingVertical: 8, alignItems: 'center', backgroundColor: view === t.k ? '#1D2D44' : '#fff' }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: view === t.k ? '#fff' : '#595959' }}>{t.l}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="automatic">

        {/* ===== 行动详情视图 ===== */}
        {view === 'detail' && selected && (() => {
          const c = selected;
          const cdLeft = getCooldownLeft(c.key, records, save.gameDays, c.cooldown);
          const factionVal = c.factionBonus.key === 'reform' ? save.reformFaction : save.pragmaticFaction;
          const canBonus = factionVal >= c.factionBonus.require;
          const affordable = save.fundBalance >= c.fundCost;
          return (
            <View style={{ padding: 14, paddingBottom: 40 }}>
              {/* 行动标题卡 */}
              <View style={{ backgroundColor: c.color, padding: 16, marginBottom: 14 }}>
                <Text style={{ fontSize: 22, marginBottom: 4 }}>{c.icon}</Text>
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1, marginBottom: 4 }}>{c.name}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontStyle: 'italic' }}>"{c.tagline}"</Text>
              </View>

              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, marginBottom: 12 }}>
                <Text style={{ fontSize: 12, color: '#595959', lineHeight: 20 }}>{c.desc}</Text>
              </View>

              {/* 预期效果 */}
              <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 8 }}>预期效果</Text>
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, marginBottom: 12 }}>
                {c.effects.map(eff => (
                  <View key={eff.field} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ fontSize: 12, color: '#595959' }}>{eff.label}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: eff.delta > 0 ? '#2A7A3B' : '#A62121' }}>
                      {eff.delta > 0 ? '+' : ''}{eff.delta}
                    </Text>
                  </View>
                ))}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 12, color: '#595959' }}>政绩获得</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#9B7340' }}>+{getMeritGain(c, useBonus && canBonus)}</Text>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 12, color: '#595959' }}>资金消耗</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#A62121' }}>-{c.fundCost}万</Text>
                </View>
              </View>

              {/* 风险提示 */}
              <View style={{ backgroundColor: '#FDF6ED', borderWidth: 1, borderColor: '#C49A6C', padding: 12, marginBottom: 12 }}>
                <Text style={{ fontSize: 11, color: '#9B7340', fontWeight: '700', marginBottom: 4 }}>⚠️ 潜在风险</Text>
                <Text style={{ fontSize: 11, color: '#595959', lineHeight: 17 }}>{c.riskDesc}</Text>
              </View>

              {/* 派系协调 */}
              <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 8 }}>派系协调加成</Text>
              <Pressable
                onPress={() => canBonus && setUseBonus(v => !v)}
                style={{
                  backgroundColor: canBonus ? (useBonus ? c.color : '#fff') : '#f5f5f0',
                  borderWidth: 1, borderColor: canBonus ? c.color : '#D9D9D9',
                  padding: 12, marginBottom: 12,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: canBonus ? (useBonus ? '#fff' : c.color) : '#888888' }}>
                    {c.factionBonus.label}
                  </Text>
                  <View style={{ borderWidth: 1, borderColor: canBonus ? (useBonus ? '#fff' : c.color) : '#D9D9D9', paddingHorizontal: 6, paddingVertical: 1 }}>
                    <Text style={{ fontSize: 10, fontWeight: '600', color: canBonus ? (useBonus ? '#fff' : c.color) : '#888888' }}>
                      {canBonus ? (useBonus ? '✓ 已激活' : '可激活') : `需${c.factionBonus.require}点`}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 11, color: canBonus ? (useBonus ? 'rgba(255,255,255,0.85)' : '#595959') : '#888888', marginBottom: 2 }}>
                  {c.factionBonus.desc}（当前：{factionVal}）
                </Text>
                {canBonus && (
                  <Text style={{ fontSize: 11, fontWeight: '600', color: useBonus ? 'rgba(255,255,255,0.9)' : c.color }}>
                    额外：{c.factionBonus.bonusDesc}
                  </Text>
                )}
              </Pressable>

              {/* 行动阶段 */}
              <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 8 }}>行动阶段（共{c.cooldown}天）</Text>
              <View style={{ marginBottom: 14 }}>
                {c.phases.map(ph => (
                  <View key={ph.phase} style={{ flexDirection: 'row', gap: 12, marginBottom: 10 }}>
                    <View style={{ width: 6, backgroundColor: PHASE_COLOR[ph.phase], alignSelf: 'stretch' }} />
                    <View style={{ flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: PHASE_COLOR[ph.phase] }}>{ph.label}</Text>
                        <Text style={{ fontSize: 10, color: '#888' }}>{ph.duration}</Text>
                      </View>
                      <Text style={{ fontSize: 11, color: '#595959', lineHeight: 17 }}>{ph.desc}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* 冷却/启动按钮 */}
              {cdLeft > 0 ? (
                <View style={{ backgroundColor: '#f5f5f0', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, color: '#888', fontWeight: '700' }}>⏳ 冷却中（距离下次启动还需 {cdLeft} 天）</Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => void handleLaunch(c)}
                  disabled={acting || !affordable}
                  style={{ backgroundColor: affordable ? c.color : '#D9D9D9', padding: 14, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>
                    {acting ? '启动中…' : !affordable ? `资金不足（需${c.fundCost}万）` : `${c.icon} 正式启动专项行动`}
                  </Text>
                  {affordable && (
                    <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 3 }}>
                      消耗{c.fundCost}万元 · 冷却{c.cooldown}天 · 政绩+{getMeritGain(c, useBonus && canBonus)}
                    </Text>
                  )}
                </Pressable>
              )}
            </View>
          );
        })()}

        {/* ===== 行动库列表 ===== */}
        {view === 'list' && (
          <View style={{ padding: 14, paddingBottom: 40 }}>
            <Text style={{ fontSize: 11, color: '#888', marginBottom: 12 }}>
              五大专项整治领域 · 点击查看详情并启动
            </Text>
            {CAMPAIGNS.map(c => {
              const cdLeft = getCooldownLeft(c.key, records, save.gameDays, c.cooldown);
              const factionVal = c.factionBonus.key === 'reform' ? save.reformFaction : save.pragmaticFaction;
              const canBonus = factionVal >= c.factionBonus.require;
              const affordable = save.fundBalance >= c.fundCost;
              const lastRecord = records.find(r => r.key === c.key);
              return (
                <Pressable
                  key={c.key}
                  onPress={() => { setSelected(c); setView('detail'); setUseBonus(canBonus); }}
                  style={{
                    backgroundColor: '#fff',
                    borderWidth: 1,
                    borderColor: '#D9D9D9',
                    borderLeftWidth: 4,
                    borderLeftColor: cdLeft > 0 ? '#D9D9D9' : c.color,
                    padding: 14,
                    marginBottom: 10,
                    opacity: cdLeft > 0 ? 0.7 : 1,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <Text style={{ fontSize: 22 }}>{c.icon}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#262626', marginBottom: 2 }}>{c.name}</Text>
                      <Text style={{ fontSize: 11, color: c.color, fontStyle: 'italic' }}>{c.tagline}</Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    {cdLeft > 0 ? (
                      <View style={{ borderWidth: 1, borderColor: '#888888', paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 10, color: '#888', fontWeight: '600' }}>⏳ 冷却 {cdLeft}天</Text>
                      </View>
                    ) : !affordable ? (
                      <View style={{ borderWidth: 1, borderColor: '#A62121', paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 10, color: '#A62121', fontWeight: '600' }}>💰 资金不足</Text>
                      </View>
                    ) : (
                      <View style={{ backgroundColor: c.color, paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 10, color: '#fff', fontWeight: '600' }}>可启动</Text>
                      </View>
                    )}
                    {canBonus && (
                      <View style={{ borderWidth: 1, borderColor: c.color, paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 10, color: c.color, fontWeight: '600' }}>派系加成可用</Text>
                      </View>
                    )}
                    {lastRecord && (
                      <Text style={{ fontSize: 10, color: '#888' }}>最近执行：第{lastRecord.day}天</Text>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
                    <Text style={{ fontSize: 11, color: '#595959' }}>消耗 <Text style={{ fontWeight: '700', color: '#A62121' }}>{c.fundCost}万</Text></Text>
                    <Text style={{ fontSize: 11, color: '#595959' }}>冷却 <Text style={{ fontWeight: '700', color: '#1D2D44' }}>{c.cooldown}天</Text></Text>
                    <Text style={{ fontSize: 11, color: '#595959' }}>政绩 <Text style={{ fontWeight: '700', color: '#9B7340' }}>+{getMeritGain(c, false)}</Text></Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* ===== 历史记录 ===== */}
        {view === 'records' && (
          <View style={{ padding: 14, paddingBottom: 40 }}>
            {records.length === 0 ? (
              <View style={{ alignItems: 'center', marginTop: 50 }}>
                <Text style={{ fontSize: 14, color: '#888' }}>暂无专项行动记录</Text>
                <Text style={{ fontSize: 12, color: '#888888', marginTop: 6 }}>启动专项整治行动后将在此显示</Text>
              </View>
            ) : (
              records.map((r, i) => {
                const def = CAMPAIGNS.find(c => c.key === r.key)!;
                return (
                  <View key={i} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', borderLeftWidth: 4, borderLeftColor: def.color, padding: 12, marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#262626' }}>{def.icon} {def.name}</Text>
                      <Text style={{ fontSize: 11, color: '#888' }}>第{r.day}天</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                      <Text style={{ fontSize: 11, color: '#9B7340' }}>政绩+{r.meritGain}</Text>
                      {r.factionUsed && (
                        <View style={{ borderWidth: 1, borderColor: def.color, paddingHorizontal: 5, paddingVertical: 1 }}>
                          <Text style={{ fontSize: 10, color: def.color, fontWeight: '600' }}>派系协调</Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
        )}

      </ScrollView>
    </View>
  );
}
