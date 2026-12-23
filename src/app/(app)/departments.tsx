// 职能管理总览页 - 十二大部门入口

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { autoAssignSubordinates, getDeptStaffCounts, getSubordinates, rewardDeptHead } from '@/db/gameApi';
import type { DeptKey, Subordinate } from '@/types/game';
import { DEPT_CONFIG, getDeptNameByRank, getDeptStaffQuota } from '@/types/game';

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

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D3B5E" />

      {/* 顶栏 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => router.back()} style={{ marginRight: 12 }}>
          <Text style={{ color: '#ccc', fontSize: 22 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>政府架构</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>职能管理</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: '#a0b4cc', fontSize: 10 }}>{save?.rankName}</Text>
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '600', marginTop: 1 }}>{save?.cityName}</Text>
        </View>
      </View>

      {/* 说明 + 一键分配 */}
      <View style={{ backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0', paddingHorizontal: 16, paddingVertical: 10 }}>
        <Text style={{ fontSize: 11, color: '#666', lineHeight: 16, marginBottom: 10 }}>
          辖区下设十二大职能部门，每月自动汇报工作。点击部门进入管理，长按可对局长进行表扬或问责。
        </Text>

        {/* 空缺数量提示 + 一键分配按钮 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ backgroundColor: deptKeys.filter(k => !chiefMap[k]).length > 0 ? '#FFF3F3' : '#F0FFF0', borderWidth: 1, borderColor: deptKeys.filter(k => !chiefMap[k]).length > 0 ? '#FFCCCC' : '#B8DDB8', paddingHorizontal: 8, paddingVertical: 4 }}>
              <Text style={{ fontSize: 11, color: deptKeys.filter(k => !chiefMap[k]).length > 0 ? '#c0392b' : '#2a7a3b', fontWeight: '700' }}>
                {deptKeys.filter(k => !chiefMap[k]).length > 0
                  ? `空缺 ${deptKeys.filter(k => !chiefMap[k]).length} 个部门`
                  : '所有部门已配备'}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => void handleAutoAssign()}
            disabled={autoAssignLoading}
            style={{
              backgroundColor: autoAssignLoading ? '#aaa' : '#A62121',
              paddingHorizontal: 14, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 4,
            }}
          >
            {autoAssignLoading
              ? <ActivityIndicator size="small" color="#fff" />
              : null}
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
              {autoAssignLoading ? '分配中…' : '一键分配空缺部门'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 14, gap: 8 }}
        showsVerticalScrollIndicator={false}
      >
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
                  <Text style={{ color: '#fff', fontSize: 10 }}>👥 在编{count}/{staffQuota}人</Text>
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

