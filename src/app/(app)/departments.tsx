// 职能管理总览页 - 十二大部门入口

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { BenchmarkBar, HairlineRule, SealBadge, StatusPulse, TickScale } from '@/components/DetailDecor';
import { SectionHeader } from '@/components/NavCard';
import { useGame } from '@/ctx/GameContext';
import { C, F, R, SHADOW, alpha } from '@/lib/ds';
import { autoAssignSubordinates, getDeptStaffCounts, getSubordinates, rewardDeptHead } from '@/db/gameApi';
import type { DeptKey, Subordinate } from '@/types/game';
import { DEPT_CONFIG, gameDaysToDate, getDeptNameByRank, getDeptStaffQuota, SUB_LEVEL_NAMES } from '@/types/game';

const DEPT_BG: Record<DeptKey, string> = {
  police:      '#1D2D44',
  ndrc:        '#1a4a2e',
  finance:     '#4a2a0a',
  urban:       '#2a1a4e',
  education:   '#0a3a4a',
  health:      '#4a0a1a',
  ecology:     '#1a3a1a',
  market:      '#3a2a0a',
  agriculture: '#2a3a0a',
  personnel:   '#1a2a4a',
  invest:      '#3a1a4a',
  tax:         '#2a1a1a',
  petition:    '#2a1a3a',
  organization:'#2a0a2a',
};

type DeptReward = { subId: string; deptKey: DeptKey; isReward: boolean };

