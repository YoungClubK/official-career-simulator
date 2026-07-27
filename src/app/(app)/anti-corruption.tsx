// 反腐专项行动页面
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import { useGame } from '@/ctx/GameContext';
import type { AntiCorruptionCaseState, AntiCaseStatus, Disposal } from '@/types/game';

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

// ── 数据类型 ──────────────────────────────────────────────────
type CaseStatus = AntiCaseStatus;
type CorruptionCase = AntiCorruptionCaseState;

const DISPOSAL_OPTIONS: { label: Disposal; integrityDelta: number; meritDelta: number; factionDelta: number; desc: string }[] = [
  { label: '双开', integrityDelta: 15, meritDelta: 10, factionDelta: -8, desc: '开除党籍、开除公职，严肃法纪' },
  { label: '降职', integrityDelta: 8, meritDelta: 5, factionDelta: -3, desc: '降级处分，保留职务' },
  { label: '警告', integrityDelta: 3, meritDelta: 2, factionDelta: 0, desc: '党内警告，不影响职务' },
  { label: '无罪释放', integrityDelta: -10, meritDelta: -5, factionDelta: 5, desc: '认定证据不足，释放当事人' },
];

// ── 随机生成案件 ───────────────────────────────────────────────
const SUSPECTS  = ['王建国', '李志远', '张德明', '刘海波', '陈云峰', '赵文军', '吴国强', '孙志刚', '周明辉', '朱文杰'];
const POSITIONS = ['副局长', '科长', '主任', '副主任', '股长', '处长', '副处长', '局长助理'];
const SOURCES   = ['群众举报', '巡视组移交', '审计发现', '纪检委线索', '信访办转交'];

function generateCases(rankLevel: number): CorruptionCase[] {
  const count = Math.min(3 + Math.floor(rankLevel / 3), 8);
  return Array.from({ length: count }, (_, i) => ({
    id: String(i + 1),
    caseNo: `纪〔${2024 + Math.floor(i / 3)}〕第${(i + 1) * 17}号`,
    suspect: SUSPECTS[i % SUSPECTS.length],
    position: POSITIONS[i % POSITIONS.length],
    amount: (i + 1) * 23 + rankLevel * 10,
    source: SOURCES[i % SOURCES.length],
    status: 'pending' as CaseStatus,
    progress: 0,
    daysLeft: 0,
  }));
}

// 根据 startDay 和 当前 gameDays 计算调查进度（调查周期固定 30 天）
function calcCaseProgress(c: CorruptionCase, gameDays: number): CorruptionCase {
  if (c.status !== 'investigating' || c.startDay === undefined) return c;
  const elapsed = gameDays - c.startDay;
  const total = 30;
  const progress = Math.min(100, Math.round((elapsed / total) * 100));
  const daysLeft = Math.max(0, total - elapsed);
  // 调查完成 → 自动进入可处置状态（progress=100，status 仍 investigating 等待玩家处置）
  return { ...c, progress, daysLeft };
}

