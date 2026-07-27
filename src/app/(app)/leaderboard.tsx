// 排行榜页面 — 体制内案牍风
// 四种榜单：政绩总榜 / 晋升速度榜 / 周度活跃榜 / 成就榜
import { useCallback, useEffect, useRef, useState } from 'react';
import { C } from '@/lib/ds';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/client/supabase';
import { RANK_CONFIG } from '@/types/game';
import { getOrCreateDeviceId } from '@/lib/deviceId';

// ── 类型 ─────────────────────────────────────────────────────
type BoardType = 'merit' | 'speed' | 'weekly' | 'achievement';

interface UserStats {
  id: string;
  device_id: string;
  nickname: string;
  rank_level: number;
  merit_points: number;
  days_to_rank: number;
  active_days_this_week: number;
  weekly_points: number;
  achievement_count: number;
  title_badge: string | null;
  best_rank_merit: number | null;
  best_rank_speed: number | null;
}

interface WeeklyArchiveRow {
  id: string;
  week_start: string;
  rank_pos: number;
  device_id: string;
  nickname: string;
  rank_level: number;
  weekly_points: number;
  active_days: number;
}

interface LeaderboardResponse {
  success: boolean;
  type: BoardType;
  topList: UserStats[];
  myRank: number | null;
  myStats: UserStats | null;
  weeklyArchive: WeeklyArchiveRow[];
}

// ── 常量 ─────────────────────────────────────────────────────
const BOARD_TABS: { type: BoardType; label: string }[] = [
  { type: 'merit',       label: '政绩总榜' },
  { type: 'speed',       label: '晋升速度' },
  { type: 'weekly',      label: '周度活跃' },
  { type: 'achievement', label: '成就榜' },
];

const PRIMARY   = C.primary;
const ACCENT    = C.gold;
const BG        = C.bg;
const CARD      = C.card;
const TEXT_MAIN = C.text;
const TEXT_SUB  = C.textSub;
const BORDER    = C.border;
const HEADER_BG = C.navy;

// 前三名皇冠颜色
const CROWN_COLORS = ['#D4AF37', '#A8A9AD', '#CD7F32'];
const RANK_BADGES  = ['🥇', '🥈', '🥉'];

// 前三名背景
const TOP3_BG = ['#FFFBEF', '#F8F8F8', '#FFF7F0'];
const TOP3_BORDER = ['#D4AF37', '#A8A9AD', '#CD7F32'];

function getRankName(level: number): string {
  return RANK_CONFIG[level]?.name ?? `级别${level}`;
}

function formatMetric(type: BoardType, row: UserStats): string {
  switch (type) {
    case 'merit':       return `政绩 ${row.merit_points.toLocaleString()}`;
    case 'speed':       return `${row.days_to_rank} 天晋至${getRankName(row.rank_level)}`;
    case 'weekly':      return `活跃 ${row.active_days_this_week} 天 · 本周 ${row.weekly_points.toLocaleString()} 绩`;
    case 'achievement': return `成就勋章 ${row.achievement_count} 枚`;
    default:            return '';
  }
}

function getAvatarInitial(nickname: string): string {
  return nickname ? nickname[0] : '官';
}