export default function DepartmentsScreen() {
  const router = useRouter();
  const { save } = useGame();
  const [chiefMap, setChiefMap] = useState<Partial<Record<DeptKey, Subordinate>>>({});
  const [allSubs, setAllSubs] = useState<Subordinate[]>([]);
  const [treeMode, setTreeMode] = useState(false);
  const [staffCounts, setStaffCounts] = useState<Record<string, number>>({});
  const [rewardModal, setRewardModal] = useState<DeptReward | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [autoAssignLoading, setAutoAssignLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!save) return;
    const [subs, counts] = await Promise.all([
      getSubordinates(save.id),
      getDeptStaffCounts(save.id),
    ]);
    const map: Partial<Record<DeptKey, Subordinate>> = {};
    subs.filter(s => s.isAppointed && s.appointedDept && s.deptPosition === 'head')
      .forEach((s: Subordinate) => {
        if (s.appointedDept) map[s.appointedDept] = s;
      });
    setChiefMap(map);
    setAllSubs(subs);
    setStaffCounts(counts);
  }, [save]);

  useFocusEffect(useCallback(() => { void loadData(); }, [loadData]));

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const handleReward = async (pending: DeptReward) => {
    if (!pending.subId) return;
    await rewardDeptHead(pending.subId, pending.isReward);
    setRewardModal(null);
    showToast(pending.isReward ? '已发出表扬，局长忠诚度提升' : '已实施问责，局长需改进工作');
    await loadData();
  };

  // 一键分配空缺部门：自动将未在岗下属按能力分配到空缺部门
  const handleAutoAssign = async () => {
    if (!save || autoAssignLoading) return;
    const vacantCount = deptKeys.filter(k => !chiefMap[k]).length;
    if (vacantCount === 0) {
      showToast('所有部门均已配备正职，无需分配');
      return;
    }
    setAutoAssignLoading(true);
    const assigned = await autoAssignSubordinates(save.id, save.userId, save.rankLevel);
    await loadData();
    setAutoAssignLoading(false);
    if (assigned > 0) {
      showToast(`分配完成，共上任 ${assigned} 名正职，部门已补充到位`);
    } else {
      showToast('暂无可用后备干部，请先培养下属');
    }
  };

  const deptKeys = Object.keys(DEPT_CONFIG) as DeptKey[];
  const vacantDepts = deptKeys.filter(k => !chiefMap[k]);
  const vacantCount = vacantDepts.length;
  const staffCountsAll = Object.values(staffCounts).reduce((s, n) => s + n, 0);
  const appointedCount = deptKeys.length - vacantCount;
  const totalStaff = allSubs.filter(s => s.isAppointed).length;
  const avgAbility = useMemo(() => {
    const appointed = allSubs.filter(s => s.isAppointed && s.appointedDept);
    return appointed.length ? Math.round(appointed.reduce((sum, s) => sum + (s.ability ?? 0), 0) / appointed.length) : 0;
  }, [allSubs]);
  const headRoster = useMemo(() =>
    deptKeys.map(key => ({ key, chief: chiefMap[key] ?? null })).filter(x => x.chief),
  [chiefMap, deptKeys]);

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>

      {/* 档案页眉 */}
      <ArchiveHeader
        eyebrow="ORGANIZATION"
        title="职能管理"
        subtitle={`${save?.cityName} · ${save?.rankName} · ${gameDaysToDate(save?.gameDays ?? 0)}`}
        code={`政组〔${Math.floor(2020 + (save?.gameDays ?? 0) / 360)}〕${String(deptKeys.length).padStart(2, '0')}号`}
        level="内部"
        seal="政府架构"
        watermark="官制"
        onBack={() => router.back()}
      />

      {/* 组织概览 + 一键分配 */}
      <View style={{ backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.border, paddingHorizontal: 16, paddingVertical: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text style={{ fontSize: F.md, fontWeight: F.bold, color: C.navy }}>班子配备概览</Text>
          <StatusPulse color={vacantCount > 0 ? C.primary : C.success} label={vacantCount > 0 ? `${vacantCount} 个空缺` : '全员在岗'} size={5} />
        </View>
        <BenchmarkBar value={appointedCount} target={deptKeys.length} color={C.navy} label="正职配备率" />
        <View style={{ flexDirection: 'row', marginTop: 10, borderTopWidth: 1, borderTopColor: C.divider, paddingTop: 8 }}>
          {[
            { label: '在编干部', value: `${totalStaff} 人`, color: C.navy },
            { label: '在任正职', value: `${appointedCount} / ${deptKeys.length}`, color: C.success },
            { label: '平均能力', value: `${avgAbility}`, color: C.gold },
          ].map((s, i) => (
            <View key={s.label} style={{ flex: 1, paddingHorizontal: i === 0 ? 0 : 8, borderLeftWidth: i ? 1 : 0, borderLeftColor: C.divider }}>
              <Text style={{ fontSize: F.xs, color: C.textMuted }}>{s.label}</Text>
              <Text style={{ fontSize: F.base, fontWeight: F.black, color: s.color, marginTop: 2, fontVariant: ['tabular-nums'] }}>{s.value}</Text>
            </View>
          ))}
        </View>
        <HairlineRule />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable
            onPress={() => void handleAutoAssign()}
            disabled={autoAssignLoading}
            style={{
              flex: 1, backgroundColor: autoAssignLoading ? C.textHint : C.primary,
              paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: R.xs,
            }}
          >
            {autoAssignLoading ? <ActivityIndicator size="small" color="#fff" /> : null}
            <Text style={{ color: '#fff', fontSize: F.base, fontWeight: F.bold }}>
              {autoAssignLoading ? '分配中…' : '⚡ 一键分配空缺部门'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTreeMode(v => !v)}
            style={{
              backgroundColor: treeMode ? C.navy : C.cardMuted,
              borderWidth: 1, borderColor: treeMode ? C.navy : C.border,
              paddingHorizontal: 12, paddingVertical: 10, borderRadius: R.xs,
            }}
          >
            <Text style={{ color: treeMode ? '#fff' : C.textSub, fontSize: F.base, fontWeight: F.bold }}>
              {treeMode ? '部门列表' : '组织树'}
            </Text>
          </Pressable>
        </View>
      </View>

      {treeMode ? (
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 36 }} showsVerticalScrollIndicator={false}>
          <SectionHeader label={`干部人事组织树 · ${headRoster.length} 名正职`} subtitle="按在任部门与职级排列" />
          {/* 本级主官 */}
          <View style={{
            backgroundColor: C.navy, borderRadius: R.md, padding: 14,
            borderWidth: 1, borderColor: C.gold, ...SHADOW.sm, alignItems: 'center',
          }}>
            <SealBadge label="本级主官" tone="gold" />
            <Text style={{ color: '#F0F4FA', fontSize: F.lg, fontWeight: F.black, marginTop: 6 }}>{save?.playerName || '未命名干部'}</Text>
            <Text style={{ color: '#9FB5CC', fontSize: F.sm, marginTop: 2 }}>{save?.rankName} · {save?.cityName}</Text>
            <View style={{ width: '70%', marginTop: 8 }}>
              <TickScale value={appointedCount} max={deptKeys.length} color={C.gold} ticks={12} />
            </View>
            <Text style={{ color: '#9FB5CC', fontSize: F.xs, marginTop: 6 }}>
              正职配备 {appointedCount}/{deptKeys.length} · 在编科员 {staffCountsAll} 人 · 单部门编制上限 {getDeptStaffQuota(save?.rankLevel ?? 1)} 人
            </Text>
          </View>
          {/* 竖干连线 */}
          <View style={{ width: 2, height: 16, backgroundColor: C.gold, alignSelf: 'center' }} />
          <View style={{ flexDirection: 'row', alignSelf: 'center', width: '70%', height: 1, backgroundColor: alpha(C.gold, 0.65) }} />

          {/* 空缺部门提示与补员入口 */}
          {vacantCount > 0 ? (
            <View style={{
              backgroundColor: C.goldLight, borderWidth: 1, borderColor: '#E8D2B0',
              borderRadius: R.xs, padding: 10, marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8,
            }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: F.base, color: '#8B632B', fontWeight: F.bold }}>
                  {vacantCount} 个部门正职空缺
                </Text>
                <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 2 }}>
                  {vacantDepts.slice(0, 3).map(k => getDeptNameByRank(k, save?.rankLevel ?? 1)).join('、')}{vacantCount > 3 ? ' 等' : ''}
                </Text>
              </View>
              <Pressable onPress={() => setTreeMode(false)} style={{ backgroundColor: C.navy, paddingHorizontal: 10, paddingVertical: 7, borderRadius: R.xs }}>
                <Text style={{ color: '#fff', fontSize: F.xs, fontWeight: F.bold }}>查看名录</Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ backgroundColor: C.successBg, borderWidth: 1, borderColor: '#CDE8D3', padding: 8, marginTop: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: F.sm, color: C.success, fontWeight: F.bold }}>✓ 十四大职能部门正职全部配备到位</Text>
            </View>
          )}

          {headRoster.length === 0 ? (
            <View style={{ backgroundColor: C.card, borderRadius: R.md, padding: 24, marginTop: 12, alignItems: 'center', borderWidth: 1, borderColor: C.border }}>
              <Text style={{ fontSize: 24 }}>🗂️</Text>
              <Text style={{ fontSize: F.base, color: C.textMuted, marginTop: 6 }}>暂无已任命正职，请先执行「一键分配」</Text>
            </View>
          ) : (
            <View style={{ marginTop: 10 }}>
              {headRoster.map(({ key, chief }, idx) => {
                const cfg = DEPT_CONFIG[key];
                const chiefData = chief!;
                const staff = staffCounts[key] ?? 0;
                const quota = getDeptStaffQuota(save?.rankLevel ?? 1);
                return (
                  <View key={key} style={{ flexDirection: 'row' }}>
                    {/* 层级连线 */}
                    <View style={{ width: 20, alignItems: 'center' }}>
                      <View style={{ flex: 1, width: 1, backgroundColor: alpha(C.gold, 0.65) }} />
                    </View>
                    <Pressable
                      onPress={() => router.push({ pathname: '/(app)/dept-detail', params: { type: key } })}
                      style={{
                        flex: 1, backgroundColor: C.card, borderRadius: R.md, padding: 11,
                        flexDirection: 'row', gap: 9, alignItems: 'center',
                        borderWidth: 1, borderColor: C.border, borderLeftWidth: 3,
                        borderLeftColor: idx === 0 ? C.gold : DEPT_BG[key],
                        marginBottom: 8, ...SHADOW.xs,
                      }}
                    >
                      <View style={{
                        width: 34, height: 34, borderRadius: R.sm, backgroundColor: DEPT_BG[key],
                        alignItems: 'center', justifyContent: 'center',
                      }}>
                        <Text style={{ fontSize: 17 }}>{cfg.icon}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: F.base, fontWeight: F.bold, color: C.navy }}>
                            {getDeptNameByRank(key, save?.rankLevel ?? 1)}
                          </Text>
                          {idx === 0 && <SealBadge label="首列" tone="gold" size="sm" />}
                        </View>
                        <Text style={{ fontSize: F.sm, color: C.textSub, marginTop: 3 }}>
                          {chiefData.name} · {SUB_LEVEL_NAMES[chiefData.subLevel] || `Lv.${chiefData.subLevel}`} · 能力 {chiefData.ability}
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                          <Text style={{ fontSize: F.xs, color: C.textMuted }}>忠诚 {chiefData.loyalty}</Text>
                          <Text style={{ fontSize: F.xs, color: C.textMuted }}>廉洁 {chiefData.integrity}</Text>
                        </View>
                        <View style={{ marginTop: 5 }}>
                          <BenchmarkBar value={staff} target={Math.min(quota, 4)} color={C.navy} label={`在编 ${staff} 人 / 编制 ${Math.min(quota, 4)}`} />
                        </View>
                      </View>
                      <Text style={{ color: C.textHint, fontSize: F.lg }}>›</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
          <Text style={{ fontSize: F.xs, color: C.textMuted, textAlign: 'center', marginTop: 12 }}>
            组织树依据在任正职与科员编制实时生成 · 点击节点进入部门详情
          </Text>
        </ScrollView>
      ) : (
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 14, gap: 8 }}
        showsVerticalScrollIndicator={false}
      >
        <SectionHeader label={`职能部门名录 · ${deptKeys.length} 个`} subtitle="点击查看 / 长按考核" />
        {deptKeys.map((key) => {
          const cfg = DEPT_CONFIG[key];
          const chief = chiefMap[key] ?? null;
          const count = staffCounts[key] ?? 0;
          const bgColor = DEPT_BG[key];
          const rankLevel = save?.rankLevel ?? 1;
          const deptDisplayName = getDeptNameByRank(key, rankLevel);
          const staffQuota = getDeptStaffQuota(rankLevel);
          return (
            <Pressable
              key={key}
              onPress={() => router.push({ pathname: '/(app)/dept-detail', params: { type: key } })}
              onLongPress={() => {
                if (chief) setRewardModal({ subId: chief.id, deptKey: key, isReward: true });
              }}
              style={{ backgroundColor: bgColor, padding: 16, borderRadius: 2 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <Text style={{ fontSize: 28 }}>{cfg.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700', letterSpacing: 0.5 }}>{deptDisplayName}</Text>
                    <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 10, marginTop: 2 }}>{cfg.fullName}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: 11, letterSpacing: 0.5 }}>{cfg.headTitle}</Text>
                  {chief ? (
                    <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 10, marginTop: 2 }}>在任：{chief.name}</Text>
                  ) : (
                    <Text style={{ color: 'rgba(255,100,100,0.85)', fontSize: 10, marginTop: 2 }}>暂无一把手</Text>
                  )}
                </View>
              </View>

              {/* 人数 + 编制 + 职能标签行 */}
              <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.15)', flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 10 }}>👥 在编 {count} 人 · 编制 {staffQuota}</Text>
                </View>
                {cfg.functions.map((f, i) => (
                  <View key={i} style={{ backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 2 }}>
                    <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 10 }}>{f}</Text>
                  </View>
                ))}
              </View>

              <View style={{ position: 'absolute', right: 14, top: 18 }}>
                <Text style={{ color: 'rgba(255,255,255,0.4)', fontSize: 16 }}>›</Text>
              </View>
            </Pressable>
          );
        })}
        <View style={{ height: 16 }} />
      </ScrollView>

      )}

      {/* Toast */}
      {toastMsg !== '' && (
        <View style={{ position: 'absolute', bottom: 48, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.75)', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 6 }}>
          <Text style={{ color: '#fff', fontSize: 13 }}>{toastMsg}</Text>
        </View>
      )}

      {/* 表扬/问责弹窗 */}
      {rewardModal && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: '#fff', margin: 32, padding: 24, borderRadius: 4, width: 280 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#1D2D44', marginBottom: 8 }}>
              {DEPT_CONFIG[rewardModal.deptKey].name} — 考核
            </Text>
            <Text style={{ fontSize: 12, color: '#666', marginBottom: 20, lineHeight: 18 }}>
              对当前局长进行表扬或问责，将影响其忠诚度与工作效率。
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Pressable
                onPress={() => handleReward({ ...rewardModal, isReward: true })}
                style={{ flex: 1, backgroundColor: '#1a4a2e', paddingVertical: 10, alignItems: 'center', borderRadius: 2 }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>表扬</Text>
                <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 10, marginTop: 2 }}>忠诚+8 能力+2</Text>
              </Pressable>
              <Pressable
                onPress={() => handleReward({ ...rewardModal, isReward: false })}
                style={{ flex: 1, backgroundColor: '#7a1a1a', paddingVertical: 10, alignItems: 'center', borderRadius: 2 }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>问责</Text>
                <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 10, marginTop: 2 }}>忠诚-8 能力-2</Text>
              </Pressable>
            </View>
            <Pressable onPress={() => setRewardModal(null)} style={{ marginTop: 14, alignItems: 'center' }}>
              <Text style={{ color: '#999', fontSize: 12 }}>取消</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