// ── 主组件 ────────────────────────────────────────────────────
export default function AntiCorruptionScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();
  const [cases, setCases] = useState<CorruptionCase[]>([]);
  const [loading, setLoading]           = useState(false);
  const [selectedCase, setSelectedCase] = useState<CorruptionCase | null>(null);
  const [showDisposal, setShowDisposal] = useState(false);
  const [disposePressed, setDisposePressed] = useState<Disposal | null>(null);

  // 从 save 读取并计算当前进度
  useFocusEffect(useCallback(() => {
    if (!save) return;
    setLoading(true);
    setTimeout(() => {
      const saved: CorruptionCase[] = save.antiCorruptionCases ?? [];
      if (saved.length === 0) {
        // 首次进入：生成新案件并持久化
        const fresh = generateCases(save.rankLevel);
        setCases(fresh);
        updateGameSave({ antiCorruptionCases: fresh });
      } else {
        // 用 gameDays 重算调查中案件的进度
        const updated = saved.map(c => calcCaseProgress(c, save.gameDays));
        setCases(updated);
      }
      setLoading(false);
    }, 400);
  }, [save?.id, save?.gameDays]));

  function persist(next: CorruptionCase[]) {
    setCases(next);
    updateGameSave({ antiCorruptionCases: next });
  }

  function handleInvestigate(c: CorruptionCase) {
    if (!save) return;
    const next = cases.map(x => x.id === c.id
      ? { ...x, status: 'investigating' as CaseStatus, progress: 0, daysLeft: 30, startDay: save.gameDays }
      : x);
    persist(next);
  }

  function handleDispose(c: CorruptionCase, d: Disposal) {
    const opt = DISPOSAL_OPTIONS.find(o => o.label === d)!;
    const next = cases.map(x => x.id === c.id
      ? { ...x, status: 'closed' as CaseStatus, disposal: d, progress: 100, daysLeft: 0 }
      : x);
    persist(next);
    if (save) updateGameSave({ meritPoints: (save.meritPoints ?? 0) + opt.meritDelta });
    setShowDisposal(false);
    setSelectedCase(null);
  }

  const pending       = cases.filter(c => c.status === 'pending');
  const investigating = cases.filter(c => c.status === 'investigating');
  const closed        = cases.filter(c => c.status === 'closed');

  // 廉政指数由已结案处置方式综合计算（基础 78 + 每次结案的 integrityDelta）
  const integrityIndex = Math.min(100, Math.max(0,
    78 + closed.reduce((sum, c) => {
      const opt = DISPOSAL_OPTIONS.find(o => o.label === c.disposal);
      return sum + (opt?.integrityDelta ?? 0);
    }, 0)
  ));
  const closedCount  = closed.length;
  const totalAmount  = closed.reduce((s, c) => s + c.amount, 0);

  function renderCase(c: CorruptionCase) {
    const statusColor = c.status === 'closed' ? '#595959' : c.status === 'investigating' ? ACCENT : PRIMARY;
    const statusLabel = c.status === 'closed' ? '已结案' : c.status === 'investigating' ? '调查中' : '待立案';
    return (
      <Pressable
        key={c.id}
        onPress={() => { setSelectedCase(c); setShowDisposal(c.status === 'investigating' && c.progress >= 100); }}
        style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderLeftWidth: 3, borderLeftColor: statusColor, padding: 12, marginBottom: 8 }}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 10, color: ACCENT, fontWeight: '700', letterSpacing: 1 }}>{c.caseNo}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT }}>{c.suspect}</Text>
              <Text style={{ fontSize: 11, color: TEXT_SUB }}>{c.position}</Text>
            </View>
            <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 2 }}>涉案金额：
              <Text style={{ color: PRIMARY, fontWeight: '700' }}>{c.amount}万元</Text>
            </Text>
            <Text style={{ fontSize: 11, color: TEXT_SUB }}>线索来源：{c.source}</Text>
          </View>
          <View style={{ backgroundColor: statusColor, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>{statusLabel}</Text>
          </View>
        </View>
        {c.status === 'investigating' && (
          <View style={{ marginTop: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ fontSize: 10, color: TEXT_SUB }}>调查进度</Text>
              <Text style={{ fontSize: 10, color: ACCENT, fontWeight: '700' }}>{c.progress}%{c.daysLeft > 0 ? `  剩余${c.daysLeft}天` : '  已完成'}</Text>
            </View>
            <View style={{ height: 4, backgroundColor: '#E8E5E0' }}>
              <View style={{ height: 4, width: `${c.progress}%` as `${number}%`, backgroundColor: ACCENT }} />
            </View>
            {c.progress >= 100 && (
              <Pressable
                onPress={() => { setSelectedCase(c); setShowDisposal(true); }}
                style={{ marginTop: 8, backgroundColor: PRIMARY, paddingVertical: 8, alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>作出处置决定</Text>
              </Pressable>
            )}
          </View>
        )}
        {c.status === 'pending' && (
          <Pressable
            onPress={() => handleInvestigate(c)}
            style={{ marginTop: 8, borderWidth: 1, borderColor: PRIMARY, paddingVertical: 8, alignItems: 'center' }}
          >
            <Text style={{ color: PRIMARY, fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>立案调查</Text>
          </Pressable>
        )}
        {c.status === 'closed' && c.disposal && (
          <View style={{ marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 10, color: TEXT_SUB }}>处置结果：</Text>
            <View style={{ backgroundColor: '#F4F4F0', borderWidth: 1, borderColor: BORDER, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ fontSize: 10, color: TEXT_SUB, fontWeight: '700' }}>{c.disposal}</Text>
            </View>
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <StatusBar style="light" backgroundColor={HEADER_BG} />

      {/* 标题栏 */}
      <View style={{ backgroundColor: HEADER_BG, padding: 16, paddingTop: 52, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 18 }}>‹</Text>
        </Pressable>
        <View>
          <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, letterSpacing: 3 }}>廉洁自律 · 惩腐肃贪</Text>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 17, marginTop: 2 }}>反腐专项行动</Text>
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={{ color: TEXT_SUB, fontSize: 13, marginTop: 8 }}>正在加载案件信息...</Text>
        </View>
      ) : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 40 }}>

          {/* 廉政概览 */}
          <View style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, padding: 14, marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
              <View style={{ width: 3, height: 12, backgroundColor: PRIMARY }} />
              <Text style={{ fontSize: 11, color: TEXT, fontWeight: '700', letterSpacing: 2 }}>廉政总览</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1, backgroundColor: '#FFF5F5', borderWidth: 1, borderColor: '#FFCCCC', padding: 12, alignItems: 'center' }}>
                <Text style={{ fontSize: 24, fontWeight: '800', color: PRIMARY }}>{integrityIndex}</Text>
                <Text style={{ fontSize: 10, color: TEXT_SUB, marginTop: 2 }}>廉政指数</Text>
                <View style={{ width: '100%', height: 3, backgroundColor: '#E8E5E0', marginTop: 6 }}>
                  <View style={{ height: 3, width: `${integrityIndex}%` as `${number}%`, backgroundColor: integrityIndex >= 70 ? '#2A7A3B' : PRIMARY }} />
                </View>
              </View>
              <View style={{ flex: 1, backgroundColor: '#FFFBEF', borderWidth: 1, borderColor: '#FFE680', padding: 12, alignItems: 'center' }}>
                <Text style={{ fontSize: 24, fontWeight: '800', color: ACCENT }}>{closedCount}</Text>
                <Text style={{ fontSize: 10, color: TEXT_SUB, marginTop: 2 }}>本年结案数</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F4F4F0', borderWidth: 1, borderColor: BORDER, padding: 12, alignItems: 'center' }}>
                <Text style={{ fontSize: 22, fontWeight: '800', color: TEXT }}>{totalAmount}</Text>
                <Text style={{ fontSize: 10, color: TEXT_SUB, marginTop: 2 }}>追缴金额(万)</Text>
              </View>
            </View>
            {integrityIndex < 60 && (
              <View style={{ marginTop: 10, backgroundColor: '#FFF0F0', borderWidth: 1, borderColor: '#FFAAAA', borderLeftWidth: 3, borderLeftColor: PRIMARY, padding: 10 }}>
                <Text style={{ fontSize: 12, color: PRIMARY, fontWeight: '700' }}>廉政预警：廉政指数偏低，请加强反腐力度</Text>
              </View>
            )}
          </View>

          {/* 调查中案件 */}
          {investigating.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <View style={{ width: 2, height: 10, backgroundColor: ACCENT }} />
                <Text style={{ fontSize: 9, color: TEXT_SUB, fontWeight: '700', letterSpacing: 2 }}>调查中（{investigating.length}件）</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: BORDER }} />
              </View>
              {investigating.map(renderCase)}
            </View>
          )}

          {/* 待立案 */}
          {pending.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <View style={{ width: 2, height: 10, backgroundColor: PRIMARY }} />
                <Text style={{ fontSize: 9, color: PRIMARY, fontWeight: '700', letterSpacing: 2 }}>待立案（{pending.length}件）</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: BORDER }} />
              </View>
              {pending.map(renderCase)}
            </View>
          )}

          {/* 已结案 */}
          {closed.length > 0 && (
            <View style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <View style={{ width: 2, height: 10, backgroundColor: BORDER }} />
                <Text style={{ fontSize: 9, color: TEXT_SUB, fontWeight: '700', letterSpacing: 2 }}>已结案（{closed.length}件）</Text>
                <View style={{ flex: 1, height: 1, backgroundColor: BORDER }} />
              </View>
              {closed.map(renderCase)}
            </View>
          )}

          {cases.length === 0 && (
            <View style={{ padding: 40, alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: TEXT_SUB }}>暂无案件线索</Text>
              <Text style={{ fontSize: 12, color: TEXT_SUB, marginTop: 4 }}>辖区廉洁状况良好</Text>
            </View>
          )}
        </ScrollView>
      )}

      {/* 处置决定弹窗 */}
      <Modal visible={showDisposal && selectedCase !== null} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: CARD, width: '88%', overflow: 'hidden' }}>
            <View style={{ backgroundColor: HEADER_BG, padding: 14 }}>
              <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, letterSpacing: 3 }}>案件处置</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, marginTop: 2 }}>
                {selectedCase?.suspect} — {selectedCase?.caseNo}
              </Text>
            </View>
            <View style={{ padding: 14, gap: 8 }}>
              <Text style={{ fontSize: 12, color: TEXT_SUB, marginBottom: 4 }}>请选择处置方式：</Text>
              {DISPOSAL_OPTIONS.map(opt => (
                <Pressable
                  key={opt.label}
                  onPressIn={() => setDisposePressed(opt.label)}
                  onPressOut={() => setDisposePressed(null)}
                  onPress={() => selectedCase && handleDispose(selectedCase, opt.label)}
                  style={{
                    borderWidth: 1,
                    borderColor: opt.integrityDelta >= 10 ? PRIMARY : opt.integrityDelta < 0 ? '#999' : BORDER,
                    padding: 12,
                    backgroundColor: disposePressed === opt.label ? '#F0EDED' : CARD,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: opt.integrityDelta < 0 ? TEXT_SUB : TEXT }}>{opt.label}</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Text style={{ fontSize: 10, color: opt.integrityDelta >= 0 ? '#2A7A3B' : PRIMARY }}>
                        廉政{opt.integrityDelta >= 0 ? '+' : ''}{opt.integrityDelta}
                      </Text>
                      <Text style={{ fontSize: 10, color: opt.meritDelta >= 0 ? ACCENT : PRIMARY }}>
                        政绩{opt.meritDelta >= 0 ? '+' : ''}{opt.meritDelta}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 3 }}>{opt.desc}</Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => { setShowDisposal(false); setSelectedCase(null); }}
                style={{ marginTop: 4, borderWidth: 1, borderColor: BORDER, paddingVertical: 10, alignItems: 'center' }}
              >
                <Text style={{ color: TEXT_SUB, fontSize: 13 }}>暂不处置</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
