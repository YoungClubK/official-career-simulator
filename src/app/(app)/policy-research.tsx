// 政策研究院页面
import { useCallback, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import { useGame } from '@/ctx/GameContext';
import type { PolicyProjectState, ResearchStatus } from '@/types/game';

import { C } from '@/lib/ds';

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


const DIRECTION_COLORS: Record<string, string> = {
  '经济政策': '#1D4E89', '民生政策': '#2A7A3B', '生态政策': '#3D7A3D',
  '科技政策': '#6B3FA0', '教育政策': '#C49A6C',
};

// ── 静态模板（不含状态）──────────────────────────────────────
interface PolicyTemplate {
  id: string;
  direction: string;
  title: string;
  desc: string;
  days: number;
  cost: number;
  effectDesc: string;
}
const PROJECT_TEMPLATES: PolicyTemplate[] = [
  { id: '1', direction: '经济政策', title: '营商环境优化方案',    desc: '通过简化审批流程、降低企业税负，吸引外资与民营资本入驻',    days: 45, cost: 30, effectDesc: '营商环境指数+8，GDP+5' },
  { id: '2', direction: '民生政策', title: '基本公共服务均等化',  desc: '缩小城乡公共服务差距，提升教育、医疗、养老服务覆盖面',      days: 60, cost: 45, effectDesc: '民生指数+10，民心+8' },
  { id: '3', direction: '生态政策', title: '绿色发展转型计划',    desc: '推进高污染产业转型升级，大力发展清洁能源与循环经济',        days: 50, cost: 35, effectDesc: '生态指数+12，GDP+3' },
  { id: '4', direction: '科技政策', title: '创新驱动发展战略',    desc: '设立科技创新专项基金，加快科研成果产业化转化效率',          days: 40, cost: 28, effectDesc: '科技水平+15，GDP+6' },
  { id: '5', direction: '教育政策', title: '人才培育工程',        desc: '强化职业教育体系，建立产教融合机制，提升劳动力综合素质',    days: 55, cost: 38, effectDesc: '教育质量+10，民生+5' },
];

type PolicyDraft = NonNullable<PolicyProjectState['draft']>;

function generateDraft(id: string): PolicyDraft {
  const drafts: Record<string, PolicyDraft> = {
    '1': { goal: '优化企业注册登记及经营许可流程，实现"一网通办"',       path: '分三阶段推进：平台建设→流程再造→全面推广',            effect: '预计营商环境指数提升8-12个百分点', budget: 30, meritDelta: 10 },
    '2': { goal: '实现城乡基本公共服务均等化，消除服务洼地',             path: '优先补齐农村短板，建立城乡资源统筹调配机制',           effect: '预计民生指数提升10-15个百分点',   budget: 45, meritDelta: 12 },
    '3': { goal: '推动资源型产业向绿色低碳方向转型',                   path: '建立碳排放交易市场，给予绿色企业税收优惠',             effect: '预计生态指数提升12-18个百分点',   budget: 35, meritDelta: 11 },
    '4': { goal: '打造区域创新高地，加快科技成果转化落地',              path: '设立孵化园区，引进高端人才，对接头部科技企业',          effect: '预计科技贡献率提升15-20个百分点', budget: 28, meritDelta: 9  },
    '5': { goal: '建立完善的职业教育与技能培训体系',                   path: '校企合作、工学结合，推进"双元制"职业教育改革',         effect: '预计技术型人才供给提升30%',       budget: 38, meritDelta: 8  },
  };
  return drafts[id] ?? { goal: '完善相关政策体系', path: '稳步推进', effect: '提升综合指数', budget: 30, meritDelta: 8 };
}

// 根据 startDay + gameDays 重算研究进度
function calcPolicyProgress(state: PolicyProjectState, tpl: PolicyTemplate, gameDays: number): PolicyProjectState {
  if (state.status !== 'researching' || state.startDay === undefined) return state;
  const elapsed  = gameDays - state.startDay;
  const progress = Math.min(100, Math.round((elapsed / tpl.days) * 100));
  const daysLeft = Math.max(0, tpl.days - elapsed);
  const done = progress >= 100;
  return {
    ...state,
    progress,
    daysLeft,
    status: done ? 'draft' : 'researching',
    draft:  done ? (state.draft ?? generateDraft(tpl.id)) : state.draft,
  };
}

function mergeWithSaved(saved: PolicyProjectState[], gameDays: number): (PolicyTemplate & PolicyProjectState)[] {
  return PROJECT_TEMPLATES.map(tpl => {
    const s = saved.find(x => x.id === tpl.id) ?? { id: tpl.id, status: 'available' as ResearchStatus, progress: 0, daysLeft: 0 };
    const updated = calcPolicyProgress(s, tpl, gameDays);
    return { ...tpl, ...updated };
  });
}

// ── 主组件 ────────────────────────────────────────────────────
export default function PolicyResearchScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();

  type MergedProject = PolicyTemplate & PolicyProjectState;
  const [projects, setProjects]           = useState<MergedProject[]>([]);
  const [loading, setLoading]             = useState(false);
  const [selectedDraft, setSelectedDraft] = useState<MergedProject | null>(null);
  const [startPressed, setStartPressed]   = useState<string | null>(null);
  const [submitPressed, setSubmitPressed] = useState(false);
  const [adjustPressed, setAdjustPressed] = useState(false);

  useFocusEffect(useCallback(() => {
    if (!save) return;
    setLoading(true);
    setTimeout(() => {
      const merged = mergeWithSaved(save.policyProjects ?? [], save.gameDays);
      setProjects(merged);
      // 同步进度变化（研究完成自动进 draft）写库
      const states: PolicyProjectState[] = merged.map(p => ({
        id: p.id, status: p.status, progress: p.progress, daysLeft: p.daysLeft,
        startDay: p.startDay, draft: p.draft,
      }));
      updateGameSave({ policyProjects: states });
      setLoading(false);
    }, 350);
  }, [save?.id, save?.gameDays]));

  function persist(next: MergedProject[]) {
    setProjects(next);
    const states: PolicyProjectState[] = next.map(p => ({
      id: p.id, status: p.status, progress: p.progress, daysLeft: p.daysLeft,
      startDay: p.startDay, draft: p.draft,
    }));
    updateGameSave({ policyProjects: states });
  }

  function startResearch(id: string) {
    if (!save) return;
    const tpl = PROJECT_TEMPLATES.find(t => t.id === id)!;
    const next = projects.map(p => p.id === id
      ? { ...p, status: 'researching' as ResearchStatus, progress: 0, daysLeft: tpl.days, startDay: save.gameDays, draft: undefined }
      : p);
    persist(next);
  }

  function submitPolicy(p: MergedProject) {
    if (!p.draft) return;
    const next = projects.map(x => x.id === p.id
      ? { ...x, status: 'implemented' as ResearchStatus }
      : x);
    persist(next);
    if (save) updateGameSave({ meritPoints: (save.meritPoints ?? 0) + p.draft.meritDelta });
    setSelectedDraft(null);
  }

  const researching  = projects.filter(p => p.status === 'researching');
  const draft        = projects.filter(p => p.status === 'draft');
  const implemented  = projects.filter(p => p.status === 'implemented');
  const available    = projects.filter(p => p.status === 'available');

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="light" backgroundColor={HEADER_BG} />

      {/* 标题栏 */}
      <View style={{ backgroundColor: HEADER_BG, padding: 16, paddingTop: 52, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 18 }}>‹</Text>
        </Pressable>
        <View>
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, letterSpacing: 3 }}>科学决策 · 依法施政</Text>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 17, marginTop: 2 }}>政策研究院</Text>
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={{ color: TEXT_SUB, fontSize: 13, marginTop: 8 }}>加载研究项目...</Text>
        </View>
      ) : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>

          {/* 成果概览 */}
          <View style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, padding: 14, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <View style={{ width: 3, height: 12, backgroundColor: PRIMARY }} />
              <Text style={{ fontSize: 11, color: TEXT, fontWeight: '700', letterSpacing: 2 }}>研究院概况</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <StatBox value={researching.length} label="研究中" color={ACCENT} />
              <StatBox value={draft.length}        label="待审批" color={PRIMARY} />
              <StatBox value={implemented.length}  label="已实施" color={TEXT_SUB} />
            </View>
          </View>

          {/* 待审批草案 */}
          {draft.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <SectionDivider label={`待审批草案（${draft.length}项）`} color={PRIMARY} />
              {draft.map(p => (
                <Pressable
                  key={p.id}
                  onPress={() => setSelectedDraft(p)}
                  style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderLeftWidth: 3, borderLeftColor: PRIMARY, padding: 12, marginBottom: 8 }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <DirectionTag direction={p.direction} />
                    <Text style={{ fontSize: 11, color: PRIMARY, fontWeight: '700' }}>查看草案 ›</Text>
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT, marginTop: 6 }}>{p.title}</Text>
                  <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 2 }}>{p.desc}</Text>
                  <Text style={{ fontSize: 11, color: '#2A7A3B', marginTop: 4 }}>预期效果：{p.effectDesc}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* 研究中 */}
          {researching.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <SectionDivider label={`研究中（${researching.length}项）`} color={ACCENT} />
              {researching.map(p => (
                <View key={p.id} style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderLeftWidth: 3, borderLeftColor: ACCENT, padding: 12, marginBottom: 8 }}>
                  <DirectionTag direction={p.direction} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT, marginTop: 6 }}>{p.title}</Text>
                  <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 2 }}>{p.desc}</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, marginBottom: 4 }}>
                    <Text style={{ fontSize: 10, color: TEXT_SUB }}>研究进度</Text>
                    <Text style={{ fontSize: 10, color: ACCENT, fontWeight: '700' }}>{p.progress}%  剩余{p.daysLeft}天</Text>
                  </View>
                  <View style={{ height: 4, backgroundColor: '#E8E5E0' }}>
                    <View style={{ height: 4, width: `${p.progress}%` as `${number}%`, backgroundColor: ACCENT }} />
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* 已实施 */}
          {implemented.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <SectionDivider label={`已实施（${implemented.length}项）`} color={TEXT_SUB} />
              {implemented.map(p => (
                <View key={p.id} style={{ backgroundColor: '#FAFAFA', borderWidth: 1, borderColor: BORDER, padding: 12, marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <DirectionTag direction={p.direction} />
                    <View style={{ backgroundColor: '#E8E8E8', paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 10, color: TEXT_SUB, fontWeight: '700' }}>已实施</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: TEXT_SUB, marginTop: 6 }}>{p.title}</Text>
                  <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 2 }}>{p.effectDesc}</Text>
                </View>
              ))}
            </View>
          )}

          {/* 可启动研究 */}
          <SectionDivider label="可启动研究" color={TEXT_SUB} />
          {available.map(p => (
            <View key={p.id} style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, padding: 12, marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <DirectionTag direction={p.direction} />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT, marginTop: 6 }}>{p.title}</Text>
                  <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 3 }}>{p.desc}</Text>
                  <View style={{ flexDirection: 'row', gap: 14, marginTop: 6 }}>
                    <Text style={{ fontSize: 10, color: TEXT_SUB }}>周期：<Text style={{ color: ACCENT, fontWeight: '700' }}>{p.days}天</Text></Text>
                    <Text style={{ fontSize: 10, color: TEXT_SUB }}>经费：<Text style={{ color: PRIMARY, fontWeight: '700' }}>{p.cost}万元</Text></Text>
                  </View>
                  <Text style={{ fontSize: 10, color: '#2A7A3B', marginTop: 2 }}>预期：{p.effectDesc}</Text>
                </View>
                <Pressable
                  onPressIn={() => setStartPressed(p.id)}
                  onPressOut={() => setStartPressed(null)}
                  onPress={() => startResearch(p.id)}
                  style={{ backgroundColor: startPressed === p.id ? '#8A1B1B' : PRIMARY, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10 }}
                >
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>启动</Text>
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* 政策草案弹窗 */}
      <Modal visible={selectedDraft !== null} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: CARD, maxHeight: '85%' }}>
            <View style={{ backgroundColor: HEADER_BG, padding: 14 }}>
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, letterSpacing: 3 }}>政策草案</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, marginTop: 2 }}>{selectedDraft?.title}</Text>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
              {selectedDraft?.draft && (
                <>
                  <DraftRow label="政策目标" value={selectedDraft.draft.goal} />
                  <DraftRow label="实施路径" value={selectedDraft.draft.path} />
                  <DraftRow label="预期效果" value={selectedDraft.draft.effect} />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1, backgroundColor: '#FFF5F5', borderWidth: 1, borderColor: '#FFCCCC', padding: 10, alignItems: 'center' }}>
                      <Text style={{ fontSize: 18, fontWeight: '800', color: PRIMARY }}>{selectedDraft.draft.budget}万</Text>
                      <Text style={{ fontSize: 10, color: TEXT_SUB }}>资金需求</Text>
                    </View>
                    <View style={{ flex: 1, backgroundColor: '#FFFBEF', borderWidth: 1, borderColor: '#FFE680', padding: 10, alignItems: 'center' }}>
                      <Text style={{ fontSize: 18, fontWeight: '800', color: ACCENT }}>+{selectedDraft.draft.meritDelta}</Text>
                      <Text style={{ fontSize: 10, color: TEXT_SUB }}>政绩奖励</Text>
                    </View>
                  </View>
                  <Pressable
                    onPressIn={() => setSubmitPressed(true)}
                    onPressOut={() => setSubmitPressed(false)}
                    onPress={() => selectedDraft && submitPolicy(selectedDraft)}
                    style={{ backgroundColor: submitPressed ? '#8A1B1B' : PRIMARY, paddingVertical: 12, alignItems: 'center', marginTop: 4 }}
                  >
                    <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 1 }}>提交审批并正式实施</Text>
                  </Pressable>
                  <Pressable
                    onPressIn={() => setAdjustPressed(true)}
                    onPressOut={() => setAdjustPressed(false)}
                    onPress={() => setSelectedDraft(null)}
                    style={{ borderWidth: 1, borderColor: BORDER, paddingVertical: 10, alignItems: 'center', backgroundColor: adjustPressed ? '#F0EDED' : CARD }}
                  >
                    <Text style={{ color: TEXT_SUB, fontSize: 13 }}>暂不提交，继续调整</Text>
                  </Pressable>
                </>
              )}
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

function DirectionTag({ direction }: { direction: string }) {
  const color = DIRECTION_COLORS[direction] ?? ACCENT;
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: color, paddingHorizontal: 7, paddingVertical: 2 }}>
      <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{direction}</Text>
    </View>
  );
}

function StatBox({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0', borderWidth: 1, borderColor: BORDER, padding: 10, alignItems: 'center' }}>
      <Text style={{ fontSize: 22, fontWeight: '800', color }}>{value}</Text>
      <Text style={{ fontSize: 10, color: TEXT_SUB, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

function DraftRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ borderWidth: 1, borderColor: BORDER, padding: 10 }}>
      <Text style={{ fontSize: 10, color: TEXT_SUB, letterSpacing: 1, marginBottom: 3 }}>{label}</Text>
      <Text style={{ fontSize: 13, color: TEXT, lineHeight: 18 }}>{value}</Text>
    </View>
  );
}
