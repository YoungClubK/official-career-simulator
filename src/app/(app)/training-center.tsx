// 干部培训班 — 定期组织下属参加培训，提升能力、忠诚、经验属性

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useMemo, useState } from 'react';
import {ActivityIndicator, FlatList,Pressable, ScrollView, Text, 
  View, 
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '@/ctx/GameContext';
import { getSubordinatesByRank, updateSubordinateAttrs } from '@/db/gameApi';
import type { Subordinate } from '@/types/game';
import { formatMoney } from '@/types/game';

// ─── 培训课程配置 ──────────────────────────────────────────
interface TrainingProgram {
  id: string;
  icon: string;
  title: string;
  desc: string;
  color: string;
  bg: string;
  cooldownDays: number;
  costPerPerson: number;    // 万元/人
  maxAttendees: number;
  effects: { attr: keyof Subordinate; label: string; delta: number }[];
  badge: string;
}

const TRAINING_PROGRAMS: TrainingProgram[] = [
  {
    id: 'party',
    icon: '🏫', title: '党性教育培训班',
    desc: '赴党校参加廉洁从政培训，强化党纪党规意识，提升干部忠诚度与廉洁水平',
    color: '#B71C1C', bg: '#FFEBEE',
    cooldownDays: 60, costPerPerson: 1, maxAttendees: 8,
    effects: [
      { attr: 'loyalty',   label: '忠诚',  delta: 6 },
      { attr: 'integrity', label: '廉洁',  delta: 5 },
    ],
    badge: '党校结业证书',
  },
  {
    id: 'ability',
    icon: '🎓', title: '综合能力提升班',
    desc: '赴高校参加专业知识和管理技能培训，提升实务能力与工作经验',
    color: '#1565C0', bg: '#E3F2FD',
    cooldownDays: 45, costPerPerson: 2, maxAttendees: 6,
    effects: [
      { attr: 'ability',    label: '能力',  delta: 5 },
      { attr: 'experience', label: '经验',  delta: 4 },
    ],
    badge: '能力培训结业证',
  },
  {
    id: 'leadership',
    icon: '🤝', title: '领导力研修班',
    desc: '组织骨干干部赴外省参加领导力与决策管理研修，全面提升综合实力与实战经验',
    color: '#4527A0', bg: '#EDE7F6',
    cooldownDays: 90, costPerPerson: 3, maxAttendees: 5,
    effects: [
      { attr: 'loyalty',    label: '忠诚',  delta: 4 },
      { attr: 'ability',    label: '能力',  delta: 5 },
      { attr: 'experience', label: '经验',  delta: 6 },
    ],
    badge: '研修结业证书',
  },
  {
    id: 'integrity',
    icon: '⚖️', title: '廉政警示教育',
    desc: '参观廉政教育基地，观看警示片，深刻认识腐败危害，显著提升廉洁度',
    color: '#2E7D32', bg: '#E8F5E9',
    cooldownDays: 30, costPerPerson: 0.5, maxAttendees: 12,
    effects: [
      { attr: 'integrity', label: '廉洁',  delta: 8 },
      { attr: 'loyalty',   label: '忠诚',  delta: 3 },
    ],
    badge: '廉洁教育合格证',
  },
];

// ─── 主页面 ────────────────────────────────────────────────
export default function TrainingCenterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { save, updateGameSave } = useGame();

  const [subs, setSubs] = useState<Subordinate[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [phase, setPhase] = useState<'programs' | 'select' | 'confirm' | 'done'>('programs');
  const [selectedProgram, setSelectedProgram] = useState<TrainingProgram | null>(null);
  const [selectedSubIds, setSelectedSubIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [resultMsg, setResultMsg] = useState('');

  const cooldowns = useMemo(() => save?.trainingCooldowns ?? {}, [save?.trainingCooldowns]);

  useFocusEffect(useCallback(() => {
    if (!save) return;
    setLoadingSubs(true);
    getSubordinatesByRank(save.id, save.rankLevel).then(data => {
      setSubs(data);
      setLoadingSubs(false);
    });
  }, [save?.id, save?.rankLevel]));

  const getCooldownRemain = (programId: string): number => {
    const lastDay = cooldowns[programId] ?? 0;
    const prog = TRAINING_PROGRAMS.find(p => p.id === programId);
    if (!prog || !save) return 0;
    return Math.max(0, lastDay + prog.cooldownDays - save.gameDays);
  };

  const handleSelectProgram = (prog: TrainingProgram) => {
    setSelectedProgram(prog);
    setSelectedSubIds(new Set());
    setPhase('select');
  };

  // ─── 一键择优培训 ───
  const handleAutoSelectBest = () => {
    if (!selectedProgram) return;
    // 综合评分：能力40+廉洁30+忠诚20+经验10
    const score = (s: Subordinate) => s.ability * 0.4 + s.integrity * 0.3 + s.loyalty * 0.2 + s.experience * 0.1;
    const sorted = [...subs].sort((a, b) => score(b) - score(a));
    const best = sorted.slice(0, selectedProgram.maxAttendees);
    setSelectedSubIds(new Set(best.map(s => s.id)));
  };

  const toggleSub = (subId: string) => {
    if (!selectedProgram) return;
    setSelectedSubIds(prev => {
      const next = new Set(prev);
      if (next.has(subId)) {
        next.delete(subId);
      } else if (next.size < selectedProgram.maxAttendees) {
        next.add(subId);
      }
      return next;
    });
  };

  const totalCost = useMemo(() => {
    if (!selectedProgram) return 0;
    return selectedSubIds.size * selectedProgram.costPerPerson;
  }, [selectedSubIds.size, selectedProgram]);

  const handleConfirmTraining = async () => {
    if (!save || !selectedProgram || selectedSubIds.size === 0) return;
    if (save.fundBalance < totalCost) return;
    setSaving(true);

    // 批量更新下属属性
    await Promise.all(
      Array.from(selectedSubIds).map(subId => {
        const sub = subs.find(s => s.id === subId);
        if (!sub) return Promise.resolve();
        const updates: Record<string, number> = {};
        for (const eff of selectedProgram.effects) {
          const key = eff.attr as keyof Subordinate;
          const cur = (sub[key] as number) ?? 0;
          updates[key as string] = Math.min(100, cur + eff.delta);
        }
        return updateSubordinateAttrs(subId, updates);
      })
    );

    // 扣除资金，记录冷却，+政绩
    const meritBonus = selectedSubIds.size * 3;
    await updateGameSave({
      fundBalance: save.fundBalance - totalCost,
      meritPoints: save.meritPoints + meritBonus,
      trainingCooldowns: { ...cooldowns, [selectedProgram.id]: save.gameDays },
    });

    setResultMsg(
      `🎓 本次培训圆满完成！\n${selectedSubIds.size} 名干部获得「${selectedProgram.badge}」，\n队伍整体素质显著提升。政绩 +${meritBonus}`
    );
    setSaving(false);
    setPhase('done');
  };

  if (!save) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F5F8' }}>
      <StatusBar style="light" backgroundColor="#1D2D44" />

      {/* 顶栏 */}
      <View style={{
        backgroundColor: '#1D2D44',
        paddingTop: insets.top + 12, paddingBottom: 16, paddingHorizontal: 16,
        flexDirection: 'row', alignItems: 'center',
      }}>
        <Pressable
          onPress={() => {
            if (phase === 'programs') router.back();
            else setPhase('programs');
          }}
          style={{
            marginRight: 12, width: 32, height: 32, borderRadius: 16,
            backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#FFF', fontSize: 16 }}>←</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#FFF', letterSpacing: 0.5 }}>
            🎓 干部培训中心
          </Text>
          <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 1 }}>
            投资培养下属，提升队伍整体战斗力
          </Text>
        </View>
        <View style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
          <Text style={{ fontSize: 12, color: '#A0C4E8', fontWeight: '700' }}>
            ¥{formatMoney(save.fundBalance)}
          </Text>
        </View>
      </View>

      {/* ── 课程列表 ── */}
      {phase === 'programs' && (
        <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 48 }}>
          <View style={{
            backgroundColor: '#EEF2F7', borderRadius: 10, padding: 12,
            flexDirection: 'row', alignItems: 'center', gap: 8,
          }}>
            <Text style={{ fontSize: 16 }}>💡</Text>
            <Text style={{ fontSize: 12, color: '#2A5A8B', flex: 1, lineHeight: 18 }}>
              定期送下属参加培训可大幅提升能力、忠诚和廉洁属性，降低腐败风险，加速队伍成长。
            </Text>
          </View>

          {TRAINING_PROGRAMS.map(prog => {
            const remain = getCooldownRemain(prog.id);
            const isLocked = remain > 0;
            return (
              <Pressable
                key={prog.id}
                onPress={() => !isLocked && handleSelectProgram(prog)}
                style={{
                  backgroundColor: '#FFF', borderRadius: 12,
                  borderWidth: 1, borderColor: isLocked ? '#E8E8E6' : prog.color + '44',
                  overflow: 'hidden', opacity: isLocked ? 0.7 : 1,
                }}
              >
                <View style={{ flexDirection: 'row' }}>
                  <View style={{ width: 4, backgroundColor: isLocked ? '#CCC' : prog.color }} />
                  <View style={{ flex: 1, padding: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Text style={{ fontSize: 20 }}>{prog.icon}</Text>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: isLocked ? '#AAA' : '#1A1A1A', flex: 1 }}>
                        {prog.title}
                      </Text>
                      {isLocked
                        ? <View style={{ backgroundColor: '#F2F2F0', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                            <Text style={{ fontSize: 10, color: '#888' }}>冷却 {remain} 天</Text>
                          </View>
                        : <View style={{ backgroundColor: prog.bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                            <Text style={{ fontSize: 10, color: prog.color, fontWeight: '700' }}>可报名</Text>
                          </View>
                      }
                    </View>
                    <Text style={{ fontSize: 12, color: '#777', lineHeight: 18, marginBottom: 10 }}>
                      {prog.desc}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                      {prog.effects.map(eff => (
                        <View key={String(eff.attr)} style={{ backgroundColor: prog.bg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ fontSize: 10, color: prog.color, fontWeight: '600' }}>
                            {eff.label} +{eff.delta}
                          </Text>
                        </View>
                      ))}
                    </View>
                    <View style={{ flexDirection: 'row', gap: 14 }}>
                      <Text style={{ fontSize: 11, color: '#999' }}>💰 {prog.costPerPerson}万/人</Text>
                      <Text style={{ fontSize: 11, color: '#999' }}>👥 最多 {prog.maxAttendees} 人</Text>
                      <Text style={{ fontSize: 11, color: '#999' }}>⏱ 冷却 {prog.cooldownDays} 天</Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {/* ── 选择参训人员 ── */}
      {phase === 'select' && selectedProgram && (
        <View style={{ flex: 1 }}>
          <View style={{
            backgroundColor: selectedProgram.bg, paddingHorizontal: 14, paddingVertical: 10,
            flexDirection: 'row', alignItems: 'center', gap: 8,
          }}>
            <Text style={{ fontSize: 14 }}>{selectedProgram.icon}</Text>
            <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: selectedProgram.color }}>
              {selectedProgram.title}
            </Text>
            <Text style={{ fontSize: 12, color: selectedProgram.color }}>
              已选 {selectedSubIds.size}/{selectedProgram.maxAttendees}
            </Text>
          </View>

          {/* 一键择优培训 */}
          <Pressable
            onPress={handleAutoSelectBest}
            style={{
              backgroundColor: selectedProgram.color, marginHorizontal: 12, marginTop: 10,
              borderRadius: 9, paddingVertical: 11, alignItems: 'center',
              flexDirection: 'row', justifyContent: 'center', gap: 6,
            }}
          >
            <Text style={{ fontSize: 13 }}>⚡</Text>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>
              一键择优（自动选 {selectedProgram.maxAttendees} 名优秀干部）
            </Text>
          </Pressable>

          {loadingSubs
            ? <ActivityIndicator style={{ marginTop: 40 }} color="#1D2D44" />
            : (
              <FlatList
                data={subs}
                keyExtractor={s => s.id}
                contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: 100 }}
                ListEmptyComponent={
                  <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                    <Text style={{ fontSize: 36, marginBottom: 10 }}>👤</Text>
                    <Text style={{ fontSize: 14, color: '#888' }}>暂无下属可参训</Text>
                  </View>
                }
                renderItem={({ item }) => {
                  const selected = selectedSubIds.has(item.id);
                  return (
                    <Pressable
                      onPress={() => toggleSub(item.id)}
                      style={{
                        backgroundColor: selected ? selectedProgram.bg : '#FFF',
                        borderRadius: 10, borderWidth: 1,
                        borderColor: selected ? selectedProgram.color : '#EBEBEA',
                        padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10,
                      }}
                    >
                      <View style={{
                        width: 36, height: 36, borderRadius: 18,
                        backgroundColor: selected ? selectedProgram.color : '#EEF2F7',
                        alignItems: 'center', justifyContent: 'center',
                      }}>
                        <Text style={{ fontSize: 18 }}>👤</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A' }}>
                          {item.name}
                          <Text style={{ fontSize: 11, color: '#888', fontWeight: '400' }}>
                            {' '}· {item.deptPosition ?? '工作人员'}
                          </Text>
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                          <Text style={{ fontSize: 10, color: '#888' }}>能力 {item.ability}</Text>
                          <Text style={{ fontSize: 10, color: '#888' }}>忠诚 {item.loyalty}</Text>
                          <Text style={{ fontSize: 10, color: '#888' }}>廉洁 {item.integrity}</Text>
                          <Text style={{ fontSize: 10, color: '#888' }}>经验 {item.experience}</Text>
                        </View>
                      </View>
                      <View style={{
                        width: 22, height: 22, borderRadius: 11,
                        backgroundColor: selected ? selectedProgram.color : '#F2F2F0',
                        alignItems: 'center', justifyContent: 'center',
                      }}>
                        {selected && <Text style={{ fontSize: 12, color: '#FFF' }}>✓</Text>}
                      </View>
                    </Pressable>
                  );
                }}
              />
            )
          }

          {/* 底部确认栏 */}
          <View style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: '#EBEBEA',
            padding: 14, paddingBottom: 14 + insets.bottom, gap: 10,
          }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#555' }}>
                合计费用：<Text style={{ fontWeight: '700', color: '#C62828' }}>{totalCost}万元</Text>
              </Text>
              <Text style={{ fontSize: 12, color: '#888' }}>
                参训人数：{selectedSubIds.size} 人
              </Text>
            </View>
            <Pressable
              onPress={() => selectedSubIds.size > 0 && setPhase('confirm')}
              style={{
                backgroundColor: selectedSubIds.size > 0 ? selectedProgram.color : '#CCC',
                borderRadius: 10, padding: 14, alignItems: 'center',
              }}
            >
              <Text style={{ fontSize: 14, fontWeight: '800', color: '#FFF' }}>
                确认报名参训 →
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* ── 确认页 ── */}
      {phase === 'confirm' && selectedProgram && (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 48 }}>
          <View style={{ backgroundColor: selectedProgram.bg, borderRadius: 16, padding: 20, alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 48 }}>{selectedProgram.icon}</Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: selectedProgram.color }}>
              确认开展培训
            </Text>
            <Text style={{ fontSize: 12, color: selectedProgram.color + 'AA', textAlign: 'center' }}>
              {selectedProgram.title}
            </Text>
          </View>

          {/* 参训人员 */}
          <View style={{ backgroundColor: '#FFF', borderRadius: 12, padding: 16, gap: 8, borderWidth: 1, borderColor: '#EBEBEA' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44' }}>👥 参训人员（{selectedSubIds.size}人）</Text>
            {subs.filter(s => selectedSubIds.has(s.id)).map(sub => (
              <View key={sub.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 14 }}>👤</Text>
                <Text style={{ fontSize: 13, color: '#333' }}>{sub.name}</Text>
                <Text style={{ fontSize: 11, color: '#999' }}>({sub.deptPosition ?? '工作人员'})</Text>
              </View>
            ))}
          </View>

          {/* 效果 & 费用 */}
          <View style={{ backgroundColor: '#FFF', borderRadius: 12, padding: 16, gap: 8, borderWidth: 1, borderColor: '#EBEBEA' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44', marginBottom: 4 }}>📊 培训效果（每人）</Text>
            {selectedProgram.effects.map(eff => (
              <View key={String(eff.attr)} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: '#555' }}>{eff.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#2E7D32' }}>+ {eff.delta}</Text>
              </View>
            ))}
            <View style={{ height: 1, backgroundColor: '#F2F2F0', marginVertical: 4 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#555' }}>总费用</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#C62828' }}>- {totalCost}万元</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#555' }}>政绩奖励</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#B36800' }}>+ {selectedSubIds.size * 3}</Text>
            </View>
          </View>

          <Pressable
            onPress={handleConfirmTraining}
            disabled={saving || save.fundBalance < totalCost}
            style={{
              backgroundColor: saving || save.fundBalance < totalCost ? '#AAA' : selectedProgram.color,
              borderRadius: 12, padding: 16, alignItems: 'center',
            }}
          >
            {saving
              ? <ActivityIndicator color="#FFF" />
              : <Text style={{ fontSize: 15, fontWeight: '800', color: '#FFF' }}>
                  {save.fundBalance < totalCost ? '资金不足' : '开始培训 →'}
                </Text>
            }
          </Pressable>
          <Pressable onPress={() => setPhase('select')} style={{ alignItems: 'center', paddingVertical: 4 }}>
            <Text style={{ fontSize: 13, color: '#888' }}>返回修改</Text>
          </Pressable>
        </ScrollView>
      )}

      {/* ── 完成 ── */}
      {phase === 'done' && selectedProgram && (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 48, alignItems: 'center' }}>
          <View style={{ backgroundColor: '#E8F5E9', borderRadius: 16, padding: 24, alignItems: 'center', gap: 10, width: '100%' }}>
            <Text style={{ fontSize: 52 }}>🎓</Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#2E7D32' }}>培训圆满完成！</Text>
            <Text style={{ fontSize: 13, color: '#388E3C', textAlign: 'center', lineHeight: 22 }}>
              {resultMsg}
            </Text>
          </View>
          <Pressable
            onPress={() => { setPhase('programs'); setSelectedProgram(null); setSelectedSubIds(new Set()); }}
            style={{ backgroundColor: '#1D2D44', borderRadius: 12, padding: 16, alignItems: 'center', width: '100%' }}
          >
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#FFF' }}>返回培训列表</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={{ alignItems: 'center', paddingVertical: 4 }}>
            <Text style={{ fontSize: 13, color: '#888' }}>回到主界面</Text>
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}
