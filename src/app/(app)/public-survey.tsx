// 民意调查系统页面

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { C } from '@/lib/ds';
import type { SurveyProjectState, SurveyStatus } from '@/types/game';

// ── 设计令牌（从统一设计系统引入）────────────────────────────
const BG       = C.bg;
const CARD     = C.card;
const PRIMARY  = C.primary;
const ACCENT   = C.gold;
const TEXT     = C.text;
const TEXT_SUB = C.textSub;
const BORDER   = C.border;
const HEADER_BG = C.navy;

// ── 设计令牌 ──────────────────────────────────────────────────


// ── 静态模板（不含状态）──────────────────────────────────────
interface SurveyTemplate {
  id: string;
  title: string;
  desc: string;
  days: number;
  cost: number;
  benefit: string;
}
const SURVEY_TEMPLATES: SurveyTemplate[] = [
  { id: '1', title: '民生满意度调查', desc: '评估辖区居民对医疗、教育、住房等民生服务的满意程度', days: 30, cost: 15, benefit: '提升民生指数+5' },
  { id: '2', title: '政策支持度调查', desc: '收集群众对近期出台政策的接受度与反馈意见', days: 20, cost: 10, benefit: '获得政策优化方向' },
  { id: '3', title: '干部评价调查', desc: '通过匿名方式评估各职能部门负责人的工作表现', days: 25, cost: 12, benefit: '发现问题干部，提升考评准确性' },
  { id: '4', title: '城市发展意见征集', desc: '广泛征集群众对城市规划、产业发展的意见与建议', days: 35, cost: 18, benefit: '获得城市发展优先方向，政绩+8' },
];

type SurveyResult = NonNullable<SurveyProjectState['result']>;

function generateResult(title: string): SurveyResult {
  const scores:       Record<string, number> = { '民生满意度调查': 72, '政策支持度调查': 81, '干部评价调查': 66, '城市发展意见征集': 75 };
  const demands:      Record<string, string> = { '民生满意度调查': '提升基层医疗服务质量', '政策支持度调查': '加大惠民补贴力度', '干部评价调查': '改善审批效率与服务态度', '城市发展意见征集': '加快基础设施建设' };
  const suggestions:  Record<string, string> = { '民生满意度调查': '建议增加社区卫生站数量，完善老年人医疗保障', '政策支持度调查': '建议简化申报流程，提高政策宣传覆盖面', '干部评价调查': '建议开展专项服务培训，完善绩效考核机制', '城市发展意见征集': '建议优先推进老旧小区改造与道路拓宽' };
  const hotTopics:    Record<string, string> = { '民生满意度调查': '看病难、停车难、小区物业管理', '政策支持度调查': '创业补贴、人才引进、生育奖励', '干部评价调查': '窗口服务态度、证件办理效率', '城市发展意见征集': '轨道交通、公园绿地、学校扩建' };
  return {
    score:      scores[title]     ?? 70,
    topDemand:  demands[title]    ?? '改善公共服务质量',
    suggestion: suggestions[title] ?? '建议进一步提升服务水平',
    hotTopic:   hotTopics[title]  ?? '基础设施、民生保障',
    indexDelta: 5,
  };
}

// 根据 startDay + gameDays 重算进度
function calcSurveyProgress(state: SurveyProjectState, tpl: SurveyTemplate, gameDays: number): SurveyProjectState {
  if (state.status !== 'running' || state.startDay === undefined) return state;
  const elapsed  = gameDays - state.startDay;
  const progress = Math.min(100, Math.round((elapsed / tpl.days) * 100));
  const daysLeft = Math.max(0, tpl.days - elapsed);
  const completed = progress >= 100;
  return {
    ...state,
    progress,
    daysLeft,
    status:  completed ? 'completed' : 'running',
    result:  completed ? (state.result ?? generateResult(tpl.title)) : state.result,
  };
}