// ── 主组件 ────────────────────────────────────────────────────
export default function LeaderboardScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab]       = useState<BoardType>('merit');
  const [topList, setTopList]           = useState<UserStats[]>([]);
  const [myRank, setMyRank]             = useState<number | null>(null);
  const [myStats, setMyStats]           = useState<UserStats | null>(null);
  const [weeklyArchive, setWeeklyArchive] = useState<WeeklyArchiveRow[]>([]);
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState<string | null>(null);
  const [selectedUser, setSelectedUser] = useState<UserStats | null>(null);
  const [showArchive, setShowArchive]   = useState(false);
  const [closePressed, setClosePressed] = useState(false);
  const [retryPressed, setRetryPressed] = useState(false);
  const deviceIdRef = useRef<string>('');

  // 获取设备 ID
  useEffect(() => {
    getOrCreateDeviceId().then((id) => { deviceIdRef.current = id; });
  }, []);

  const fetchBoard = useCallback(async (type: BoardType) => {
    setLoading(true);
    setError(null);
    try {
      const did = deviceIdRef.current || await getOrCreateDeviceId();
      const { data, error: fnErr } = await supabase.functions.invoke<LeaderboardResponse>(
        `get-leaderboard?type=${type}&device_id=${encodeURIComponent(did)}`,
        { method: 'GET' },
      );
      if (fnErr) {
        const msg = await fnErr?.context?.text?.();
        throw new Error(msg || fnErr.message);
      }
      if (data?.success) {
        setTopList(data.topList);
        setMyRank(data.myRank);
        setMyStats(data.myStats);
        setWeeklyArchive(data.weeklyArchive);
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  // 切换 tab 时加载
  useFocusEffect(useCallback(() => {
    fetchBoard(activeTab);
  }, [activeTab, fetchBoard]));

  const handleTabChange = (type: BoardType) => {
    setActiveTab(type);
    setShowArchive(false);
  };

  // ── 渲染单行 ─────────────────────────────────────────────
  const renderItem = ({ item, index }: { item: UserStats; index: number }) => (
    <RankRow
      item={item}
      index={index}
      activeTab={activeTab}
      myDeviceId={deviceIdRef.current}
      onPress={() => setSelectedUser(item)}
    />
  );

  // ── 周度归档视图 ─────────────────────────────────────────
  const renderArchive = () => {
    // 按周分组
    const byWeek: Record<string, WeeklyArchiveRow[]> = {};
    for (const row of weeklyArchive) {
      if (!byWeek[row.week_start]) byWeek[row.week_start] = [];
      byWeek[row.week_start].push(row);
    }
    const weeks = Object.keys(byWeek).sort((a, b) => b.localeCompare(a));

    if (weeks.length === 0) {
      return (
        <View style={{ padding: 32, alignItems: 'center' }}>
          <Text style={{ fontSize: 13, color: TEXT_SUB }}>暂无历史归档数据</Text>
        </View>
      );
    }

    return (
      <ScrollView contentContainerStyle={{ padding: 14, gap: 12 }}>
        {weeks.map((week) => (
          <View key={week} style={{ backgroundColor: CARD, borderWidth: 1, borderColor: BORDER, borderTopWidth: 2, borderTopColor: ACCENT }}>
            <View style={{ backgroundColor: HEADER_BG, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 1 }}>
                {week} 周度归档
              </Text>
            </View>
            {byWeek[week].map((row) => (
              <View key={row.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F0EDE8' }}>
                <Text style={{ width: 24, fontSize: 13, fontWeight: '700', color: row.rank_pos <= 3 ? ACCENT : TEXT_SUB, textAlign: 'center' }}>
                  {row.rank_pos <= 3 ? RANK_BADGES[row.rank_pos - 1] : row.rank_pos}
                </Text>
                <Text style={{ flex: 1, fontSize: 13, color: TEXT_MAIN }}>{row.nickname}</Text>
                <Text style={{ fontSize: 11, color: TEXT_SUB }}>{getRankName(row.rank_level)}</Text>
                <Text style={{ fontSize: 12, color: ACCENT, fontWeight: '600' }}>{row.weekly_points.toLocaleString()}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    );
  };

  // ── 用户档案弹窗 ─────────────────────────────────────────
  const renderProfileModal = () => {
    if (!selectedUser) return null;
    const u = selectedUser;
    const isMe = u.device_id === deviceIdRef.current;
    return (
      <Modal transparent animationType="fade" visible={!!selectedUser} onRequestClose={() => setSelectedUser(null)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}
          onPress={() => setSelectedUser(null)}
        >
          <Pressable
            style={{ width: '85%', backgroundColor: CARD, borderWidth: 2, borderColor: isMe ? PRIMARY : ACCENT }}
            onPress={() => { /* 阻止穿透关闭 */ }}
          >
            {/* 弹窗头部 */}
            <View style={{ backgroundColor: HEADER_BG, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: ACCENT, fontSize: 11, fontWeight: '700', letterSpacing: 2 }}>干部档案</Text>
              <Pressable onPress={() => setSelectedUser(null)}>
                <Text style={{ color: '#fff', fontSize: 18, lineHeight: 20 }}>×</Text>
              </Pressable>
            </View>

            <View style={{ padding: 16, gap: 10 }}>
              {/* 头像行 */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 52, height: 52, backgroundColor: ACCENT, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: ACCENT }}>
                  <Text style={{ fontSize: 22, fontWeight: '800', color: '#fff' }}>{getAvatarInitial(u.nickname)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 17, fontWeight: '800', color: TEXT_MAIN }}>{u.nickname}</Text>
                    {isMe && (
                      <View style={{ backgroundColor: PRIMARY, paddingHorizontal: 6, paddingVertical: 1 }}>
                        <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>本人</Text>
                      </View>
                    )}
                  </View>
                  <Text style={{ fontSize: 12, color: TEXT_SUB, marginTop: 2 }}>{getRankName(u.rank_level)}</Text>
                  {u.title_badge && (
                    <View style={{ marginTop: 4, alignSelf: 'flex-start', backgroundColor: ACCENT, paddingHorizontal: 7, paddingVertical: 2 }}>
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>🏅 {u.title_badge}</Text>
                    </View>
                  )}
                </View>
              </View>

              {/* 分割线 */}
              <View style={{ height: 1, backgroundColor: BORDER }} />

              {/* 核心指标 */}
              <View style={{ gap: 6 }}>
                <StatRow label="累计政绩" value={u.merit_points.toLocaleString()} />
                <StatRow label="晋升天数" value={u.days_to_rank > 0 ? `${u.days_to_rank} 天` : '—'} />
                <StatRow label="本周积分" value={u.weekly_points.toLocaleString()} />
                <StatRow label="成就勋章" value={`${u.achievement_count} 枚`} />
              </View>

              {/* 历史最高排名徽章 */}
              {(u.best_rank_merit || u.best_rank_speed) && (
                <>
                  <View style={{ height: 1, backgroundColor: BORDER }} />
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 10, color: TEXT_SUB, letterSpacing: 1 }}>历史最高排名</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {u.best_rank_merit && (
                        <View style={{ backgroundColor: '#FFFBEF', borderWidth: 1, borderColor: ACCENT, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ fontSize: 11, color: ACCENT, fontWeight: '700' }}>政绩榜 第{u.best_rank_merit}名</Text>
                        </View>
                      )}
                      {u.best_rank_speed && (
                        <View style={{ backgroundColor: '#F0F4FF', borderWidth: 1, borderColor: '#4A6FA5', paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ fontSize: 11, color: '#4A6FA5', fontWeight: '700' }}>速度榜 第{u.best_rank_speed}名</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </>
              )}

              {/* 关闭按钮 */}
              <Pressable
                onPress={() => setSelectedUser(null)}
                onPressIn={() => setClosePressed(true)}
                onPressOut={() => setClosePressed(false)}
                style={{
                  marginTop: 4,
                  backgroundColor: closePressed ? '#8A1B1B' : PRIMARY,
                  paddingVertical: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 1 }}>关闭档案</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  // ── 本人排名条 ───────────────────────────────────────────
  const renderMyRankBar = () => {
    if (!myStats || myRank === null) return null;
    const inTop = topList.some(u => u.device_id === deviceIdRef.current);
    if (inTop) return null; // 已在榜单内，不重复显示

    return (
      <Pressable
        onPress={() => myStats && setSelectedUser(myStats)}
        style={{ backgroundColor: '#FFF5F5', borderWidth: 2, borderColor: PRIMARY, marginHorizontal: 14, marginBottom: 8, paddingHorizontal: 12, paddingVertical: 8 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ backgroundColor: PRIMARY, paddingHorizontal: 7, paddingVertical: 2 }}>
            <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>我的排名</Text>
          </View>
          <Text style={{ fontSize: 16, fontWeight: '800', color: PRIMARY }}>第 {myRank} 名</Text>
          <Text style={{ flex: 1, fontSize: 11, color: TEXT_SUB }} numberOfLines={1}>
            {myStats.nickname} · {getRankName(myStats.rank_level)}
          </Text>
          <Text style={{ fontSize: 12, color: ACCENT, fontWeight: '600' }}>
            {formatMetric(activeTab, myStats)}
          </Text>
        </View>
      </Pressable>
    );
  };

  // ── 空状态 ───────────────────────────────────────────────
  const renderEmpty = () => (
    <View style={{ padding: 40, alignItems: 'center', gap: 8 }}>
      <Text style={{ fontSize: 28, color: TEXT_SUB }}>📋</Text>
      <Text style={{ fontSize: 14, color: TEXT_SUB }}>暂无数据</Text>
      <Text style={{ fontSize: 11, color: '#999' }}>推进时间后自动上榜</Text>
    </View>
  );

  // ── 顶部荣誉展示（前三名） ───────────────────────────────
  const renderTopPodium = () => {
    if (topList.length < 3) return null;
    const [first, second, third] = topList;
    return (
      <View style={{ backgroundColor: HEADER_BG, paddingTop: 16, paddingBottom: 12, paddingHorizontal: 14 }}>
        <Text style={{ color: ACCENT, fontSize: 10, letterSpacing: 3, textAlign: 'center', marginBottom: 12, fontWeight: '600' }}>
          ── 荣 誉 殿 堂 ──
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12 }}>
          {/* 第2名 */}
          <PodiumCard user={second} pos={2} />
          {/* 第1名 — 居中且最高 */}
          <PodiumCard user={first} pos={1} />
          {/* 第3名 */}
          <PodiumCard user={third} pos={3} />
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      {/* 页头 */}
      <View style={{ backgroundColor: HEADER_BG, paddingTop: 52, paddingBottom: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={{ color: ACCENT, fontSize: 20 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: ACCENT, fontSize: 10, letterSpacing: 3, fontWeight: '600' }}>政务系统</Text>
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800', marginTop: 1 }}>干部排行榜</Text>
        </View>
        {activeTab === 'weekly' && (
          <Pressable
            onPress={() => setShowArchive(!showArchive)}
            style={{ backgroundColor: showArchive ? ACCENT : 'transparent', borderWidth: 1, borderColor: ACCENT, paddingHorizontal: 10, paddingVertical: 4 }}
          >
            <Text style={{ color: showArchive ? '#fff' : ACCENT, fontSize: 11, fontWeight: '600' }}>
              {showArchive ? '当前榜单' : '历史归档'}
            </Text>
          </Pressable>
        )}
      </View>

      {/* 榜单类型切换 Tab */}
      <View style={{ flexDirection: 'row', backgroundColor: CARD, borderBottomWidth: 2, borderBottomColor: BORDER }}>
        {BOARD_TABS.map(({ type, label }) => {
          const active = activeTab === type;
          return (
            <Pressable
              key={type}
              onPress={() => handleTabChange(type)}
              style={{ flex: 1, paddingVertical: 10, alignItems: 'center', borderBottomWidth: active ? 2 : 0, borderBottomColor: PRIMARY }}
            >
              <Text style={{ fontSize: 12, fontWeight: active ? '700' : '400', color: active ? PRIMARY : TEXT_SUB }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* 内容区 */}
      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <ActivityIndicator size="large" color={PRIMARY} />
          <Text style={{ color: TEXT_SUB, fontSize: 13 }}>正在查询榜单...</Text>
        </View>
      ) : error ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 }}>
          <Text style={{ fontSize: 14, color: PRIMARY, textAlign: 'center' }}>数据加载失败</Text>
          <Text style={{ fontSize: 11, color: TEXT_SUB, textAlign: 'center' }}>{error}</Text>
          <Pressable
            onPress={() => fetchBoard(activeTab)}
            onPressIn={() => setRetryPressed(true)}
            onPressOut={() => setRetryPressed(false)}
            style={{ backgroundColor: retryPressed ? '#8A1B1B' : PRIMARY, paddingHorizontal: 20, paddingVertical: 8 }}
          >
            <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>重新加载</Text>
          </Pressable>
        </View>
      ) : showArchive && activeTab === 'weekly' ? (
        renderArchive()
      ) : (
        <FlatList
          data={topList}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListEmptyComponent={renderEmpty}
          ListHeaderComponent={
            <>
              {renderTopPodium()}
              {renderMyRankBar()}
              {topList.length > 0 && (
                <View style={{ backgroundColor: HEADER_BG, paddingHorizontal: 14, paddingVertical: 6, flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ color: ACCENT, fontSize: 9, fontWeight: '700', letterSpacing: 2, flex: 1 }}>
                    排名榜单（前 {topList.length} 名）
                  </Text>
                  <Text style={{ color: '#7A8FA6', fontSize: 9 }}>点击查看档案详情</Text>
                </View>
              )}
            </>
          }
          contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 8, paddingBottom: 32 }}
          contentInsetAdjustmentBehavior="automatic"
        />
      )}

      {/* 用户档案弹窗 */}
      {renderProfileModal()}
    </View>
  );
}

// ── 子组件：榜单行（需要自己的 useState 避免 Pressable function-style 警告）──
function RankRow({ item, index, activeTab, myDeviceId, onPress }: {
  item: UserStats;
  index: number;
  activeTab: BoardType;
  myDeviceId: string;
  onPress: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  const rankNum  = index + 1;
  const isTop3   = rankNum <= 3;
  const isMe     = item.device_id === myDeviceId;
  const bgColor  = pressed ? '#EDE8E0' : (isTop3 ? TOP3_BG[rankNum - 1] : CARD);
  const bdColor  = isMe ? PRIMARY : (isTop3 ? TOP3_BORDER[rankNum - 1] : BORDER);
  const bdWidth  = isMe ? 2 : 1;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        backgroundColor: bgColor,
        borderWidth: bdWidth,
        borderColor: bdColor,
        borderLeftWidth: isTop3 ? 3 : bdWidth,
        borderLeftColor: isTop3 ? TOP3_BORDER[rankNum - 1] : bdColor,
        marginBottom: 6,
        paddingHorizontal: 12,
        paddingVertical: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {/* 排名 */}
        <View style={{ width: 32, alignItems: 'center' }}>
          {isTop3 ? (
            <Text style={{ fontSize: 20 }}>{RANK_BADGES[rankNum - 1]}</Text>
          ) : (
            <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT_SUB, width: 32, textAlign: 'center' }}>
              {rankNum}
            </Text>
          )}
        </View>

        {/* 头像 */}
        <View style={{
          width: 36, height: 36,
          backgroundColor: isTop3 ? CROWN_COLORS[rankNum - 1] : '#E8E5E0',
          alignItems: 'center', justifyContent: 'center',
          borderWidth: 1, borderColor: isTop3 ? CROWN_COLORS[rankNum - 1] : BORDER,
        }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: isTop3 ? '#fff' : TEXT_MAIN }}>
            {getAvatarInitial(item.nickname)}
          </Text>
        </View>

        {/* 姓名 + 职衔 + 指标 */}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: TEXT_MAIN }}>{item.nickname}</Text>
            {isMe && (
              <View style={{ backgroundColor: PRIMARY, paddingHorizontal: 5, paddingVertical: 1 }}>
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>我</Text>
              </View>
            )}
            {item.title_badge && (
              <View style={{ backgroundColor: ACCENT, paddingHorizontal: 5, paddingVertical: 1 }}>
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{item.title_badge}</Text>
              </View>
            )}
          </View>
          <Text style={{ fontSize: 11, color: TEXT_SUB, marginTop: 1 }}>{getRankName(item.rank_level)}</Text>
          <Text style={{ fontSize: 11, color: isTop3 ? PRIMARY : TEXT_SUB, marginTop: 2, fontWeight: isTop3 ? '600' : '400' }}>
            {formatMetric(activeTab, item)}
          </Text>
        </View>

        {/* 右侧箭头 */}
        <Text style={{ color: BORDER, fontSize: 16 }}>›</Text>
      </View>
    </Pressable>
  );
}

// ── 子组件：颁奖台卡片 ───────────────────────────────────────
function PodiumCard({ user, pos }: { user: UserStats; pos: 1 | 2 | 3 }) {
  const heights  = { 1: 72, 2: 52, 3: 44 };
  const iconSize = pos === 1 ? 42 : 34;
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <Text style={{ fontSize: 18 }}>{RANK_BADGES[pos - 1]}</Text>
      <View style={{
        width: iconSize, height: iconSize,
        backgroundColor: CROWN_COLORS[pos - 1],
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 2, borderColor: CROWN_COLORS[pos - 1],
      }}>
        <Text style={{ fontSize: pos === 1 ? 18 : 15, fontWeight: '800', color: '#fff' }}>
          {user.nickname[0]}
        </Text>
      </View>
      <Text style={{ color: '#fff', fontSize: pos === 1 ? 12 : 10, fontWeight: '700', maxWidth: 70, textAlign: 'center' }} numberOfLines={1}>
        {user.nickname}
      </Text>
      <Text style={{ color: '#A0B4CC', fontSize: 9, maxWidth: 70, textAlign: 'center' }} numberOfLines={1}>
        {RANK_CONFIG[user.rank_level]?.name ?? `级别${user.rank_level}`}
      </Text>
      <View style={{ width: '100%', height: heights[pos], backgroundColor: CROWN_COLORS[pos - 1], opacity: 0.3, marginTop: 2 }} />
    </View>
  );
}

// ── 子组件：档案属性行 ───────────────────────────────────────
function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 3 }}>
      <Text style={{ fontSize: 12, color: '#595959', letterSpacing: 0.5 }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: '700', color: '#262626' }}>{value}</Text>
    </View>
  );
}
