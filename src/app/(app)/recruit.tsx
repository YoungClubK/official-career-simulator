// 组织部页面 - 招募新干部 / 年度编制分配 / 申请调任历史下属 / 年度晋升提报

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { StatBar } from '@/components/StatBar';
import { useGame } from '@/ctx/GameContext';
import {
  confirmRecruits,
  dismissRecruit,
  getOrCreateQuarterCandidates,
  getSubordinatesByRank,
  getTransferredSubordinates,
  recallSubordinate,
  selectRecruit,
} from '@/db/gameApi';
import type { RecruitCandidate, Subordinate } from '@/types/game';
import { DEPT_CONFIG, FACTION_COLOR, FACTION_LABEL, GAME_YEAR_DAYS, getAvatarBgColor, getSubAvatarEmoji, SUB_LEVEL_NAMES } from '@/types/game';

const MAX_SELECT = 3;
type Tab = 'recruit' | 'staff' | 'recall' | 'nominate';

// ── 年度编制分配：按职级动态计算各部门编制配额 ──────────────────
function getDeptQuota(rankLevel: number): { deptName: string; quota: number; current: number }[] {
  const base = rankLevel <= 6 ? 3 : rankLevel <= 8 ? 5 : rankLevel <= 10 ? 8 : rankLevel <= 12 ? 12 : 15;
  return Object.values(DEPT_CONFIG).map(cfg => ({
    deptName: cfg.name,
    quota: base + Math.floor(Math.random() * 3),
    current: Math.floor(base * 0.6),
  }));
}

// 年度编制申请选项
const STAFF_REQUEST_TYPES = [
  { label: '增加行政人员编制', desc: '向组织部申请增加1名行政岗人员', meritCost: 10, result: '核准增编1名' },
  { label: '申请技术专家岗',   desc: '引进高水平专业技术人才',         meritCost: 20, result: '专家入编，能力+15' },
  { label: '申请领导岗扩编',   desc: '增加副职领导岗位名额',           meritCost: 30, result: '副职名额+1' },
  { label: '申请应急编制',     desc: '特殊事项临时增设岗位',           meritCost: 15, result: '临时编制2名' },
];