// 合并模板与持久化状态
function mergeWithSaved(saved: SurveyProjectState[], gameDays: number): (SurveyTemplate & SurveyProjectState)[] {
  return SURVEY_TEMPLATES.map(tpl => {
    const s = saved.find(x => x.id === tpl.id) ?? { id: tpl.id, status: 'available' as SurveyStatus, progress: 0, daysLeft: 0 };
    const updated = calcSurveyProgress(s, tpl, gameDays);
    return { ...tpl, ...updated };
  });
}

// ── 主组件 ────────────────────────────────────────────────────
export default function PublicSurveyScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();

  type MergedProject = SurveyTemplate & SurveyProjectState;
  const [projects, setProjects]         = useState<MergedProject[]>([]);
  const [loading, setLoading]           = useState(false);
  const [selectedResult, setSelectedResult] = useState<MergedProject | null>(null);
  const [launchPressed, setLaunchPressed]   = useState<string | null>(null);
  const [adoptPressed, setAdoptPressed]     = useState(false);

  // 满意度历史固定展示（可扩展为持久化）
  const satisfactionHistory = [68, 71, 69, 74, 72, 76, 75];
  const avgSatisfaction = Math.round(satisfactionHistory.reduce((a, b) => a + b, 0) / satisfactionHistory.length);
  const maxH = Math.max(...satisfactionHistory);

  useFocusEffect(useCallback(() => {
    if (!save) return;
    setLoading(true);
    setTimeout(() => {
      const merged = mergeWithSaved(save.surveyProjects ?? [], save.gameDays);
      setProjects(merged);
      // 若有进度变化（调查完成）同步写库
      const states: SurveyProjectState[] = merged.map(p => ({
        id: p.id, status: p.status, progress: p.progress, daysLeft: p.daysLeft,
        startDay: p.startDay, result: p.result,
      }));
      updateGameSave({ surveyProjects: states });
      setLoading(false);
    }, 350);
  }, [save?.id, save?.gameDays]));

  function persist(next: MergedProject[]) {
    setProjects(next);
    const states: SurveyProjectState[] = next.map(p => ({
      id: p.id, status: p.status, progress: p.progress, daysLeft: p.daysLeft,
      startDay: p.startDay, result: p.result,
    }));
    updateGameSave({ surveyProjects: states });
  }

  function launchSurvey(id: string) {
    if (!save) return;
    const next = projects.map(p => p.id === id
      ? { ...p, status: 'running' as SurveyStatus, progress: 0, daysLeft: SURVEY_TEMPLATES.find(t => t.id === id)!.days, startDay: save.gameDays }
      : p);
    persist(next);
  }

  function adoptSuggestion(p: MergedProject) {
    if (!p.result) return;
    const next = projects.map(x => x.id === p.id
      ? { ...x, status: 'available' as SurveyStatus, result: undefined, progress: 0, daysLeft: 0, startDay: undefined }
      : x);
    persist(next);
    if (save) updateGameSave({ meritPoints: (save.meritPoints ?? 0) + p.result.indexDelta });
    setSelectedResult(null);
  }

  const running   = projects.filter(p => p.status === 'running');
  const completed = projects.filter(p => p.status === 'completed');
  const available = projects.filter(p => p.status === 'available');

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="light" backgroundColor={HEADER_BG} />

      {/* 标题栏 */}
      <View style={{ backgroundColor: HEADER_BG, padding: 16, paddingTop: 52, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 18 }}>‹</Text>
        </Pressable>
        <View>
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, letterSpacing: 3 }}>倾听民声 · 汇聚民智</Text>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 17, marginTop: 2 }}>民意调查系统</Text>
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={{ color: TEXT_SUB, fontSize: 13, marginTop: 8 }}>加载调查数据...</Text>
        </View>
      ) : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>

          {/* 民意概览 */}
          <View style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, padding: 14, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
              <View style={{ width: 3, height: 12, backgroundColor: PRIMARY }} />
              <Text style={{ fontSize: 11, color: TEXT, fontWeight: '700', letterSpacing: 2 }}>民意总览</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <View style={{ flex: 1, backgroundColor: avgSatisfaction >= 70 ? '#F0FFF4' : '#FFF5F5', borderWidth: 1, borderColor: avgSatisfaction >= 70 ? '#90D4A0' : '#FFAAAA', padding: 12, alignItems: 'center' }}>
                <Text style={{ fontSize: 28, fontWeight: '800', color: avgSatisfaction >= 70 ? '#2A7A3B' : PRIMARY }}>{avgSatisfaction}</Text>
                <Text style={{ fontSize: 10, color: TEXT_SUB, marginTop: 2 }}>综合满意度</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#FFFBEF', borderWidth: 1, borderColor: '#FFE680', padding: 12, alignItems: 'center' }}>
                <Text style={{ fontSize: 28, fontWeight: '800', color: ACCENT }}>{running.length}</Text>
                <Text style={{ fontSize: 10, color: TEXT_SUB, marginTop: 2 }}>进行中</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F4F4F0', borderWidth: 1, borderColor: BORDER, padding: 12, alignItems: 'center' }}>
                <Text style={{ fontSize: 28, fontWeight: '800', color: TEXT }}>{completed.length}</Text>
                <Text style={{ fontSize: 10, color: TEXT_SUB, marginTop: 2 }}>待采纳</Text>
              </View>
            </View>

            {/* 走势图 */}
            <Text style={{ fontSize: 10, color: TEXT_SUB, marginBottom: 6 }}>近7次满意度走势</Text>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 50 }}>
              {satisfactionHistory.map((v, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                  <View style={{ width: '100%', backgroundColor: i === satisfactionHistory.length - 1 ? ACCENT : '#D9D9D9', height: Math.round((v / maxH) * 40) }} />
                  <Text style={{ fontSize: 8, color: TEXT_SUB, marginTop: 2 }}>{v}</Text>
                </View>
              ))}
            </View>

            {avgSatisfaction < 60 && (
              <View style={{ marginTop: 10, backgroundColor: '#FFF0F0', borderWidth: 1, borderColor: '#FFAAAA', borderLeftWidth: 3, borderLeftColor: PRIMARY, padding: 10 }}>
                <Text style={{ fontSize: 12, color: PRIMARY, fontWeight: '700' }}>民意预警：满意度偏低，请及时开展调查并采纳建议</Text>
              </View>
            )}
          </View>

          {/* 进行中 */}
          {running.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <SectionDivider label={`进行中（${running.length}项）`} color={ACCENT} />
              {running.map(p => (
                <View key={p.id} style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderLeftWidth: 3, borderLeftColor: ACCENT, padding: 12, marginBottom: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT }}>{p.title}</Text>
                  <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 2 }}>{p.desc}</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, marginBottom: 4 }}>
                    <Text style={{ fontSize: 10, color: TEXT_SUB }}>调查进度</Text>
                    <Text style={{ fontSize: 10, color: ACCENT, fontWeight: '700' }}>{p.progress}%  剩余{p.daysLeft}天</Text>
                  </View>
                  <View style={{ height: 4, backgroundColor: '#E8E5E0' }}>
                    <View style={{ height: 4, width: `${p.progress}%` as `${number}%`, backgroundColor: ACCENT }} />
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* 待查看结果 */}
          {completed.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <SectionDivider label={`已完成（${completed.length}项）`} color={PRIMARY} />
              {completed.map(p => (
                <Pressable
                  key={p.id}
                  onPress={() => setSelectedResult(p)}
                  style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderLeftWidth: 3, borderLeftColor: PRIMARY, padding: 12, marginBottom: 8 }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT }}>{p.title}</Text>
                    <Text style={{ fontSize: 11, color: PRIMARY, fontWeight: '700' }}>查看结果 ›</Text>
                  </View>
                  <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 2 }}>{p.desc}</Text>
                  {p.result && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                      <Text style={{ fontSize: 11, color: TEXT_SUB }}>满意度：</Text>
                      <Text style={{ fontSize: 14, fontWeight: '800', color: p.result.score >= 70 ? '#2A7A3B' : PRIMARY }}>{p.result.score}分</Text>
                    </View>
                  )}
                </Pressable>
              ))}
            </View>
          )}

          {/* 可发起 */}
          <SectionDivider label="可发起调查" color={TEXT_SUB} />
          {available.map(p => (
            <View key={p.id} style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, padding: 12, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT }}>{p.title}</Text>
                  <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 3 }}>{p.desc}</Text>
                  <View style={{ flexDirection: 'row', gap: 12, marginTop: 6 }}>
                    <Text style={{ fontSize: 10, color: TEXT_SUB }}>周期：<Text style={{ color: ACCENT, fontWeight: '700' }}>{p.days}天</Text></Text>
                    <Text style={{ fontSize: 10, color: TEXT_SUB }}>费用：<Text style={{ color: PRIMARY, fontWeight: '700' }}>{p.cost}万元</Text></Text>
                  </View>
                  <Text style={{ fontSize: 10, color: '#2A7A3B', marginTop: 2 }}>预期：{p.benefit}</Text>
                </View>
                <Pressable
                  onPressIn={() => setLaunchPressed(p.id)}
                  onPressOut={() => setLaunchPressed(null)}
                  onPress={() => launchSurvey(p.id)}
                  style={{ backgroundColor: launchPressed === p.id ? '#8A1B1B' : PRIMARY, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10 }}
                >
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>发起</Text>
                </Pressable>
              </View>
            </View>
          ))}

        </ScrollView>
      )}

      {/* 结果详情弹窗 */}
      <Modal visible={selectedResult !== null} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: CARD, maxHeight: '80%' }}>
            <View style={{ backgroundColor: HEADER_BG, padding: 14 }}>
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, letterSpacing: 3 }}>调查报告</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, marginTop: 2 }}>{selectedResult?.title}</Text>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
              {selectedResult?.result && (
                <>
                  <View style={{ backgroundColor: selectedResult.result.score >= 70 ? '#F0FFF4' : '#FFF5F5', borderWidth: 1, borderColor: selectedResult.result.score >= 70 ? '#90D4A0' : '#FFAAAA', padding: 14, alignItems: 'center' }}>
                    <Text style={{ fontSize: 36, fontWeight: '800', color: selectedResult.result.score >= 70 ? '#2A7A3B' : PRIMARY }}>{selectedResult.result.score}</Text>
                    <Text style={{ fontSize: 12, color: TEXT_SUB }}>满意度得分</Text>
                  </View>
                  <ResultRow label="主要诉求" value={selectedResult.result.topDemand} />
                  <ResultRow label="改进建议" value={selectedResult.result.suggestion} />
                  <ResultRow label="民意热点" value={selectedResult.result.hotTopic} />
                  <Pressable
                    onPressIn={() => setAdoptPressed(true)}
                    onPressOut={() => setAdoptPressed(false)}
                    onPress={() => selectedResult && adoptSuggestion(selectedResult)}
                    style={{ backgroundColor: adoptPressed ? '#8A1B1B' : PRIMARY, paddingVertical: 12, alignItems: 'center', marginTop: 4 }}
                  >
                    <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>采纳建议（政绩+{selectedResult.result.indexDelta}）</Text>
                  </Pressable>
                </>
              )}
              <Pressable
                onPress={() => setSelectedResult(null)}
                style={{ borderWidth: 1, borderColor: BORDER, paddingVertical: 10, alignItems: 'center' }}
              >
                <Text style={{ color: TEXT_SUB, fontSize: 13 }}>关闭</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function SectionDivider({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
      <View style={{ width: 2, height: 10, backgroundColor: color }} />
      <Text style={{ fontSize: 9, color, fontWeight: '700', letterSpacing: 2 }}>{label}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: BORDER }} />
    </View>
  );
}

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: BORDER, padding: 10 }}>
      <Text style={{ fontSize: 10, color: TEXT_SUB, letterSpacing: 1, marginBottom: 3 }}>{label}</Text>
      <Text style={{ fontSize: 13, color: TEXT, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}

