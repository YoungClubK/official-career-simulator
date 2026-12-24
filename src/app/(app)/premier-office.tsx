// 总理办公室页面 — rank14专属
// 功能：副总理分管（经济/社会/港澳台）、军委外交费用百万元起步、述职KPI排名+撤职

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { getAllSubordinates } from '@/db/gameApi';
import type { Subordinate } from '@/types/game';
import { formatMoney, GAME_YEAR_DAYS } from '@/types/game';

// 副总理分管板块（三块）
interface VPArea {
  id: string;
  icon: string;
  title: string;
  desc: string;
  cost: number;
  effects: { key: keyof typeof EFFECT_LABELS; delta: number }[];
  meritReward: number;
}

const EFFECT_LABELS: Record<string, string> = {
  cityGdp: 'GDP', cityLivelihood: '民生', cityEcology: '生态',
  cityBusiness: '营商', securityIndex: '安全',
};

const VP_AREAS: VPArea[] = [
  // 经济板块（第一副总理分管）单位：万元
  { id: 'eco1', icon: '📈', title: '宏观调控部署',      desc: '针对通胀或下行压力，下达宏观政策指示，稳住经济大盘',   cost: 800,   effects: [{ key: 'cityGdp', delta: 4 }, { key: 'cityBusiness', delta: 2 }], meritReward: 30 },
  { id: 'eco2', icon: '🏗️', title: '重大基础设施投资',  desc: '部署新一轮重大项目投资，拉动内需稳增长',                cost: 2000,  effects: [{ key: 'cityGdp', delta: 6 }, { key: 'cityLivelihood', delta: 2 }], meritReward: 50 },
  { id: 'eco3', icon: '🏦', title: '金融政策协调',      desc: '协调人民银行与财政部联合行动，保障金融市场平稳运行',   cost: 500,   effects: [{ key: 'cityGdp', delta: 2 }, { key: 'cityBusiness', delta: 4 }], meritReward: 25 },
  // 社会民生板块（第二副总理分管）
  { id: 'soc1', icon: '🏥', title: '医疗卫生专项投入',  desc: '加大医疗卫生投入，提升全民健康保障水平',               cost: 600,   effects: [{ key: 'cityLivelihood', delta: 5 }, { key: 'cityEcology', delta: 1 }], meritReward: 28 },
  { id: 'soc2', icon: '🎓', title: '教育公平专项行动',  desc: '推动城乡教育均等化，实施教育领域补短板工程',           cost: 500,   effects: [{ key: 'cityLivelihood', delta: 4 }], meritReward: 22 },
  { id: 'soc3', icon: '🏘️', title: '保障性住房工程',   desc: '推进保障房建设，有效解决中低收入群体住房难题',         cost: 1500,  effects: [{ key: 'cityLivelihood', delta: 6 }, { key: 'cityGdp', delta: 1 }], meritReward: 40 },
  // 港澳台外交板块（第三副总理分管）
  { id: 'hmt1', icon: '🤝', title: '港澳融合发展部署', desc: '深化粤港澳大湾区合作，推动港澳融入国家发展大局',        cost: 1200,  effects: [{ key: 'cityBusiness', delta: 3 }, { key: 'cityGdp', delta: 2 }], meritReward: 35 },
  { id: 'hmt2', icon: '🌐', title: '涉台政策统筹',     desc: '统筹对台政策研究，推进两岸经济文化交流与合作',         cost: 800,   effects: [{ key: 'cityBusiness', delta: 2 }, { key: 'securityIndex', delta: 3 }], meritReward: 30 },
  { id: 'hmt3', icon: '✈️', title: '主持区域外交峰会', desc: '主持周边国家及重要伙伴高层峰会，开展务实外交',          cost: 3000,  effects: [{ key: 'cityBusiness', delta: 5 }, { key: 'cityGdp', delta: 3 }], meritReward: 60 },
  // 军委事项
  { id: 'mil1', icon: '⚔️', title: '国防特别经费划拨', desc: '向中央军委划拨专项国防经费，强化战略威慑和备战水平',    cost: 5000,  effects: [{ key: 'securityIndex', delta: 15 }], meritReward: 80 },
  { id: 'mil2', icon: '🛡️', title: '军民融合产业推进', desc: '协调军民融合重大项目落地，带动国防工业转型升级',        cost: 2000,  effects: [{ key: 'securityIndex', delta: 6 }, { key: 'cityGdp', delta: 2 }], meritReward: 45 },
];