export default function RecruitScreen() {
  const router = useRouter();
  const { save, updateGameSave, refreshSave } = useGame();
  const [tab, setTab] = useState<Tab>('recruit');

  // ── Tab1: 招募 ──
  const [candidates, setCandidates] = useState<RecruitCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackOk, setFeedbackOk] = useState(true);
  const [done, setDone] = useState(false);

  // ── Tab2: 编制分配 ──
  const [staffYear] = useState(() => save ? Math.floor(save.gameDays / GAME_YEAR_DAYS) : 0);
  const [staffRequestDone, setStaffRequestDone] = useState<Set<number>>(new Set());
  const [deptQuota] = useState(() => save ? getDeptQuota(save.rankLevel) : []);

  // ── Tab3: 调任历史下属 ──
  const [transferred, setTransferred] = useState<Subordinate[]>([]);
  const [recallLoading, setRecallLoading] = useState(false);
  const [recalledIds, setRecalledIds] = useState<Set<string>>(new Set());

  // ── Tab4: 年度晋升提报（市委以上 rankLevel >= 7）──
  const [nominateSubs, setNominateSubs] = useState<Subordinate[]>([]);
  const [nominateLoading, setNominateLoading] = useState(false);
  const [nominatedIds, setNominatedIds] = useState<Set<string>>(new Set());
  const [nominateSubmitted, setNominateSubmitted] = useState(false);

  // ─── 一键择优招募 ───
  const [autoConfirmVisible, setAutoConfirmVisible] = useState(false);
  const [autoSelected, setAutoSelected] = useState<RecruitCandidate[]>([]);

  // 每年提报一次，记录已提报的年份
  const currentYear = save ? Math.floor(save.gameDays / GAME_YEAR_DAYS) : 0;
  const alreadyNominated = save ? (save.lastAnnualPromoteYear ?? -1) >= currentYear && currentYear > 0 : false;

  const currentQuarter = save ? Math.floor(save.gameDays / 90) : 0;
  const alreadyRecruited = save ? (save.lastRecruitQuarter ?? 0) >= currentQuarter && currentQuarter > 0 : false;

  const showMsg = (msg: string, ok = true) => {
    setFeedback(msg); setFeedbackOk(ok);
    setTimeout(() => setFeedback(''), 3500);
  };

  useFocusEffect(useCallback(() => {
    if (!save) return;
    setLoading(true);
    Promise.all([
      getOrCreateQuarterCandidates(save.id, save.userId, currentQuarter),
      getTransferredSubordinates(save.id),
    ]).then(([cands, trans]) => {
      setCandidates(cands);
      setTransferred(trans);
    }).catch(() => {}).finally(() => setLoading(false));
    // 同时加载提报候选人（市委以上 rankLevel >= 7）
    if (save.rankLevel >= 7) {
      setNominateLoading(true);
      getSubordinatesByRank(save.id, save.rankLevel).then(subs => {
        // 只显示市委以下（subLevel <= 9，即地级市以下）且非调任状态的人员
        const eligible = subs.filter(s => !s.transferredCity && s.subLevel >= 1 && s.subLevel <= Math.max(1, save.rankLevel - 2));
        setNominateSubs(eligible);
        setNominateLoading(false);
      });
    }
  }, [save?.id, currentQuarter])
);

  if (!save) return null;

  const selectedCandidates = candidates.filter(c => c.status === 'selected').sort((a, b) => (a.rankOrder ?? 99) - (b.rankOrder ?? 99));
  const pendingCandidates  = candidates.filter(c => c.status === 'pending');
  const canSelectMore = selectedCandidates.length < MAX_SELECT;

  const handleAutoRecruit = () => {
    // 综合评分：能力40+廉洁30+忠诚20+经验10
    const score = (c: RecruitCandidate) => c.ability * 0.4 + c.integrity * 0.3 + c.loyalty * 0.2 + c.experience * 0.1;
    const available = candidates.filter(c => c.status !== 'dismissed').sort((a, b) => score(b) - score(a));
    setAutoSelected(available.slice(0, MAX_SELECT));
    setAutoConfirmVisible(true);
  };

  const handleAutoConfirmApply = async () => {
    setAutoConfirmVisible(false);
    // 先清除已有选择
    for (const c of selectedCandidates) await dismissRecruit(c.id);
    // 批量选中择优结果
    for (let i = 0; i < autoSelected.length; i++) await selectRecruit(autoSelected[i].id, i + 1);
    setCandidates(prev => prev.map(p => {
      const idx = autoSelected.findIndex(a => a.id === p.id);
      if (idx >= 0) return { ...p, status: 'selected', rankOrder: idx + 1 };
      return { ...p, status: p.status === 'selected' ? 'pending' : p.status, rankOrder: null };
    }));
    showMsg(`✅ 已自动择优选出 ${autoSelected.length} 名候选人，请确认录用`);
  };

  // ─── 招募操作 ───
  const handleSelect = async (c: RecruitCandidate) => {
    if (!canSelectMore) { showMsg(`最多选择${MAX_SELECT}名候选人`, false); return; }
    const nextOrder = selectedCandidates.length + 1;
    await selectRecruit(c.id, nextOrder);
    setCandidates(prev => prev.map(p => p.id === c.id ? { ...p, status: 'selected', rankOrder: nextOrder } : p));
  };

  const handleDeselect = async (c: RecruitCandidate) => {
    await dismissRecruit(c.id);
    const remaining = selectedCandidates.filter(s => s.id !== c.id);
    for (let i = 0; i < remaining.length; i++) await selectRecruit(remaining[i].id, i + 1);
    setCandidates(prev => prev.map(p => {
      if (p.id === c.id) return { ...p, status: 'pending', rankOrder: null };
      const newOrder = remaining.findIndex(r => r.id === p.id);
      if (newOrder >= 0) return { ...p, rankOrder: newOrder + 1 };
      return p;
    }));
  };

  const handleMoveUp = async (c: RecruitCandidate) => {
    const idx = selectedCandidates.findIndex(s => s.id === c.id);
    if (idx <= 0) return;
    const prev = selectedCandidates[idx - 1];
    await selectRecruit(c.id, idx);
    await selectRecruit(prev.id, idx + 1);
    setCandidates(old => old.map(p => {
      if (p.id === c.id) return { ...p, rankOrder: idx };
      if (p.id === prev.id) return { ...p, rankOrder: idx + 1 };
      return p;
    }));
  };

  const handleConfirm = async () => {
    if (!save || selectedCandidates.length === 0) return;
    setConfirming(true);
    const count = await confirmRecruits(save.id, save.userId, currentQuarter);
    await refreshSave();
    showMsg(`✅ 已录用${count}名新干部，已加入下属队伍`);
    setDone(true);
    setConfirming(false);
  };

  // ─── 编制申请操作 ───
  const handleStaffRequest = async (idx: number) => {
    if (!save || staffRequestDone.has(idx)) return;
    const req = STAFF_REQUEST_TYPES[idx];
    if (save.meritPoints < req.meritCost) {
      showMsg(`政绩不足，需 ${req.meritCost} 点`, false); return;
    }
    await updateGameSave({ meritPoints: save.meritPoints - req.meritCost });
    setStaffRequestDone(prev => new Set([...prev, idx]));
    showMsg(`✅ 「${req.label}」申请成功：${req.result}`);
  };

  // ─── 召回历史下属 ───
  const handleRecall = async (sub: Subordinate) => {
    if (!save || recalledIds.has(sub.id)) return;
    setRecallLoading(true);
    const ok = await recallSubordinate(sub.id);
    if (ok) {
      setRecalledIds(prev => new Set([...prev, sub.id]));
      setTransferred(prev => prev.filter(s => s.id !== sub.id));
      showMsg(`✅ ${sub.name} 已从${sub.transferredCity}调回，重新加入您的下属队伍`);
    } else {
      showMsg('召回失败，请稍后重试', false);
    }
    setRecallLoading(false);
  };

  // ─── 年度晋升提报 ───
  const handleToggleNominate = (sub: Subordinate) => {
    setNominatedIds(prev => {
      const next = new Set(prev);
      if (next.has(sub.id)) next.delete(sub.id);
      else next.add(sub.id);
      return next;
    });
  };

  const handleSubmitNominate = async () => {
    if (!save || nominatedIds.size === 0) return;
    // 记录本年度已提报，奖励政绩
    const meritBonus = nominatedIds.size * 15;
    await updateGameSave({
      meritPoints: save.meritPoints + meritBonus,
      lastAnnualPromoteYear: currentYear,
    });
    setNominateSubmitted(true);
    showMsg(`✅ 已向上级组织部提报 ${nominatedIds.size} 名干部，政绩+${meritBonus}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D3B5E" />

      {/* 顶栏 */}
      <View style={{
        backgroundColor: '#1D2D44',
        paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16,
        borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)',
        shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.16, shadowRadius: 8, elevation: 5,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <Pressable onPress={() => router.back()} style={{
            width: 32, height: 32, borderRadius: 16,
            backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
            alignItems: 'center', justifyContent: 'center',
          }}>
            <Text style={{ color: '#fff', fontSize: 20, lineHeight: 24, marginTop: -1 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'rgba(255,255,255,0.40)', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase' }}>人事管理</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.8 }}>组织部</Text>
            <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 9, marginTop: 1 }}>{save.rankName} · {save.cityName}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <View style={{ backgroundColor: 'rgba(255,215,0,0.18)', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: '#FFD700', fontSize: 11, fontWeight: '800' }}>第{staffYear + 1}年</Text>
            </View>
            {transferred.length > 0 && (
              <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 9 }}>可召回 {transferred.length} 人</Text>
            )}
          </View>
        </View>
        {/* Tab 切换 */}
        <View style={{
          flexDirection: 'row', gap: 4,
          backgroundColor: 'rgba(0,0,0,0.20)', borderRadius: 9, padding: 3,
        }}>
          {([
            { key: 'recruit',  label: '招募干部' },
            { key: 'staff',    label: '编制分配' },
            { key: 'recall',   label: transferred.length > 0 ? `召回(${transferred.length})` : '召回下属' },
            ...(save.rankLevel >= 7 ? [{ key: 'nominate', label: '年度提报' }] : []),
          ] as { key: Tab; label: string }[]).map(t => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={{
                flex: 1, paddingVertical: 7, alignItems: 'center', borderRadius: 7,
                backgroundColor: tab === t.key ? '#A62121' : 'transparent',
              }}
            >
              <Text style={{
                color: tab === t.key ? '#fff' : 'rgba(255,255,255,0.55)',
                fontSize: 11, fontWeight: tab === t.key ? '800' : '500',
              }}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* 反馈条 */}
      {feedback ? (
        <View style={{
          backgroundColor: feedbackOk ? '#E8F5E9' : '#FFEBEE',
          borderBottomWidth: 1, borderBottomColor: feedbackOk ? '#C8E6C9' : '#FFCDD2',
          paddingHorizontal: 16, paddingVertical: 10,
          flexDirection: 'row', alignItems: 'center', gap: 8,
        }}>
          <Text style={{ fontSize: 14 }}>{feedbackOk ? '✅' : '⚠️'}</Text>
          <Text style={{ color: feedbackOk ? '#2a7a3b' : '#A62121', fontSize: 12, fontWeight: '700', flex: 1 }}>{feedback}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#EBF0F7', alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="small" color="#1D2D44" />
          </View>
          <Text style={{ color: '#aaa', fontSize: 13 }}>加载中…</Text>
        </View>
      ) : (
        <>
          {/* ══════ Tab1：招募干部 ══════ */}
          {tab === 'recruit' && (
            alreadyRecruited || done ? (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 0 }}>
                <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#E8F5E9', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                  <Text style={{ fontSize: 40 }}>✅</Text>
                </View>
                <Text style={{ fontSize: 17, fontWeight: '800', color: '#1D2D44', marginBottom: 8 }}>本期招募已完成</Text>
                <Text style={{ fontSize: 13, color: '#888', textAlign: 'center', marginBottom: 28, lineHeight: 20 }}>
                  新录用干部已加入下属队伍{'\n'}90天后可再次招募
                </Text>
                <Pressable onPress={() => setTab('recall')} style={{
                  backgroundColor: '#1D2D44', borderRadius: 10,
                  paddingHorizontal: 28, paddingVertical: 13, marginBottom: 10, width: '100%', alignItems: 'center',
                }}>
                  <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>查看可召回历史下属</Text>
                </Pressable>
                <Pressable onPress={() => router.back()} style={{
                  paddingHorizontal: 28, paddingVertical: 11, borderRadius: 10,
                  borderWidth: 1, borderColor: '#E0E0DA', width: '100%', alignItems: 'center',
                }}>
                  <Text style={{ color: '#777', fontSize: 13 }}>返回</Text>
                </Pressable>
              </View>
            ) : (
              <FlatList
                data={pendingCandidates}
                keyExtractor={item => item.id}
                contentContainerStyle={{ padding: 14, paddingBottom: 32 }}
                contentInsetAdjustmentBehavior="automatic"
                ListHeaderComponent={
                  <View>
                    {selectedCandidates.length > 0 && (
                      <View style={{
                        backgroundColor: '#EBF0F7', borderRadius: 12,
                        borderWidth: 1.5, borderColor: '#1D2D44',
                        padding: 14, marginBottom: 14,
                      }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                          <View style={{ width: 3, height: 14, backgroundColor: '#1D2D44', borderRadius: 2 }} />
                          <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1 }}>
                            已选队列（优先顺序）· {selectedCandidates.length}/{MAX_SELECT}
                          </Text>
                        </View>
                        {selectedCandidates.map((c, idx) => (
                          <View key={c.id} style={{
                            flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8,
                            backgroundColor: '#fff', borderRadius: 8, padding: 8,
                          }}>
                            <View style={{
                              width: 24, height: 24, borderRadius: 12,
                              backgroundColor: '#1D2D44', alignItems: 'center', justifyContent: 'center',
                            }}>
                              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{idx + 1}</Text>
                            </View>
                            <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#1A1A1A' }}>{c.name}</Text>
                            <Text style={{ fontSize: 11, color: '#888' }}>能力 {c.ability}</Text>
                            {idx > 0 && (
                              <Pressable onPress={() => void handleMoveUp(c)} style={{
                                paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
                                backgroundColor: '#EBF0F7',
                              }}>
                                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700' }}>↑优先</Text>
                              </Pressable>
                            )}
                            <Pressable onPress={() => void handleDeselect(c)} style={{
                              paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6,
                              backgroundColor: '#FFF0F0',
                            }}>
                              <Text style={{ fontSize: 11, color: '#A62121', fontWeight: '700' }}>移除</Text>
                            </Pressable>
                          </View>
                        ))}
                        <Pressable
                          onPress={() => void handleConfirm()}
                          disabled={confirming || selectedCandidates.length === 0}
                          style={{
                            backgroundColor: '#A62121', borderRadius: 8,
                            paddingVertical: 12, alignItems: 'center', marginTop: 6,
                          }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>
                            {confirming ? '录用中…' : `确认录用 ${selectedCandidates.length} 名干部`}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                    {/* 一键择优招募按钮 */}
                    <Pressable
                      onPress={handleAutoRecruit}
                      style={{
                        backgroundColor: '#1D2D44', borderRadius: 10,
                        paddingVertical: 12, alignItems: 'center',
                        marginBottom: 12,
                        flexDirection: 'row', justifyContent: 'center', gap: 6,
                      }}
                    >
                      <Text style={{ fontSize: 14 }}>⚡</Text>
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>
                        一键择优招募（自动选前 {MAX_SELECT} 名）
                      </Text>
                    </Pressable>
                    <Text style={{ fontSize: 11, color: '#888', marginBottom: 10, lineHeight: 17 }}>
                      本期共有 <Text style={{ color: '#1D2D44', fontWeight: '700' }}>{candidates.length}</Text> 名候选人，最多选 <Text style={{ color: '#1D2D44', fontWeight: '700' }}>{MAX_SELECT}</Text> 名。每90天更新一批新候选人。
                    </Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const avatar = getSubAvatarEmoji(item.avatarId, item.gender);
                  const isSelected = selectedCandidates.some(c => c.id === item.id);
                  const isDismissed = item.status === 'dismissed';
                  return (
                    <View style={{
                      backgroundColor: isDismissed ? '#F7F6F2' : '#fff',
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: isSelected ? '#1D2D44' : '#E8E8E2',
                      borderLeftWidth: isSelected ? 4 : 1,
                      borderLeftColor: isSelected ? '#1D2D44' : '#E8E8E2',
                      padding: 14, marginBottom: 8,
                      opacity: isDismissed ? 0.55 : 1,
                      shadowColor: '#1D2D44',
                      shadowOffset: { width: 0, height: isSelected ? 3 : 1 },
                      shadowOpacity: isSelected ? 0.1 : 0.04,
                      shadowRadius: isSelected ? 6 : 2,
                      elevation: isSelected ? 2 : 1,
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                        <View style={{
                          width: 46, height: 46, borderRadius: 23,
                          backgroundColor: '#EBF0F7',
                          alignItems: 'center', justifyContent: 'center',
                          borderWidth: 2, borderColor: isSelected ? '#1D2D44' : 'rgba(0,0,0,0.06)',
                        }}>
                          <Text style={{ fontSize: 24 }}>{avatar}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={{ fontSize: 15, fontWeight: '700', color: '#1A1A1A', letterSpacing: 0.2 }}>{item.name}</Text>
                            <Text style={{ fontSize: 10, color: '#bbb' }}>{item.gender}</Text>
                            <View style={{ backgroundColor: '#EBF0F7', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                              <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '700' }}>{item.trait}</Text>
                            </View>
                          </View>
                        </View>
                        {!isDismissed && (
                          <Pressable
                            onPress={() => void handleSelect(item)}
                            style={{
                              paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8,
                              backgroundColor: isSelected ? '#0e2240' : canSelectMore ? '#1D2D44' : '#C0C0BA',
                            }}
                          >
                            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{isSelected ? '已选' : '录用'}</Text>
                          </Pressable>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <StatBar label="能力" value={item.ability} />
                          <StatBar label="忠诚" value={item.loyalty} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <StatBar label="廉洁" value={item.integrity} />
                          <StatBar label="经验" value={item.experience} />
                        </View>
                      </View>
                    </View>
                  );
                }}
              />
            )
          )}

          {/* ══════ Tab2：年度编制分配 ══════ */}
          {tab === 'staff' && (
            <ScrollView contentContainerStyle={{ padding: 14, gap: 12 }} contentInsetAdjustmentBehavior="automatic">
              {/* 今年编制概况 */}
              <View style={{
                backgroundColor: '#1D2D44', borderRadius: 12,
                padding: 16,
                shadowColor: '#1D2D44', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4,
              }}>
                <Text style={{ color: 'rgba(160,180,204,0.8)', fontSize: 10, letterSpacing: 2, marginBottom: 4 }}>第{staffYear + 1}年度</Text>
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700', marginBottom: 12 }}>分管部门编制情况</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { label: '总编制', value: deptQuota.reduce((s, d) => s + d.quota, 0), color: '#FFD700' },
                    { label: '已用', value: deptQuota.reduce((s, d) => s + d.current, 0), color: '#90CAF9' },
                    { label: '空缺', value: deptQuota.reduce((s, d) => s + (d.quota - d.current), 0), color: '#A5D6A7' },
                  ].map(stat => (
                    <View key={stat.label} style={{
                      flex: 1, backgroundColor: 'rgba(255,255,255,0.10)',
                      borderRadius: 8, padding: 10, alignItems: 'center',
                    }}>
                      <Text style={{ color: stat.color, fontSize: 20, fontWeight: '800' }}>{stat.value}</Text>
                      <Text style={{ color: 'rgba(160,180,204,0.8)', fontSize: 9, marginTop: 3 }}>{stat.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* 各部门编制列表 */}
              <View style={{
                backgroundColor: '#fff', borderRadius: 12,
                borderWidth: 1, borderColor: '#EBEBEB', padding: 14, gap: 10,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <View style={{ width: 3, height: 13, backgroundColor: '#1D2D44', borderRadius: 2 }} />
                  <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1 }}>各部门编制明细</Text>
                </View>
                {deptQuota.map((dept, i) => {
                  const pct = Math.round((dept.current / dept.quota) * 100);
                  const fill = pct >= 90 ? '#A62121' : pct >= 60 ? '#2a7a3b' : '#7B5E2A';
                  return (
                    <View key={i} style={{ gap: 5 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#1A1A1A' }}>{dept.deptName}</Text>
                        <Text style={{ fontSize: 11, color: '#888' }}>{dept.current} / {dept.quota} 人</Text>
                      </View>
                      <View style={{ height: 7, backgroundColor: '#F0F0EC', borderRadius: 4, overflow: 'hidden' }}>
                        <View style={{ height: 7, width: `${pct}%`, backgroundColor: fill, borderRadius: 4 }} />
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* 编制申请 */}
              <View style={{
                backgroundColor: '#fff', borderRadius: 12,
                borderWidth: 1, borderColor: '#EBEBEB', padding: 14, gap: 10,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                  <View style={{ width: 3, height: 13, backgroundColor: '#1D2D44', borderRadius: 2 }} />
                  <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1 }}>申请增加编制</Text>
                </View>
                <Text style={{ fontSize: 11, color: '#888', lineHeight: 17 }}>
                  每年可向组织部提交编制申请，经审批后增加部门人力资源配额。
                </Text>
                {STAFF_REQUEST_TYPES.map((req, idx) => {
                  const isDone = staffRequestDone.has(idx);
                  const canAfford = save.meritPoints >= req.meritCost;
                  return (
                    <View key={idx} style={{
                      flexDirection: 'row', alignItems: 'center',
                      borderRadius: 9, borderWidth: 1,
                      borderColor: isDone ? '#C8E6C9' : '#E8E8E2',
                      padding: 12, gap: 10,
                      backgroundColor: isDone ? '#F0FFF4' : '#fff',
                    }}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: isDone ? '#2a7a3b' : '#1A1A1A' }}>{req.label}</Text>
                          <View style={{
                            backgroundColor: isDone ? '#2a7a3b' : '#1D2D44',
                            borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2,
                          }}>
                            <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{isDone ? '✓ 已申请' : `${req.meritCost} 政绩`}</Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 10, color: '#888', lineHeight: 14 }}>{req.desc}</Text>
                        {isDone && <Text style={{ fontSize: 10, color: '#2a7a3b', marginTop: 3, fontWeight: '600' }}>已获批：{req.result}</Text>}
                      </View>
                      {!isDone && (
                        <Pressable
                          onPress={() => void handleStaffRequest(idx)}
                          disabled={!canAfford}
                          style={{
                            backgroundColor: canAfford ? '#1D2D44' : '#C0C0BA',
                            borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
                          }}
                        >
                          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>申请</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>

              <View style={{
                backgroundColor: '#EBF0F7', borderRadius: 10,
                borderWidth: 1, borderColor: '#C0D0E8', padding: 12,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <View style={{ width: 3, height: 12, backgroundColor: '#1D2D44', borderRadius: 2 }} />
                  <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '700', letterSpacing: 0.8 }}>说明</Text>
                </View>
                <Text style={{ fontSize: 11, color: '#555', lineHeight: 18 }}>
                  · 编制情况每年（360天）自动重置，根据职级重新分配{'\n'}
                  · 政绩充足时可申请增编，审批结果即时生效{'\n'}
                  · 每项申请在本年度内只能提交一次
                </Text>
              </View>
            </ScrollView>
          )}

          {/* ══════ Tab3：申请召回历史下属 ══════ */}
          {tab === 'recall' && (
            <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }} contentInsetAdjustmentBehavior="automatic">
              <View style={{
                backgroundColor: '#1D2D44', borderRadius: 12,
                padding: 16, marginBottom: 4,
                shadowColor: '#1D2D44', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.18, shadowRadius: 6, elevation: 4,
              }}>
                <Text style={{ color: '#FFD700', fontSize: 15, fontWeight: '800', marginBottom: 6 }}>召回历史下属</Text>
                <Text style={{ color: 'rgba(160,180,204,0.9)', fontSize: 11, lineHeight: 18 }}>
                  这里列出了您曾经共事、后调任他处的下属干部。您可申请将其召回，重新纳入当前职位的管辖队伍。
                </Text>
              </View>

              {recallLoading && (
                <View style={{ alignItems: 'center', paddingVertical: 12 }}>
                  <ActivityIndicator size="small" color="#1D2D44" />
                </View>
              )}

              {transferred.length === 0 ? (
                <View style={{ alignItems: 'center', padding: 40, gap: 12 }}>
                  <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#EBF0F7', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 38 }}>📭</Text>
                  </View>
                  <Text style={{ fontSize: 15, color: '#888', fontWeight: '700' }}>暂无可召回的历史下属</Text>
                  <Text style={{ fontSize: 12, color: '#aaa', textAlign: 'center', lineHeight: 18 }}>
                    在下属管理中将干部调任后，可在此召回。
                  </Text>
                </View>
              ) : (
                transferred.map(sub => {
                  const emoji = getSubAvatarEmoji(sub.avatarId ?? 0, sub.gender ?? '男');
                  const bg    = getAvatarBgColor(sub.avatarId ?? 0, sub.faction ?? 'neutral');
                  const factionLabel = FACTION_LABEL[sub.faction] ?? '无';
                  const factionColor = FACTION_COLOR[sub.faction] ?? '#888';
                  const levelName = SUB_LEVEL_NAMES[sub.subLevel] ?? '待定';
                  const recalled = recalledIds.has(sub.id);
                  return (
                    <View key={sub.id} style={{
                      backgroundColor: recalled ? '#F0FFF4' : '#fff',
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: recalled ? '#C8E6C9' : '#E8E8E2',
                      borderLeftWidth: recalled ? 4 : 1,
                      borderLeftColor: recalled ? '#2a7a3b' : '#E8E8E2',
                      padding: 14,
                    }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                        <View style={{
                          width: 46, height: 46, borderRadius: 23,
                          backgroundColor: bg, alignItems: 'center', justifyContent: 'center',
                          borderWidth: 2, borderColor: 'rgba(255,255,255,0.4)',
                        }}>
                          <Text style={{ fontSize: 24 }}>{emoji}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
                            <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A' }}>{sub.name}</Text>
                            <View style={{
                              backgroundColor: factionColor + '18', borderRadius: 4,
                              borderWidth: 1, borderColor: factionColor + '50',
                              paddingHorizontal: 6, paddingVertical: 2,
                            }}>
                              <Text style={{ color: factionColor, fontSize: 9, fontWeight: '700' }}>{factionLabel}</Text>
                            </View>
                            <View style={{ backgroundColor: '#EBF0F7', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                              <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>{levelName}</Text>
                            </View>
                          </View>
                          <Text style={{ fontSize: 11, color: '#999' }}>
                            {sub.position} · 现任职于 {sub.transferredCity}
                          </Text>
                        </View>
                        {recalled ? (
                          <View style={{ backgroundColor: '#2a7a3b', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 }}>
                            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>已召回</Text>
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => void handleRecall(sub)}
                            disabled={recallLoading}
                            style={{ backgroundColor: '#A62121', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7 }}
                          >
                            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>申请召回</Text>
                          </Pressable>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <View style={{ flex: 1 }}>
                          <StatBar label="能力" value={sub.ability} />
                          <StatBar label="忠诚" value={sub.loyalty} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <StatBar label="廉洁" value={sub.integrity} />
                          <StatBar label="经验" value={sub.experience} />
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
          )}

          {/* ══════ Tab4：年度晋升提报 ══════ */}
          {tab === 'nominate' && (
            <ScrollView contentInsetAdjustmentBehavior="automatic">
              {/* 说明横幅 */}
              <View style={{
                backgroundColor: '#1D2D44',
                padding: 16, gap: 4,
                borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)',
              }}>
                <Text style={{ color: 'rgba(160,180,204,0.65)', fontSize: 9, letterSpacing: 2 }}>组织部 · 年度干部考察提报</Text>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>第 {currentYear + 1} 年度晋升提报</Text>
                <Text style={{ color: 'rgba(160,180,204,0.85)', fontSize: 11, lineHeight: 17, marginTop: 5 }}>
                  每年由组织部对市委以上干部进行考察提报，选拔优秀人才报上级党委审核晋升。
                  省级以下干部由省长/省委书记自行决定，无需通过此通道。每年度只能提报一次。
                </Text>
              </View>

              {/* 已完成提示 */}
              {(alreadyNominated || nominateSubmitted) ? (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 14 }}>
                  <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#E8F5E9', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 40 }}>✅</Text>
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D2D44' }}>本年度提报已完成</Text>
                  <Text style={{ fontSize: 12, color: '#888', textAlign: 'center', lineHeight: 18 }}>
                    第 {currentYear + 1} 年度干部晋升提报已提交组织部，等待上级党委审批。{'\n'}下一年度可重新提报。
                  </Text>
                </View>
              ) : (
                <View style={{ padding: 14, gap: 10 }}>
                  {nominateLoading ? (
                    <View style={{ alignItems: 'center', padding: 30, gap: 12 }}>
                      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#EBF0F7', alignItems: 'center', justifyContent: 'center' }}>
                        <ActivityIndicator color="#1D2D44" />
                      </View>
                    </View>
                  ) : nominateSubs.length === 0 ? (
                    <View style={{ alignItems: 'center', paddingVertical: 36, gap: 10 }}>
                      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#F0F0EC', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ fontSize: 32 }}>📋</Text>
                      </View>
                      <Text style={{ color: '#888', fontSize: 14, fontWeight: '600' }}>暂无符合条件的提报对象</Text>
                      <Text style={{ color: '#aaa', fontSize: 11, textAlign: 'center', lineHeight: 17 }}>
                        需下属在职且职级在市委级别以下
                      </Text>
                    </View>
                  ) : (
                    <>
                      <View style={{
                        backgroundColor: '#FFFBEC', borderRadius: 9,
                        borderWidth: 1, borderColor: '#E8D080', padding: 11,
                        flexDirection: 'row', alignItems: 'center', gap: 8,
                      }}>
                        <Text style={{ fontSize: 13 }}>📌</Text>
                        <Text style={{ fontSize: 11, color: '#7B5E2A', flex: 1, lineHeight: 16 }}>
                          已选 <Text style={{ fontWeight: '800' }}>{nominatedIds.size}</Text> 人提报 · 建议优先选取能力值≥70、廉洁值≥60的干部
                        </Text>
                      </View>

                      {nominateSubs.map(sub => {
                        const isSelected = nominatedIds.has(sub.id);
                        const avatarEmoji = getSubAvatarEmoji(sub.avatarId ?? 0, sub.gender ?? '男');
                        const avatarBg    = getAvatarBgColor(sub.avatarId ?? 0, sub.faction ?? 'neutral');
                        const factionLabel = FACTION_LABEL[sub.faction] ?? '无';
                        const factionColor = FACTION_COLOR[sub.faction] ?? '#888';
                        const levelName   = SUB_LEVEL_NAMES[sub.subLevel] ?? '待定';
                        const score = Math.round(sub.ability * 0.4 + sub.integrity * 0.3 + sub.loyalty * 0.2 + Math.min(100, sub.experience / 50) * 0.1);
                        const isHighScore = score >= 65;

                        return (
                          <Pressable
                            key={sub.id}
                            onPress={() => handleToggleNominate(sub)}
                            style={{
                              backgroundColor: isSelected ? '#EBF0F7' : '#fff',
                              borderRadius: 10,
                              borderWidth: isSelected ? 2 : 1,
                              borderColor: isSelected ? '#1D2D44' : '#E8E8E2',
                              borderLeftWidth: isSelected ? 4 : 1,
                              borderLeftColor: isSelected ? '#1D2D44' : '#E8E8E2',
                              padding: 12,
                              flexDirection: 'row',
                              gap: 12,
                              alignItems: 'flex-start',
                            }}
                          >
                            {/* 头像 */}
                            <View style={{
                              width: 42, height: 42, borderRadius: 21,
                              backgroundColor: avatarBg, alignItems: 'center', justifyContent: 'center',
                              borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)',
                            }}>
                              <Text style={{ fontSize: 20 }}>{avatarEmoji}</Text>
                            </View>

                            {/* 信息 */}
                            <View style={{ flex: 1, gap: 4 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: '#1A1A1A' }}>{sub.name}</Text>
                                {isHighScore && (
                                  <View style={{ backgroundColor: '#2a7a3b', borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 }}>
                                    <Text style={{ fontSize: 8, color: '#fff', fontWeight: '800' }}>优秀</Text>
                                  </View>
                                )}
                                <View style={{
                                  backgroundColor: factionColor + '18', borderRadius: 4,
                                  borderWidth: 1, borderColor: factionColor + '44',
                                  paddingHorizontal: 5, paddingVertical: 2,
                                }}>
                                  <Text style={{ fontSize: 8, color: factionColor, fontWeight: '700' }}>{factionLabel}</Text>
                                </View>
                              </View>
                              <Text style={{ fontSize: 10, color: '#888' }}>{levelName} · 综合评分 <Text style={{ color: isHighScore ? '#2a7a3b' : '#888', fontWeight: '700' }}>{score}</Text></Text>
                              <View style={{ flexDirection: 'row', gap: 10, marginTop: 2 }}>
                                <Text style={{ fontSize: 9, color: '#666' }}>能力 {sub.ability}</Text>
                                <Text style={{ fontSize: 9, color: '#666' }}>廉洁 {sub.integrity}</Text>
                                <Text style={{ fontSize: 9, color: '#666' }}>忠诚 {sub.loyalty}</Text>
                              </View>
                            </View>

                            {/* 勾选状态 */}
                            <View style={{
                              width: 24, height: 24, borderRadius: 12,
                              backgroundColor: isSelected ? '#1D2D44' : '#fff',
                              borderWidth: 2, borderColor: isSelected ? '#1D2D44' : '#D0D0D0',
                              alignItems: 'center', justifyContent: 'center',
                            }}>
                              {isSelected && <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>✓</Text>}
                            </View>
                          </Pressable>
                        );
                      })}

                      {/* 提交按钮 */}
                      <Pressable
                        onPress={() => void handleSubmitNominate()}
                        disabled={nominatedIds.size === 0}
                        style={{
                          backgroundColor: nominatedIds.size > 0 ? '#1D2D44' : '#C0C0BA',
                          paddingVertical: 15,
                          alignItems: 'center',
                          borderRadius: 10,
                          marginTop: 8,
                        }}
                      >
                        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14, letterSpacing: 0.5 }}>
                          {nominatedIds.size > 0
                            ? `📤 提报 ${nominatedIds.size} 名干部至上级组织部`
                            : '请先选择提报对象'}
                        </Text>
                      </Pressable>
                    </>
                  )}
                </View>
              )}
            </ScrollView>
          )}
        </>
      )}

      {/* ── 一键择优招募确认弹窗 ── */}
      {autoConfirmVisible && (
        <View style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 24,
        }}>
          <View style={{
            backgroundColor: '#fff', width: '100%', borderRadius: 14, overflow: 'hidden',
            shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 20, elevation: 12,
          }}>
            {/* 弹窗标题 */}
            <View style={{ backgroundColor: '#1D2D44', paddingVertical: 14, paddingHorizontal: 18 }}>
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15, letterSpacing: 0.8 }}>⚡ 一键择优招募</Text>
              <Text style={{ color: 'rgba(160,180,204,0.85)', fontSize: 11, marginTop: 3 }}>
                按综合评分自动选出以下 {autoSelected.length} 名优质候选人
              </Text>
            </View>
            <View style={{ padding: 16, gap: 8 }}>
              {autoSelected.map((c, idx) => {
                const score = Math.round(c.ability * 0.4 + c.integrity * 0.3 + c.loyalty * 0.2 + c.experience * 0.1);
                return (
                  <View key={c.id} style={{
                    flexDirection: 'row', alignItems: 'center', gap: 10,
                    backgroundColor: '#F4F7FB', borderRadius: 9, padding: 10,
                    borderWidth: 1, borderColor: '#D8E4F0',
                  }}>
                    <View style={{
                      width: 24, height: 24, borderRadius: 12,
                      backgroundColor: '#1D2D44', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{idx + 1}</Text>
                    </View>
                    <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#1A1A1A' }}>{c.name}</Text>
                    <Text style={{ fontSize: 11, color: '#888' }}>能力 {c.ability}</Text>
                    <View style={{ backgroundColor: '#EBF0F7', borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2 }}>
                      <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '700' }}>综合 {score}</Text>
                    </View>
                  </View>
                );
              })}
              <Text style={{ fontSize: 11, color: '#999', lineHeight: 17, marginTop: 4 }}>
                * 综合评分 = 能力×40% + 廉洁×30% + 忠诚×20% + 经验×10%
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <Pressable
                  onPress={() => setAutoConfirmVisible(false)}
                  style={{ flex: 1, borderWidth: 1, borderColor: '#D0D0D0', borderRadius: 9, paddingVertical: 13, alignItems: 'center', backgroundColor: '#fff' }}
                >
                  <Text style={{ color: '#666', fontSize: 13, fontWeight: '600' }}>取消</Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleAutoConfirmApply()}
                  style={{ flex: 2, backgroundColor: '#1D2D44', borderRadius: 9, paddingVertical: 13, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800', letterSpacing: 0.5 }}>确认择优选入</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
