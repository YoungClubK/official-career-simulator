// 组织部页面 - 招募新干部 / 年度编制分配 / 申请调任历史下属 / 年度晋升提报
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import { useGame } from '@/ctx/GameContext';
import {
  getOrCreateQuarterCandidates,
  selectRecruit,
  dismissRecruit,
  confirmRecruits,
  getTransferredSubordinates,
  recallSubordinate,
  getSubordinatesByRank,
} from '@/db/gameApi';
import type { RecruitCandidate, Subordinate } from '@/types/game';
import { getSubAvatarEmoji, getAvatarBgColor, DEPT_CONFIG, FACTION_LABEL, FACTION_COLOR, SUB_LEVEL_NAMES, GAME_YEAR_DAYS } from '@/types/game';
import { StatBar } from '@/components/StatBar';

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
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 12, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Pressable onPress={() => router.back()} style={{ marginRight: 4 }}>
            <Text style={{ color: '#ccc', fontSize: 22 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>人事管理</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>组织部</Text>
            <Text style={{ color: '#a0b4cc', fontSize: 9, marginTop: 1 }}>{save.rankName} · {save.cityName}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 3 }}>
            <Text style={{ color: '#FFD700', fontSize: 11, fontWeight: '700' }}>第{staffYear + 1}年</Text>
            <Text style={{ color: '#a0b4cc', fontSize: 9 }}>历史下属 {transferred.length} 人可召回</Text>
          </View>
        </View>
        {/* Tab 切换 */}
        <View style={{ flexDirection: 'row', gap: 0, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' }}>
          {([
            { key: 'recruit',  label: '招募干部' },
            { key: 'staff',    label: '编制分配' },
            { key: 'recall',   label: `召回下属${transferred.length > 0 ? `(${transferred.length})` : ''}` },
            // 市委以上（rank7+）显示年度提报Tab
            ...(save.rankLevel >= 7 ? [{ key: 'nominate', label: '年度提报' }] : []),
          ] as { key: Tab; label: string }[]).map(t => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={{ flex: 1, paddingVertical: 8, alignItems: 'center', backgroundColor: tab === t.key ? '#A62121' : 'transparent' }}
            >
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: tab === t.key ? '700' : '400' }}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* 反馈条 */}
      {feedback ? (
        <View style={{ backgroundColor: feedbackOk ? '#e8f5e9' : '#ffebee', borderBottomWidth: 1, borderBottomColor: feedbackOk ? '#c8e6c9' : '#ffcdd2', padding: 10 }}>
          <Text style={{ color: feedbackOk ? '#2a7a3b' : '#A62121', fontSize: 12, fontWeight: '600' }}>{feedback}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#C82829" />
        </View>
      ) : (
        <>
          {/* ══════ Tab1：招募干部 ══════ */}
          {tab === 'recruit' && (
            alreadyRecruited || done ? (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
                <Text style={{ fontSize: 36, marginBottom: 16 }}>✅</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: '#1D2D44', marginBottom: 8 }}>本期招募已完成</Text>
                <Text style={{ fontSize: 13, color: '#888', textAlign: 'center', marginBottom: 24 }}>
                  新录用干部已加入下属队伍，90天后可再次招募
                </Text>
                <Pressable onPress={() => setTab('recall')} style={{ backgroundColor: '#1D2D44', paddingHorizontal: 28, paddingVertical: 12, marginBottom: 12 }}>
                  <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>查看可召回历史下属</Text>
                </Pressable>
                <Pressable onPress={() => router.back()} style={{ paddingHorizontal: 28, paddingVertical: 10, borderWidth: 1, borderColor: '#D9D9D9' }}>
                  <Text style={{ color: '#666', fontSize: 13 }}>返回</Text>
                </Pressable>
              </View>
            ) : (
              <FlatList
                data={pendingCandidates}
                keyExtractor={item => item.id}
                contentContainerStyle={{ padding: 14 }}
                contentInsetAdjustmentBehavior="automatic"
                ListHeaderComponent={
                  <View>
                    {selectedCandidates.length > 0 && (
                      <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#1D2D44', padding: 12, marginBottom: 12 }}>
                        <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1, marginBottom: 8 }}>
                          已选队列（优先顺序）· {selectedCandidates.length}/{MAX_SELECT}
                        </Text>
                        {selectedCandidates.map((c, idx) => (
                          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                            <View style={{ width: 22, height: 22, backgroundColor: '#1D2D44', alignItems: 'center', justifyContent: 'center' }}>
                              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{idx + 1}</Text>
                            </View>
                            <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: '#222' }}>{c.name}</Text>
                            <Text style={{ fontSize: 11, color: '#888' }}>能力{c.ability}</Text>
                            {idx > 0 && (
                              <Pressable onPress={() => void handleMoveUp(c)} style={{ paddingHorizontal: 8, paddingVertical: 3, backgroundColor: '#E8F0F8' }}>
                                <Text style={{ fontSize: 11, color: '#1D2D44' }}>↑优先</Text>
                              </Pressable>
                            )}
                            <Pressable onPress={() => void handleDeselect(c)} style={{ paddingHorizontal: 8, paddingVertical: 3, backgroundColor: '#FFF0F0' }}>
                              <Text style={{ fontSize: 11, color: '#A62121' }}>移除</Text>
                            </Pressable>
                          </View>
                        ))}
                        <Pressable
                          onPress={() => void handleConfirm()}
                          disabled={confirming || selectedCandidates.length === 0}
                          style={{ backgroundColor: '#A62121', paddingVertical: 10, alignItems: 'center', marginTop: 8 }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                            {confirming ? '录用中…' : `确认录用 ${selectedCandidates.length} 名干部`}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                    <Text style={{ fontSize: 11, color: '#888', marginBottom: 10, lineHeight: 16 }}>
                      本期共有{candidates.length}名候选人，最多选{MAX_SELECT}名，可调整录用优先顺序。每90天更新一批新候选人。
                    </Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const avatar = getSubAvatarEmoji(item.avatarId, item.gender);
                  return (
                    <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, marginBottom: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <View style={{ width: 42, height: 42, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                          <Text style={{ fontSize: 22 }}>{avatar}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={{ fontSize: 14, fontWeight: '700', color: '#222' }}>{item.name}</Text>
                            <Text style={{ fontSize: 10, color: '#888' }}>{item.gender}</Text>
                            <View style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 6, paddingVertical: 1, borderWidth: 1, borderColor: '#CDD' }}>
                              <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>{item.trait}</Text>
                            </View>
                          </View>
                        </View>
                        <Pressable
                          onPress={() => void handleSelect(item)}
                          style={{ paddingHorizontal: 14, paddingVertical: 7, backgroundColor: canSelectMore ? '#1D2D44' : '#AAA' }}
                        >
                          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>录用</Text>
                        </Pressable>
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
              <View style={{ backgroundColor: '#1D2D44', padding: 14 }}>
                <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2, marginBottom: 4 }}>第{staffYear + 1}年度</Text>
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700', marginBottom: 8 }}>分管部门编制情况</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[
                    { label: '总编制', value: deptQuota.reduce((s, d) => s + d.quota, 0), color: '#FFD700' },
                    { label: '已用', value: deptQuota.reduce((s, d) => s + d.current, 0), color: '#90CAF9' },
                    { label: '空缺', value: deptQuota.reduce((s, d) => s + (d.quota - d.current), 0), color: '#A5D6A7' },
                  ].map(item => (
                    <View key={item.label} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', padding: 8, alignItems: 'center' }}>
                      <Text style={{ color: item.color, fontSize: 18, fontWeight: '700' }}>{item.value}</Text>
                      <Text style={{ color: '#a0b4cc', fontSize: 9, marginTop: 2 }}>{item.label}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* 各部门编制列表 */}
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, gap: 8 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1, marginBottom: 4 }}>各部门编制明细</Text>
                {deptQuota.map((dept, i) => {
                  const pct = Math.round((dept.current / dept.quota) * 100);
                  const fill = pct >= 90 ? '#A62121' : pct >= 60 ? '#2a7a3b' : '#7B5E2A';
                  return (
                    <View key={i} style={{ gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#222' }}>{dept.deptName}</Text>
                        <Text style={{ fontSize: 11, color: '#888' }}>{dept.current}/{dept.quota} 人</Text>
                      </View>
                      <View style={{ height: 6, backgroundColor: '#EEE' }}>
                        <View style={{ height: 6, width: `${pct}%`, backgroundColor: fill }} />
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* 编制申请 */}
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, gap: 8 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1, marginBottom: 4 }}>📋 申请增加编制</Text>
                <Text style={{ fontSize: 11, color: '#888', marginBottom: 6, lineHeight: 17 }}>
                  每年可向组织部提交编制申请，经审批后增加部门人力资源配额。
                </Text>
                {STAFF_REQUEST_TYPES.map((req, idx) => {
                  const isDone = staffRequestDone.has(idx);
                  const canAfford = save.meritPoints >= req.meritCost;
                  return (
                    <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: isDone ? '#2a7a3b' : '#D9D9D9', padding: 10, gap: 8, backgroundColor: isDone ? '#f0faf3' : '#fff' }}>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 12, fontWeight: '700', color: isDone ? '#2a7a3b' : '#222' }}>{req.label}</Text>
                          <View style={{ backgroundColor: isDone ? '#2a7a3b' : '#1D2D44', paddingHorizontal: 5, paddingVertical: 1 }}>
                            <Text style={{ color: '#fff', fontSize: 9 }}>{isDone ? '✓已申请' : `${req.meritCost}政绩`}</Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>{req.desc}</Text>
                        {isDone && <Text style={{ fontSize: 10, color: '#2a7a3b', marginTop: 2 }}>✅ 已获批：{req.result}</Text>}
                      </View>
                      {!isDone && (
                        <Pressable
                          onPress={() => void handleStaffRequest(idx)}
                          disabled={!canAfford}
                          style={{ backgroundColor: canAfford ? '#1D2D44' : '#CCC', paddingHorizontal: 12, paddingVertical: 7 }}
                        >
                          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>申请</Text>
                        </Pressable>
                      )}
                    </View>
                  );
                })}
              </View>

              <View style={{ backgroundColor: '#F0F4F8', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '700', letterSpacing: 1, marginBottom: 4 }}>说明</Text>
                <Text style={{ fontSize: 11, color: '#666', lineHeight: 17 }}>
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
              <View style={{ backgroundColor: '#1D2D44', padding: 12, marginBottom: 4 }}>
                <Text style={{ color: '#FFD700', fontSize: 14, fontWeight: '700', marginBottom: 4 }}>召回历史下属</Text>
                <Text style={{ color: '#a0b4cc', fontSize: 11, lineHeight: 17 }}>
                  这里列出了您曾经共事、后调任他处的下属干部。您可申请将其召回，重新纳入当前职位的管辖队伍。
                </Text>
              </View>

              {recallLoading && <ActivityIndicator size="small" color="#C82829" />}

              {transferred.length === 0 ? (
                <View style={{ alignItems: 'center', padding: 40 }}>
                  <Text style={{ fontSize: 32, marginBottom: 12 }}>📭</Text>
                  <Text style={{ fontSize: 14, color: '#888', fontWeight: '600', marginBottom: 6 }}>暂无可召回的历史下属</Text>
                  <Text style={{ fontSize: 12, color: '#aaa', textAlign: 'center' }}>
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
                    <View key={sub.id} style={{ backgroundColor: recalled ? '#f0faf3' : '#fff', borderWidth: 1, borderColor: recalled ? '#2a7a3b' : '#D9D9D9', padding: 12 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ fontSize: 22 }}>{emoji}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <Text style={{ fontSize: 14, fontWeight: '700', color: '#222' }}>{sub.name}</Text>
                            <View style={{ backgroundColor: factionColor + '22', borderWidth: 1, borderColor: factionColor, paddingHorizontal: 5, paddingVertical: 1 }}>
                              <Text style={{ color: factionColor, fontSize: 9, fontWeight: '700' }}>{factionLabel}</Text>
                            </View>
                            <View style={{ backgroundColor: '#E8F0F8', paddingHorizontal: 5, paddingVertical: 1 }}>
                              <Text style={{ fontSize: 9, color: '#1D2D44' }}>{levelName}</Text>
                            </View>
                          </View>
                          <Text style={{ fontSize: 11, color: '#888', marginTop: 1 }}>
                            {sub.position} · 现任职于 {sub.transferredCity}
                          </Text>
                        </View>
                        {recalled ? (
                          <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 10, paddingVertical: 6 }}>
                            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>已召回</Text>
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => void handleRecall(sub)}
                            disabled={recallLoading}
                            style={{ backgroundColor: '#A62121', paddingHorizontal: 10, paddingVertical: 6 }}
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
              <View style={{ backgroundColor: '#1D2D44', padding: 14, gap: 4 }}>
                <Text style={{ color: 'rgba(160,180,204,0.7)', fontSize: 9, letterSpacing: 2 }}>组织部 · 年度干部考察提报</Text>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>📋 第 {currentYear + 1} 年度晋升提报</Text>
                <Text style={{ color: 'rgba(160,180,204,0.85)', fontSize: 11, lineHeight: 17, marginTop: 4 }}>
                  每年由组织部对市委以上干部进行考察提报，选拔优秀人才报上级党委审核晋升。
                  省级以下干部由省长/省委书记自行决定，无需通过此通道。每年度只能提报一次。
                </Text>
              </View>

              {/* 已完成提示 */}
              {(alreadyNominated || nominateSubmitted) ? (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40, gap: 12 }}>
                  <Text style={{ fontSize: 40 }}>✅</Text>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: '#1D2D44' }}>本年度提报已完成</Text>
                  <Text style={{ fontSize: 12, color: '#888', textAlign: 'center' }}>
                    第 {currentYear + 1} 年度干部晋升提报已提交组织部，等待上级党委审批。
                    {'\n'}下一年度可重新提报。
                  </Text>
                </View>
              ) : (
                <View style={{ padding: 14, gap: 10 }}>
                  {nominateLoading ? (
                    <View style={{ alignItems: 'center', padding: 30 }}>
                      <ActivityIndicator color="#1D3B5E" />
                    </View>
                  ) : nominateSubs.length === 0 ? (
                    <View style={{ alignItems: 'center', paddingVertical: 30 }}>
                      <Text style={{ color: '#888', fontSize: 14 }}>暂无符合条件的提报对象</Text>
                      <Text style={{ color: '#aaa', fontSize: 11, marginTop: 6, textAlign: 'center' }}>
                        需下属在职且职级在市委级别以下
                      </Text>
                    </View>
                  ) : (
                    <>
                      <View style={{ backgroundColor: '#FFF9E6', borderWidth: 1, borderColor: '#E8D080', padding: 10 }}>
                        <Text style={{ fontSize: 11, color: '#7B5E2A' }}>
                          📌 已选 {nominatedIds.size} 人提报 · 建议优先选取能力值≥70、廉洁值≥60的干部
                        </Text>
                      </View>

                      {nominateSubs.map(sub => {
                        const isSelected = nominatedIds.has(sub.id);
                        const avatarEmoji = getSubAvatarEmoji(sub.avatarId ?? 0, sub.gender ?? '男');
                        const avatarBg    = getAvatarBgColor(sub.avatarId ?? 0, sub.faction ?? 'neutral');
                        const factionLabel = FACTION_LABEL[sub.faction] ?? '无';
                        const factionColor = FACTION_COLOR[sub.faction] ?? '#888';
                        const levelName   = SUB_LEVEL_NAMES[sub.subLevel] ?? '待定';
                        // 综合评分：能力40+廉洁30+忠诚20+政绩10
                        const score = Math.round(sub.ability * 0.4 + sub.integrity * 0.3 + sub.loyalty * 0.2 + Math.min(100, sub.experience / 50) * 0.1);
                        const isHighScore = score >= 65;

                        return (
                          <Pressable
                            key={sub.id}
                            onPress={() => handleToggleNominate(sub)}
                            style={{
                              backgroundColor: isSelected ? '#EEF4FF' : '#fff',
                              borderWidth: 1.5,
                              borderColor: isSelected ? '#1D2D44' : '#D0D0D0',
                              padding: 12,
                              flexDirection: 'row',
                              gap: 10,
                              alignItems: 'flex-start',
                            }}
                          >
                            {/* 头像 */}
                            <View style={{ width: 38, height: 38, backgroundColor: avatarBg, alignItems: 'center', justifyContent: 'center' }}>
                              <Text style={{ fontSize: 18 }}>{avatarEmoji}</Text>
                            </View>

                            {/* 信息 */}
                            <View style={{ flex: 1, gap: 3 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: '#222' }}>{sub.name}</Text>
                                {isHighScore && (
                                  <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 5, paddingVertical: 1 }}>
                                    <Text style={{ fontSize: 8, color: '#fff', fontWeight: '700' }}>优秀</Text>
                                  </View>
                                )}
                                <View style={{ backgroundColor: factionColor + '22', paddingHorizontal: 5, paddingVertical: 1 }}>
                                  <Text style={{ fontSize: 8, color: factionColor }}>{factionLabel}</Text>
                                </View>
                              </View>
                              <Text style={{ fontSize: 10, color: '#888' }}>{levelName} · 综合评分 {score}</Text>
                              <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                                <Text style={{ fontSize: 9, color: '#555' }}>能力 {sub.ability}</Text>
                                <Text style={{ fontSize: 9, color: '#555' }}>廉洁 {sub.integrity}</Text>
                                <Text style={{ fontSize: 9, color: '#555' }}>忠诚 {sub.loyalty}</Text>
                              </View>
                            </View>

                            {/* 勾选状态 */}
                            <View style={{
                              width: 22, height: 22,
                              backgroundColor: isSelected ? '#1D2D44' : '#fff',
                              borderWidth: 1.5, borderColor: isSelected ? '#1D2D44' : '#CCC',
                              alignItems: 'center', justifyContent: 'center',
                            }}>
                              {isSelected && <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>✓</Text>}
                            </View>
                          </Pressable>
                        );
                      })}

                      {/* 提交按钮 */}
                      <Pressable
                        onPress={() => void handleSubmitNominate()}
                        disabled={nominatedIds.size === 0}
                        style={{
                          backgroundColor: nominatedIds.size > 0 ? '#1D2D44' : '#CCC',
                          paddingVertical: 14,
                          alignItems: 'center',
                          marginTop: 6,
                        }}
                      >
                        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>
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
    </View>
  );
}