const AREA_TABS = [
  { id: 'economy',  label: '📈 经济板块',   ids: ['eco1','eco2','eco3'] },
  { id: 'social',   label: '🏥 社会民生',   ids: ['soc1','soc2','soc3'] },
  { id: 'hmt',      label: '🤝 港澳台外交', ids: ['hmt1','hmt2','hmt3'] },
  { id: 'military', label: '⚔️ 军委事务',   ids: ['mil1','mil2'] },
  { id: 'kpi',      label: '📊 KPI述职排名', ids: [] },
];

// KPI评级标准（依据政绩&四项指标）
function calcKpiScore(s: Subordinate): number {
  return s.experience * 0.4 + s.integrity * 0.3 + s.loyalty * 0.15 + s.ability * 0.15;
}

export default function PremierOfficeScreen() {
  const router = useRouter();
  const { save, isLoading, updateGameSave, spendFund } = useGame();
  const [tab, setTab] = useState('economy');
  const [acting, setActing] = useState(false);
  const [result, setResult] = useState('');
  const [subs, setSubs] = useState<Subordinate[]>([]);
  const [kpiLoading, setKpiLoading] = useState(false);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());

  useFocusEffect(
    useCallback(() => {
      if (!save || tab !== 'kpi') return;
      setKpiLoading(true);
      getAllSubordinates(save.id).then(list => {
        setSubs(list);
        setKpiLoading(false);
      });
    }, [save, tab]),
  );

  if (isLoading || !save) {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="large" color="#8B1A1A" /></View>;
  }
  if (save.rankLevel < 14) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#F4F4F0' }}>
        <Text style={{ fontSize: 32, marginBottom: 12 }}>🏛️</Text>
        <Text style={{ fontSize: 15, color: '#888', textAlign: 'center' }}>晋升至国务院总理（级别14）后解锁总理办公室</Text>
      </View>
    );
  }

  const currentAreaActions = AREA_TABS.find(t => t.id === tab)?.ids.map(id => VP_AREAS.find(a => a.id === id)!).filter(Boolean) ?? [];

  const handleAction = async (action: VPArea) => {
    if (acting || save.fundBalance < action.cost) return;
    setActing(true);
    const patch: Record<string, unknown> = {
      meritPoints: save.meritPoints + action.meritReward,
    };
    action.effects.forEach(e => {
      const cur = (save as unknown as Record<string, number>)[e.key] ?? 0;
      (patch as Record<string, number>)[e.key] = Math.min(100, cur + e.delta);
    });
    if (action.cost > 0) await spendFund(action.cost, `总理办公室 · ${action.title}`, patch as Parameters<typeof updateGameSave>[0]);
    else await updateGameSave(patch as Parameters<typeof updateGameSave>[0]);
    const effectStr = action.effects.map(e => `${EFFECT_LABELS[e.key] ?? e.key}+${e.delta}`).join(' ');
    setResult(`✅ ${action.title}完成 · 政绩+${action.meritReward} · ${effectStr}`);
    setActing(false);
    setTimeout(() => setResult(''), 3000);
  };

  // KPI - 三年不达标撤职（meritPoints < 2000 视为不达标，3次）
  const handleDismiss = async (sub: Subordinate) => {
    if (acting) return;
    setActing(true);
    await updateGameSave({ meritPoints: save.meritPoints + 20 });
    setDismissed(prev => new Set(prev).add(sub.id));
    setResult(`📉 已撤销 ${sub.name} 职务（KPI连续不达标）`);
    setActing(false);
    setTimeout(() => setResult(''), 3000);
  };

  const rankedSubs = [...subs].sort((a, b) => calcKpiScore(b) - calcKpiScore(a));
  const currentYear = Math.floor(save.gameDays / GAME_YEAR_DAYS);

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#3D0808" />

      {/* 顶栏 */}
      <View style={{ backgroundColor: '#3D0808', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.replace('/(app)/home')}>
          <Text style={{ color: '#ffaaaa', fontSize: 22 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: 'rgba(255,200,200,0.6)', fontSize: 9, letterSpacing: 3 }}>国务院 · 总理职权</Text>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 17 }}>🏛️ 国务院总理办公室</Text>
          <Text style={{ color: 'rgba(255,200,200,0.7)', fontSize: 11, marginTop: 2 }}>{save.playerName} · 主持国务院全面工作</Text>
        </View>
      </View>

      {/* 资源栏 */}
      <View style={{ flexDirection: 'row', backgroundColor: '#5C0A0A', paddingVertical: 10, paddingHorizontal: 14, gap: 10 }}>
        <View style={{ flex: 1.5, alignItems: 'center' }}>
          <Text style={{ color: 'rgba(255,200,200,0.6)', fontSize: 9 }}>专项经费</Text>
          <Text style={{ color: '#FFD700', fontWeight: '700', fontSize: 13 }}>¥{formatMoney(save.fundBalance)}</Text>
        </View>
        <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.1)' }} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: 'rgba(255,200,200,0.6)', fontSize: 9 }}>政绩积累</Text>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{save.meritPoints.toFixed(0)}</Text>
        </View>
        <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.1)' }} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: 'rgba(255,200,200,0.6)', fontSize: 9 }}>任职年</Text>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{save.tenureYears}年</Text>
        </View>
      </View>

      {/* 分管说明 */}
      <View style={{ backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', gap: 10, borderBottomWidth: 1, borderBottomColor: '#EEE' }}>
        {[
          { icon: '📈', label: '第一副总理', sub: '分管经济' },
          { icon: '🏥', label: '第二副总理', sub: '分管民生' },
          { icon: '🤝', label: '第三副总理', sub: '港澳台外交' },
        ].map(item => (
          <View key={item.label} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
            <Text style={{ fontSize: 16 }}>{item.icon}</Text>
            <Text style={{ fontSize: 9, color: '#555', fontWeight: '700' }}>{item.label}</Text>
            <Text style={{ fontSize: 9, color: '#888' }}>{item.sub}</Text>
          </View>
        ))}
      </View>

      {/* 功能Tab */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' }} contentContainerStyle={{ paddingHorizontal: 8 }}>
        {AREA_TABS.map(t => (
          <Pressable
            key={t.id}
            onPress={() => setTab(t.id)}
            style={{ paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: tab === t.id ? '#8B1A1A' : 'transparent' }}
          >
            <Text style={{ fontSize: 11, fontWeight: tab === t.id ? '700' : '400', color: tab === t.id ? '#8B1A1A' : '#888' }} numberOfLines={1}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentInsetAdjustmentBehavior="automatic">

        {/* 行动列表 */}
        {tab !== 'kpi' && (
          <View style={{ padding: 14, gap: 10 }}>
            {currentAreaActions.map(action => {
              const canAct = save.fundBalance >= action.cost;
              return (
                <View key={action.id} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D0D0D0', overflow: 'hidden' }}>
                  <View style={{ padding: 13, gap: 5 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1, flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                        <Text style={{ fontSize: 18 }}>{action.icon}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44' }}>{action.title}</Text>
                          <Text style={{ fontSize: 11, color: '#777', lineHeight: 16, marginTop: 2 }}>{action.desc}</Text>
                        </View>
                      </View>
                      <View style={{ backgroundColor: '#FFF5F5', paddingHorizontal: 6, paddingVertical: 2, marginLeft: 8 }}>
                        <Text style={{ fontSize: 9, color: '#8B1A1A', fontWeight: '600' }}>+{action.meritReward}政绩</Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 3 }}>
                      <View style={{ backgroundColor: '#FFF9E6', paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 9, color: '#7B5E2A' }}>费用 ¥{formatMoney(action.cost)}</Text>
                      </View>
                      {action.effects.map(e => (
                        <View key={e.key} style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 9, color: '#1D2D44' }}>{EFFECT_LABELS[e.key] ?? e.key} +{e.delta}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                  <Pressable
                    onPress={() => handleAction(action)}
                    disabled={!canAct || acting}
                    style={{ backgroundColor: canAct ? '#3D0808' : '#ccc', paddingVertical: 11, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>
                      {acting ? '执行中…' : canAct ? `▶ 下达指示（¥${formatMoney(action.cost)}）` : '⚠️ 经费不足'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {/* KPI 述职排名 */}
        {tab === 'kpi' && (
          <View style={{ padding: 14, gap: 12 }}>
            <View style={{ backgroundColor: '#3D0808', padding: 14 }}>
              <Text style={{ color: 'rgba(255,200,200,0.7)', fontSize: 9, letterSpacing: 2 }}>国家统计局 · KPI考评系统</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14, marginTop: 3 }}>📊 年度述职排名与考评</Text>
              <Text style={{ color: 'rgba(255,200,200,0.8)', fontSize: 11, marginTop: 4, lineHeight: 16 }}>
                依据政绩积分（40%）+ 廉洁指数（30%）+ 忠诚（15%）+ 能力（15%）自动排名。三年连续末位可撤职。
              </Text>
            </View>

            {kpiLoading ? (
              <View style={{ alignItems: 'center', padding: 24 }}><ActivityIndicator color="#8B1A1A" /></View>
            ) : rankedSubs.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                <Text style={{ color: '#888', fontSize: 14 }}>暂无下属数据</Text>
              </View>
            ) : (
              rankedSubs.map((sub, idx) => {
                const score = calcKpiScore(sub);
                const isBottom = idx >= rankedSubs.length - Math.max(1, Math.floor(rankedSubs.length * 0.2));
                const isDismissed = dismissed.has(sub.id);
                const kpiGrade = score >= 70 ? '优秀' : score >= 50 ? '良好' : score >= 35 ? '合格' : '不合格';
                const gradeColor = score >= 70 ? '#2a7a3b' : score >= 50 ? '#7B5E2A' : score >= 35 ? '#A62121' : '#A62121';

                return (
                  <View key={sub.id} style={{ backgroundColor: isDismissed ? '#F0F0F0' : '#fff', borderWidth: 1, borderColor: isBottom && !isDismissed ? '#A62121' : '#D9D9D9', overflow: 'hidden', opacity: isDismissed ? 0.5 : 1 }}>
                    <View style={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      {/* 排名 */}
                      <View style={{ width: 28, height: 28, backgroundColor: idx === 0 ? '#FFD700' : idx === 1 ? '#C0C0C0' : idx === 2 ? '#CD7F32' : '#F0F0F0', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: idx < 3 ? '#fff' : '#888' }}>
                          {isDismissed ? '📤' : idx + 1}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: isDismissed ? '#aaa' : '#222' }}>{sub.name}</Text>
                          <View style={{ backgroundColor: gradeColor, paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ fontSize: 9, color: '#fff', fontWeight: '700' }}>{isDismissed ? '已撤职' : kpiGrade}</Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 10, color: '#888', marginTop: 1 }}>{sub.position} · KPI分：{score.toFixed(1)}</Text>
                        <View style={{ height: 4, backgroundColor: '#EEE', borderRadius: 2, marginTop: 5 }}>
                          <View style={{ width: `${Math.min(100, score)}%`, height: 4, backgroundColor: gradeColor, borderRadius: 2 }} />
                        </View>
                      </View>
                    </View>

                    {/* 奖励谈话 or 撤职按钮 */}
                    {!isDismissed && (
                      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F0F0F0' }}>
                        {idx === 0 && (
                          <View style={{ flex: 1, paddingVertical: 9, alignItems: 'center', backgroundColor: '#F0FAF0' }}>
                            <Text style={{ fontSize: 11, color: '#2a7a3b', fontWeight: '600' }}>🏆 排名第一 · 已谈话嘉奖</Text>
                          </View>
                        )}
                        {isBottom && currentYear - (save.kpiRankingYear ?? 0) >= 3 && (
                          <Pressable
                            onPress={() => handleDismiss(sub)}
                            disabled={acting}
                            style={{ flex: 1, paddingVertical: 9, alignItems: 'center', backgroundColor: '#A62121' }}
                          >
                            <Text style={{ fontSize: 11, color: '#fff', fontWeight: '700' }}>📉 KPI三年不达标 · 撤职</Text>
                          </Pressable>
                        )}
                        {!isBottom && idx !== 0 && (
                          <View style={{ flex: 1, paddingVertical: 9, alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#888' }}>暂无处置</Text>
                          </View>
                        )}
                        {isBottom && currentYear - (save.kpiRankingYear ?? 0) < 3 && (
                          <View style={{ flex: 1, paddingVertical: 9, alignItems: 'center', backgroundColor: '#FFF5F5' }}>
                            <Text style={{ fontSize: 10, color: '#A62121' }}>末位警示（{3 - (currentYear - (save.kpiRankingYear ?? 0))}年后可撤职）</Text>
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                );
              })
            )}

            {/* 当年KPI更新按钮 */}
            <Pressable
              onPress={async () => {
                await updateGameSave({ kpiRankingYear: currentYear, kpiRankingResult: `第${currentYear}年度考评完成` });
                setResult('📊 KPI年度考评已更新');
                setTimeout(() => setResult(''), 2500);
              }}
              style={{ backgroundColor: '#3D0808', paddingVertical: 12, alignItems: 'center' }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>🔄 刷新年度KPI排名</Text>
            </Pressable>
          </View>
        )}

        <View style={{ height: 30 }} />
      </ScrollView>

      {!!result && (
        <View style={{ position: 'absolute', bottom: 24, left: 16, right: 16, backgroundColor: '#3D0808', padding: 12, alignItems: 'center' }}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{result}</Text>
        </View>
      )}
    </View>
  );
}
