// 领导班子任命页面 - 按主角职级限制可任命职务范围 + 综合能力加成 + 搜索筛选

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { assignLeadershipRole, getLeadershipBand, getSubordinatesByRank, removeLeadershipRole } from '@/db/gameApi';
import type { LeadershipMember, Subordinate } from '@/types/game';
import { FACTION_COLOR, FACTION_LABEL, getSubAvatarEmoji, LEADERSHIP_ROLES, RANK_CONFIG } from '@/types/game';

/** 计算班子综合能力加成（用于政务加速说明） */
function calcBandBonus(band: LeadershipMember[], subs: Subordinate[]): { avgAbility: number; avgLoyalty: number } {
  if (band.length === 0) return { avgAbility: 0, avgLoyalty: 0 };
  let abilitySum = 0, loyaltySum = 0;
  for (const m of band) {
    const sub = subs.find(s => s.id === m.subId);
    if (sub) { abilitySum += sub.ability; loyaltySum += sub.loyalty; }
  }
  return {
    avgAbility: Math.round(abilitySum / band.length),
    avgLoyalty: Math.round(loyaltySum / band.length),
  };
}

export default function LeadershipScreen() {
  const router = useRouter();
  const { save } = useGame();
  const [band, setBand] = useState<LeadershipMember[]>([]);
  const [subs, setSubs] = useState<Subordinate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectingRole, setSelectingRole] = useState<{ key: string; label: string } | null>(null);
  const [feedback, setFeedback] = useState('');
  const [search, setSearch] = useState('');
  const [showStats, setShowStats] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!save) return;
      setLoading(true);
      Promise.all([
        getLeadershipBand(save.id),
        getSubordinatesByRank(save.id, save.rankLevel),
      ]).then(([b, s]) => {
        setBand(b);
        setSubs(s);
      }).catch(() => {/* 忽略加载错误，保持上次数据 */}).finally(() => {
        setLoading(false);
      });
    }, [save?.id])
  );

  // 选人弹窗候选过滤（必须在 return null 之前调用，遵守 Hooks 规则）
  const filteredSubs = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return subs.filter(s => {
      if (s.transferredCity) return false;
      if (kw && !s.name.includes(kw) && !(s.position ?? '').includes(kw)) return false;
      return true;
    }).sort((a, b) => b.ability - a.ability);
  }, [subs, search]);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 2500);
  };

  // ─── 一键任命所有空缺 ───
  const [autoAppointing, setAutoAppointing] = useState(false);

  const handleAutoAppoint = async () => {
    if (!save || autoAppointing) return;
    setAutoAppointing(true);
    // 获取当前空缺职位
    const vacantRoles = allRoles.filter(r => !bandMap.has(r.key));
    if (vacantRoles.length === 0) {
      showFeedback('所有职位已任命完毕，无需操作');
      setAutoAppointing(false);
      return;
    }
    // 按能力降序排列未在班子中的下属
    const available = [...subs]
      .filter(s => !s.transferredCity && !band.some(b => b.subId === s.id))
      .sort((a, b) => b.ability - a.ability);
    let appointed = 0;
    for (let i = 0; i < vacantRoles.length; i++) {
      const role = vacantRoles[i];
      const sub = available[i];
      if (!sub) break;
      const ok = await assignLeadershipRole(
        save.id, save.userId, sub.id,
        role.key, role.label,
        sub.name, sub.avatarId ?? 0, sub.gender ?? '男',
        save.gameDays,
      );
      if (ok) appointed++;
    }
    const updated = await getLeadershipBand(save.id);
    setBand(updated);
    setAutoAppointing(false);
    showFeedback(`✅ 已自动任命 ${appointed} 名干部至空缺职位`);
  };

  const handleAssign = async (sub: Subordinate) => {
    if (!save || !selectingRole) return;
    const ok = await assignLeadershipRole(
      save.id, save.userId, sub.id,
      selectingRole.key, selectingRole.label,
      sub.name, sub.avatarId ?? 0, sub.gender ?? '男',
      save.gameDays,
    );
    if (ok) {
      const updated = await getLeadershipBand(save.id);
      setBand(updated);
      showFeedback(`已任命 ${sub.name} 为 ${selectingRole.label}`);
    }
    setSelectingRole(null);
  };

  const handleRemove = async (m: LeadershipMember) => {
    if (!save) return;
    await removeLeadershipRole(save.id, m.roleKey);
    setBand(prev => prev.filter(b => b.roleKey !== m.roleKey));
    showFeedback(`已撤销 ${m.subName} 的 ${m.roleLabel} 职务`);
  };

  if (!save) return null;

  const playerRank = save.rankLevel;
  type RoleEntry = { key: string; label: string; tierLabel: string };

  // 只显示当前职级所在"一个层级带"的班子职位，不累积低层级
  // 每个职务层级定义其"可任命的班子范围"
  const TIER_BAND: Record<number, number[]> = {
    3:  [3],
    4:  [3, 4],
    5:  [5],
    6:  [5, 6],
    7:  [7],
    8:  [7, 8],
    9:  [7, 8, 9],
    10: [10],
    11: [10, 11],
    12: [12],
    13: [12, 13],
  };
  const bandLevels = TIER_BAND[playerRank] ?? [playerRank];

  const grouped: { rank: number; tierLabel: string; roles: RoleEntry[] }[] = [];
  for (const r of bandLevels) {
    const rList = LEADERSHIP_ROLES[r] ?? [];
    if (rList.length > 0) {
      const tierLabel = rList[0]?.tierLabel ?? `${r}级`;
      grouped.push({ rank: r, tierLabel, roles: rList });
    }
  }
  const allRoles = grouped.flatMap(g => g.roles);
  const bandMap = new Map(band.map(m => [m.roleKey, m]));
  const playerRankName = RANK_CONFIG[playerRank]?.name ?? '';

  // 统计
  const filledCount = band.length;
  const totalCount  = allRoles.length;
  const vacantCount = totalCount - filledCount;
  const bonus = calcBandBonus(band, subs);

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D3B5E" />

      {/* 顶栏 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable onPress={() => router.back()} style={{ marginRight: 12 }}>
            <Text style={{ color: '#ccc', fontSize: 22 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>权力中枢</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>领导班子任命</Text>
          </View>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 10, paddingVertical: 4, alignItems: 'flex-end' }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10 }}>{playerRankName}</Text>
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '600', marginTop: 1 }}>{save.cityName}</Text>
          </View>
        </View>
        {/* 统计数字行 */}
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
          <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', padding: 8, alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '700' }}>{filledCount}</Text>
            <Text style={{ color: '#a0b4cc', fontSize: 10 }}>已任命</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', padding: 8, alignItems: 'center' }}>
            <Text style={{ color: vacantCount > 0 ? '#FFD54F' : '#76ff6a', fontSize: 18, fontWeight: '700' }}>{vacantCount}</Text>
            <Text style={{ color: '#a0b4cc', fontSize: 10 }}>空缺职位</Text>
          </View>
          <Pressable
            onPress={() => setShowStats(v => !v)}
            style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', padding: 8, alignItems: 'center' }}
          >
            <Text style={{ color: '#FFD54F', fontSize: 18, fontWeight: '700' }}>+{Math.round(bonus.avgAbility * 0.1)}</Text>
            <Text style={{ color: '#a0b4cc', fontSize: 10 }}>能力加成</Text>
          </Pressable>
        </View>
      </View>

      {/* 能力加成展开面板 */}
      {showStats && (
        <View style={{ backgroundColor: '#E8F0F8', borderBottomWidth: 1, borderBottomColor: '#c8d8e8', padding: 12 }}>
          <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', marginBottom: 6 }}>🏛 班子综合能力指标</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: '#666' }}>班子平均能力</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                <View style={{ flex: 1, height: 5, backgroundColor: '#D9D9D9' }}>
                  <View style={{ height: 5, width: `${bonus.avgAbility}%`, backgroundColor: '#1D2D44' }} />
                </View>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', width: 26, textAlign: 'right' }}>{bonus.avgAbility}</Text>
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: '#666' }}>班子平均忠诚</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                <View style={{ flex: 1, height: 5, backgroundColor: '#D9D9D9' }}>
                  <View style={{ height: 5, width: `${bonus.avgLoyalty}%`, backgroundColor: '#2a7a3b' }} />
                </View>
                <Text style={{ fontSize: 11, color: '#2a7a3b', fontWeight: '700', width: 26, textAlign: 'right' }}>{bonus.avgLoyalty}</Text>
              </View>
            </View>
          </View>
          <Text style={{ fontSize: 10, color: '#4a6a8a', marginTop: 8, lineHeight: 15 }}>
            每月施政效果加成 +{Math.round(bonus.avgAbility * 0.1)} 政绩　·　上司满意度加成 +{Math.round(bonus.avgLoyalty * 0.08)} 点
          </Text>
        </View>
      )}

      {/* 反馈 */}
      {feedback ? (
        <View style={{ backgroundColor: '#e8f5e9', borderBottomWidth: 1, borderBottomColor: '#c8e6c9', padding: 10 }}>
          <Text style={{ color: '#2a7a3b', fontSize: 12, fontWeight: '600' }}>{feedback}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#1D3B5E" />
        </View>
      ) : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 14, gap: 12 }}>

          {allRoles.length === 0 ? (
            <View style={{ alignItems: 'center', padding: 40 }}>
              <Text style={{ fontSize: 32, marginBottom: 12 }}>👥</Text>
              <Text style={{ fontSize: 14, color: '#888', textAlign: 'center' }}>当前级别暂无可任命的领导班子职位</Text>
              <Text style={{ fontSize: 12, color: '#aaa', marginTop: 6 }}>晋升至乡镇长（3级）后解锁</Text>
            </View>
          ) : (
            <>
              {/* 一键任命按钮 */}
              {vacantCount > 0 && (
                <Pressable
                  onPress={() => void handleAutoAppoint()}
                  disabled={autoAppointing}
                  style={{
                    backgroundColor: autoAppointing ? '#C0C0BA' : '#1D2D44',
                    borderRadius: 10, paddingVertical: 13,
                    alignItems: 'center', flexDirection: 'row',
                    justifyContent: 'center', gap: 6,
                    shadowColor: '#1D2D44', shadowOffset: { width: 0, height: 3 },
                    shadowOpacity: 0.18, shadowRadius: 6, elevation: 3,
                  }}
                >
                  {autoAppointing
                    ? <ActivityIndicator size="small" color="#fff" />
                    : <>
                        <Text style={{ fontSize: 14 }}>⚡</Text>
                        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>
                          一键任命全部空缺（{vacantCount} 个职位）
                        </Text>
                      </>
                  }
                </Pressable>
              )}

              {/* 职级权限说明 */}
              <View style={{ backgroundColor: '#E8F0F8', borderLeftWidth: 3, borderLeftColor: '#1D2D44', padding: 12 }}>
                <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700' }}>任命权限：{playerRankName}及以下职位</Text>
                <Text style={{ fontSize: 11, color: '#4a6a8a', marginTop: 3, lineHeight: 16 }}>
                  共 {totalCount} 个职位，已任 {filledCount} 人，空缺 {vacantCount} 位。{'\n'}
                  点击右上角「能力加成」可查看班子整体战力评估。
                </Text>
              </View>

              {/* 按层级分组显示 */}
              {grouped.map(group => (
                <View key={group.rank} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9' }}>
                  <View style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1 }}>{group.tierLabel}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={{ fontSize: 10, color: '#888' }}>{group.roles.length} 个职位</Text>
                      {/* 该层级空缺数 */}
                      {group.roles.filter(r => !bandMap.has(r.key)).length > 0 && (
                        <View style={{ backgroundColor: '#FFF3CD', paddingHorizontal: 6, paddingVertical: 1, borderWidth: 1, borderColor: '#FFCC02' }}>
                          <Text style={{ fontSize: 9, color: '#7A5C00' }}>空缺 {group.roles.filter(r => !bandMap.has(r.key)).length}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <View style={{ paddingHorizontal: 14 }}>
                    {group.roles.map(role => {
                      const member = bandMap.get(role.key);
                      const memberSub = member ? subs.find(s => s.id === member.subId) : null;
                      return (
                        <View key={role.key} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderColor: '#F0F0F0', gap: 10 }}>
                          {member ? (
                            <>
                              <View style={{ width: 40, height: 40, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                                <Text style={{ fontSize: 22 }}>{getSubAvatarEmoji(member.subAvatar, member.subGender)}</Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#222' }}>{member.subName}</Text>
                                  {memberSub && (
                                    <View style={{ backgroundColor: FACTION_COLOR[memberSub.faction] + '22', borderWidth: 1, borderColor: FACTION_COLOR[memberSub.faction], paddingHorizontal: 4, paddingVertical: 1 }}>
                                      <Text style={{ fontSize: 9, color: FACTION_COLOR[memberSub.faction] }}>{FACTION_LABEL[memberSub.faction]}</Text>
                                    </View>
                                  )}
                                </View>
                                <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{role.label}</Text>
                                {memberSub && (
                                  <Text style={{ fontSize: 10, color: '#4a6a8a', marginTop: 2 }}>
                                    能力 {memberSub.ability} · 忠诚 {memberSub.loyalty} · 廉洁 {memberSub.integrity}
                                  </Text>
                                )}
                              </View>
                              <Pressable
                                onPress={() => setSelectingRole(role)}
                                style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#E8F0F8', marginRight: 6 }}
                              >
                                <Text style={{ fontSize: 11, color: '#1D2D44' }}>换人</Text>
                              </Pressable>
                              <Pressable
                                onPress={() => void handleRemove(member)}
                                style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#FFF0F0' }}
                              >
                                <Text style={{ fontSize: 11, color: '#A62121' }}>撤职</Text>
                              </Pressable>
                            </>
                          ) : (
                            <>
                              <View style={{ width: 40, height: 40, backgroundColor: '#F4F4F0', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E0E0E0' }}>
                                <Text style={{ fontSize: 20 }}>👤</Text>
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 12, color: '#A62121' }}>⚠ 职位空缺</Text>
                                <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{role.label}</Text>
                              </View>
                              <Pressable
                                onPress={() => setSelectingRole(role)}
                                style={{ paddingHorizontal: 14, paddingVertical: 7, backgroundColor: '#1D2D44' }}
                              >
                                <Text style={{ fontSize: 12, color: '#fff', fontWeight: '700' }}>任命</Text>
                              </Pressable>
                            </>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))}

              {/* 说明 */}
              <View style={{ backgroundColor: '#FFF9E6', borderWidth: 1, borderColor: '#F0C050', padding: 12 }}>
                <Text style={{ fontSize: 11, color: '#7A5C00', lineHeight: 18 }}>
                  📌 领导班子成员从现有下属中选拔任命。{'\n'}
                  班子成员能力越强，每月施政政绩加成越高。{'\n'}
                  晋升后将解锁更高层级职位。可随时调整，撤职后下属返回待命状态。
                </Text>
              </View>
            </>
          )}

          <View style={{ height: 20 }} />
        </ScrollView>
      )}

      {/* 选人弹窗 */}
      {selectingRole && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', maxHeight: '75%' }}>
            {/* 弹窗标题 + 搜索框 */}
            <View style={{ backgroundColor: '#1D2D44', padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>选择{selectingRole.label}人选</Text>
                <Pressable onPress={() => { setSelectingRole(null); setSearch(''); }}>
                  <Text style={{ color: '#a0b4cc', fontSize: 22 }}>×</Text>
                </Pressable>
              </View>
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="搜索姓名或职务…"
                placeholderTextColor="#a0b4cc"
                style={{ backgroundColor: 'rgba(255,255,255,0.15)', color: '#fff', paddingHorizontal: 12, paddingVertical: 7, fontSize: 13 }}
              />
            </View>
            <ScrollView contentContainerStyle={{ padding: 14, gap: 8 }}>
              {filteredSubs.length === 0 ? (
                <Text style={{ color: '#888', textAlign: 'center', padding: 20 }}>
                  {search ? '无符合条件的下属' : '暂无可用下属'}
                </Text>
              ) : filteredSubs.map(sub => {
                const inBand = band.some(b => b.subId === sub.id);
                const fColor = FACTION_COLOR[sub.faction] ?? '#888';
                const fLabel = FACTION_LABEL[sub.faction] ?? '无';
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => { if (!inBand) void handleAssign(sub); }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderWidth: 1, borderColor: inBand ? '#E0E0E0' : '#D9D9D9', backgroundColor: inBand ? '#FAFAFA' : '#fff', opacity: inBand ? 0.6 : 1 }}
                  >
                    <View style={{ width: 38, height: 38, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                      <Text style={{ fontSize: 20 }}>{getSubAvatarEmoji(sub.avatarId ?? 0, sub.gender ?? '男')}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: inBand ? '#AAA' : '#222' }}>{sub.name}</Text>
                        <View style={{ backgroundColor: fColor + '22', borderWidth: 1, borderColor: fColor, paddingHorizontal: 4, paddingVertical: 1 }}>
                          <Text style={{ fontSize: 9, color: fColor }}>{fLabel}</Text>
                        </View>
                        {inBand && (
                          <View style={{ backgroundColor: '#E0E0E0', paddingHorizontal: 5, paddingVertical: 1 }}>
                            <Text style={{ fontSize: 9, color: '#666' }}>已在班子</Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ fontSize: 11, color: '#888' }}>
                        能力 {sub.ability} · 忠诚 {sub.loyalty} · 廉洁 {sub.integrity}
                      </Text>
                    </View>
                    {!inBand && (
                      <View style={{ backgroundColor: '#1D2D44', paddingHorizontal: 12, paddingVertical: 5 }}>
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>选择</Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      )}
    </View>
  );
}

