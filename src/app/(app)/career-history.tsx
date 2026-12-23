// 仕途履历页面 — 记录玩家从科员到当前职级的完整仕途路径

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { getCareerRecords } from '@/db/gameApi';
import type { CareerRecord } from '@/types/game';
import { GAME_YEAR_DAYS, RANK_CONFIG } from '@/types/game';

// ── 职级颜色映射 ──────────────────────────────────────────────
function getRankColor(rankLevel: number): string {
  if (rankLevel >= 14) return '#A62121';
  if (rankLevel >= 12) return '#A62121';
  if (rankLevel >= 10) return '#7B3F00';
  if (rankLevel >= 8)  return '#1D2D44';
  if (rankLevel >= 6)  return '#2a7a3b';
  if (rankLevel >= 4)  return '#4A4A00';
  return '#555';
}

function getRankBadgeLabel(rankLevel: number): string {
  if (rankLevel >= 14) return '国家级';
  if (rankLevel >= 12) return '部委级';
  if (rankLevel >= 10) return '省部级';
  if (rankLevel >= 8)  return '地级市';
  if (rankLevel >= 6)  return '厅局级';
  if (rankLevel >= 4)  return '县处级';
  if (rankLevel >= 2)  return '乡镇级';
  return '科员级';
}

// ── 任期时长工具 ──────────────────────────────────────────────
function formatTenure(startDay: number, endDay: number): string {
  const days = Math.max(0, endDay - startDay);
  const years = Math.floor(days / GAME_YEAR_DAYS);
  // months 最多 11，避免出现"12个月"（余量 0~359 天，最大 floor(359/30)=11）
  const months = Math.floor((days % GAME_YEAR_DAYS) / 30);
  if (years === 0 && months === 0) return `${days}天`;
  if (years === 0) return `${months}个月`;
  if (months === 0) return `${years}年`;
  return `${years}年${months}个月`;
}

// ── 政绩评级 ──────────────────────────────────────────────────
function getMeritGrade(meritTotal: number, rankLevel: number): { label: string; color: string } {
  const cfg = RANK_CONFIG[rankLevel];
  const required = cfg?.requiredMerit ?? 100;
  const ratio = meritTotal / required;
  if (ratio >= 2.0) return { label: '卓越', color: '#A62121' };
  if (ratio >= 1.5) return { label: '优秀', color: '#A62121' };
  if (ratio >= 1.0) return { label: '良好', color: '#2a7a3b' };
  if (ratio >= 0.6) return { label: '合格', color: '#666' };
  return { label: '待查', color: '#aaa' };
}

function getCityScoreColor(score: number): string {
  if (score >= 75) return '#2a7a3b';
  if (score >= 60) return '#1D2D44';
  if (score >= 40) return '#e67e22';
  return '#A62121';
}

// ── 仕途进度条 ──────────────────────────────────────────────
function CareerProgressBar({ current, total }: { current: number; total: number }) {
  const pct = Math.min(100, Math.round((current / total) * 100));
  const milestones = [4, 8, 10, 12, 14, 16];
  return (
    <View style={{ marginTop: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ fontSize: 9, color: '#888', letterSpacing: 1 }}>仕途进度</Text>
        <Text style={{ fontSize: 9, color: '#A62121', fontWeight: '700', fontVariant: ['tabular-nums'] }}>
          {current} / {total} 级
        </Text>
      </View>
      <View style={{ height: 8, backgroundColor: '#EDEBE6', borderRadius: 1, overflow: 'hidden', position: 'relative' }}>
        <View style={{
          height: 8,
          width: `${pct}%` as `${number}%`,
          backgroundColor: getRankColor(current),
          borderRadius: 1,
        }} />
        {/* 里程碑刻度 */}
        {milestones.map(m => (
          <View key={m} style={{
            position: 'absolute',
            left: `${Math.round((m / total) * 100)}%` as `${number}%`,
            top: 0, bottom: 0, width: 1,
            backgroundColor: current >= m ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.15)',
          }} />
        ))}
      </View>
      {/* 里程碑标签 */}
      <View style={{ flexDirection: 'row', marginTop: 3 }}>
        {[
          { level: 4,  label: '处级' },
          { level: 8,  label: '地级' },
          { level: 10, label: '省级' },
          { level: 12, label: '部级' },
          { level: 14, label: '总理' },
        ].map(m => (
          <View key={m.level} style={{
            position: 'absolute',
            left: `${Math.round(((m.level - 0.5) / total) * 100)}%` as `${number}%`,
          }}>
            <Text style={{
              fontSize: 8,
              color: current >= m.level ? getRankColor(m.level) : '#ccc',
              fontWeight: current >= m.level ? '700' : '400',
            }}>{m.label}</Text>
          </View>
        ))}
      </View>
      <View style={{ height: 14 }} />
    </View>
  );
}

// ── 生涯统计卡片 ──────────────────────────────────────────────
function StatChip({ label, value, color = '#222', sub }: { label: string; value: string; color?: string; sub?: string }) {
  return (
    <View style={{
      flex: 1,
      backgroundColor: '#FAFAF8',
      borderWidth: 1,
      borderColor: '#E0DDD8',
      padding: 10,
      alignItems: 'center',
      minWidth: 70,
    }}>
      <Text style={{ fontSize: 16, fontWeight: '700', color, fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={{ fontSize: 9, color: '#888', marginTop: 2, letterSpacing: 0.5 }}>{label}</Text>
      {sub ? <Text style={{ fontSize: 8, color: '#bbb', marginTop: 1 }}>{sub}</Text> : null}
    </View>
  );
}

// ── 峰值职级荣耀横幅 ──────────────────────────────────────────
function PeakRankBanner({ rankLevel, rankName }: { rankLevel: number; rankName: string }) {
  const color = getRankColor(rankLevel);
  const badge = getRankBadgeLabel(rankLevel);
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 10,
      backgroundColor: color + '12',
      borderWidth: 1, borderColor: color + '44',
      borderLeftWidth: 3, borderLeftColor: color,
      padding: 10, marginBottom: 12,
    }}>
      <Text style={{ fontSize: 22 }}>🏆</Text>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 9, color: '#aaa', letterSpacing: 1 }}>当前最高职级</Text>
        <Text style={{ fontSize: 15, fontWeight: '700', color, letterSpacing: 0.5 }}>{rankName}</Text>
      </View>
      <View style={{
        borderWidth: 1, borderColor: color,
        paddingHorizontal: 8, paddingVertical: 3,
        backgroundColor: '#fff',
      }}>
        <Text style={{ fontSize: 10, color, fontWeight: '700', letterSpacing: 1 }}>{badge}</Text>
      </View>
    </View>
  );
}

// ── 任职城市轨迹 ──────────────────────────────────────────────
function CityTrail({ cities }: { cities: string[] }) {
  if (cities.length === 0) return null;
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ fontSize: 9, color: '#888', letterSpacing: 2, marginBottom: 8 }}>任职城市轨迹</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {cities.map((city, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{
              backgroundColor: '#F0F4FA',
              borderWidth: 1, borderColor: '#BCC8DA',
              paddingHorizontal: 8, paddingVertical: 3,
            }}>
              <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '600' }}>{city}</Text>
            </View>
            {i < cities.length - 1 && (
              <Text style={{ fontSize: 10, color: '#ccc' }}>›</Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

// ── 单条履历卡片 ──────────────────────────────────────────────
const RecordCard = React.memo(function RecordCard({
  record,
  isCurrent,
  index,
  total,
}: {
  record: CareerRecord;
  isCurrent: boolean;
  index: number;
  total: number;
}) {
  const rankColor  = getRankColor(record.rankLevel);
  const badgeLabel = getRankBadgeLabel(record.rankLevel);
  const tenure     = formatTenure(record.startedDay, record.endedDay);
  const meritGrade = getMeritGrade(record.meritTotal, record.rankLevel);
  const isLast     = index === total - 1;
  const scoreColor = getCityScoreColor(record.cityScore);

  return (
    <View style={{ flexDirection: 'row' }}>
      {/* 时间轴线 */}
      <View style={{ width: 36, alignItems: 'center' }}>
        <View style={{
          width: isCurrent ? 18 : 13,
          height: isCurrent ? 18 : 13,
          borderRadius: isCurrent ? 9 : 7,
          backgroundColor: isCurrent ? '#A62121' : rankColor,
          borderWidth: isCurrent ? 3 : 1,
          borderColor: isCurrent ? '#fff' : rankColor,
          marginTop: 2,
          zIndex: 1,
          shadowColor: rankColor,
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.3,
          shadowRadius: 3,
        }} />
        {!isLast && (
          <View style={{ flex: 1, width: 2, backgroundColor: '#D9D9D9', marginTop: 2 }} />
        )}
      </View>

      {/* 内容卡片 */}
      <View style={{
        flex: 1,
        backgroundColor: isCurrent ? '#FDFBF8' : '#fff',
        borderWidth: 1,
        borderColor: isCurrent ? '#A62121' : '#E5E2DC',
        borderLeftWidth: 3,
        borderLeftColor: isCurrent ? '#A62121' : rankColor,
        padding: 12,
        marginBottom: 14,
        marginLeft: 8,
      }}>
        {/* 头部 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <View style={{ borderWidth: 1, borderColor: rankColor, paddingHorizontal: 5, paddingVertical: 1 }}>
            <Text style={{ fontSize: 9, color: rankColor, fontWeight: '700', letterSpacing: 0.5 }}>{badgeLabel}</Text>
          </View>
          <Text style={{ fontSize: 15, fontWeight: '700', color: '#1a1a1a', flex: 1 }}>
            {record.rankName}
          </Text>
          {isCurrent && (
            <View style={{ backgroundColor: '#A62121', paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ fontSize: 8, color: '#fff', fontWeight: '700', letterSpacing: 1 }}>现任</Text>
            </View>
          )}
        </View>

        {/* 任职地点 + 时长 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 6 }}>
          <Text style={{ fontSize: 13 }}>📍</Text>
          <Text style={{ fontSize: 13, color: '#1D2D44', fontWeight: '700' }}>{record.cityName}</Text>
          <View style={{ flex: 1 }} />
          <View style={{
            backgroundColor: '#F0F4FA', borderWidth: 1, borderColor: '#BCC8DA',
            paddingHorizontal: 7, paddingVertical: 2,
          }}>
            <Text style={{ fontSize: 9, color: '#1D2D44', fontVariant: ['tabular-nums'] }}>任职 {tenure}</Text>
          </View>
        </View>

        {/* 数据行 */}
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {/* 政绩评级 */}
          <View style={{
            flexDirection: 'row', alignItems: 'center', gap: 3,
            borderWidth: 1, borderColor: meritGrade.color,
            paddingHorizontal: 7, paddingVertical: 3,
            backgroundColor: meritGrade.color + '0D',
          }}>
            <Text style={{ fontSize: 10, color: meritGrade.color, fontWeight: '700' }}>{meritGrade.label}</Text>
            <Text style={{ fontSize: 10, color: '#aaa' }}>·</Text>
            <Text style={{ fontSize: 10, color: '#555', fontVariant: ['tabular-nums'] }}>
              {record.meritTotal} 政绩
            </Text>
          </View>

          {/* 城市评分 */}
          <View style={{
            flexDirection: 'row', alignItems: 'center', gap: 3,
            borderWidth: 1, borderColor: scoreColor,
            paddingHorizontal: 7, paddingVertical: 3,
            backgroundColor: scoreColor + '0D',
          }}>
            <Text style={{ fontSize: 10, color: scoreColor, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {record.cityScore}
            </Text>
            <Text style={{ fontSize: 9, color: '#888' }}>综合分</Text>
          </View>

          {/* 重大决策 */}
          {record.eventCount > 0 && (
            <View style={{
              flexDirection: 'row', alignItems: 'center', gap: 3,
              borderWidth: 1, borderColor: '#E0DDD8',
              paddingHorizontal: 7, paddingVertical: 3,
            }}>
              <Text style={{ fontSize: 9 }}>⚡</Text>
              <Text style={{ fontSize: 10, color: '#555', fontVariant: ['tabular-nums'] }}>
                {record.eventCount} 次决策
              </Text>
            </View>
          )}
        </View>

        {/* 任期区间 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 4 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: '#F0EDE6' }} />
          <Text style={{ fontSize: 9, color: '#ccc', letterSpacing: 0.3 }}>
            第 {record.startedDay} 天 — {isCurrent ? '至今' : `第 ${record.endedDay} 天`}
          </Text>
        </View>
      </View>
    </View>
  );
});

// ── 主页面 ────────────────────────────────────────────────────
export default function CareerHistoryScreen() {
  const router = useRouter();
  const { save } = useGame();
  const [records, setRecords] = useState<CareerRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      async function load() {
        if (!save?.id) return;
        setLoading(true);
        try {
          const data = await getCareerRecords(save.id);
          if (active) setRecords(data);
        } finally {
          if (active) setLoading(false);
        }
      }
      load();
      return () => { active = false; };
    }, [save?.id])
  );

  // ── 汇总统计（useMemo避免重复计算）──
  const stats = useMemo(() => {
    const pastMerit    = records.reduce((sum, r) => sum + (r.meritTotal ?? 0), 0);
    // 累计政绩 = 历史任期之和 + 当前任期政绩（晋升后meritPoints会归零，须单独累加）
    const totalMerit   = pastMerit + (save?.meritPoints ?? 0);
    const totalDays    = records.reduce((sum, r) => sum + Math.max(0, r.endedDay - r.startedDay), 0);
    const totalEvents  = records.reduce((sum, r) => sum + (r.eventCount ?? 0), 0);
    const avgCityScore = records.length > 0
      ? Math.round(records.reduce((sum, r) => sum + (r.cityScore ?? 0), 0) / records.length)
      : 0;
    const peakRankLevel = records.length > 0
      ? Math.max(...records.map(r => r.rankLevel))
      : (save?.rankLevel ?? 1);
    // 唯一城市列表（保留顺序）
    const cities: string[] = [];
    records.forEach(r => { if (!cities.includes(r.cityName)) cities.push(r.cityName); });
    return { totalMerit, totalDays, totalEvents, avgCityScore, peakRankLevel, cities };
  }, [records, save?.rankLevel, save?.meritPoints]);

  // 当前任职记录
  const currentRecord: CareerRecord | null = save ? {
    id: 'current',
    saveId: save.id,
    rankLevel: save.rankLevel,
    rankName: save.rankName,
    cityName: save.cityName,
    // 当前任职起始天：优先用 lastRankDay（晋升时记录），回退到上一段记录的 endedDay，新游戏则为第 1 天
    startedDay: (save.lastRankDay > 0 ? save.lastRankDay : records.length > 0 ? records[records.length - 1].endedDay : 1),
    endedDay: save.gameDays,
    meritTotal: save.meritPoints,
    cityScore: Math.round((save.cityGdp + save.cityLivelihood + save.cityEcology + save.cityBusiness) / 4),
    eventCount: save.eventsThisYear ?? 0,
    createdAt: '',
  } : null;

  const timeline = useMemo(
    () => currentRecord ? [...records, currentRecord] : records,
    [records, currentRecord],
  );

  const renderItem = useCallback(({ item, index }: { item: CareerRecord; index: number }) => (
    <RecordCard
      record={item}
      isCurrent={index === timeline.length - 1}
      index={index}
      total={timeline.length}
    />
  ), [timeline.length]);

  // ── ListHeader ──
  const ListHeader = useMemo(() => {
    const { totalMerit, totalDays, totalEvents, avgCityScore, peakRankLevel, cities } = stats;
    const peakName = RANK_CONFIG[peakRankLevel]?.name ?? save?.rankName ?? '';
    return (
      <View>
        {/* 个人信息卡 */}
        {save && (
          <View style={{
            backgroundColor: '#fff',
            borderWidth: 1, borderColor: '#D0CDC8',
            padding: 14, marginBottom: 12,
          }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 }}>
              <View style={{
                width: 52, height: 52,
                backgroundColor: '#1D2D44',
                alignItems: 'center', justifyContent: 'center',
                borderRadius: 4,
              }}>
                <Text style={{ fontSize: 28 }}>{save.playerGender === '女' ? '👩‍💼' : '👨‍💼'}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: '#111', letterSpacing: 0.5 }}>
                  {save.playerName}
                </Text>
                <Text style={{ fontSize: 11, color: '#555', marginTop: 1 }}>
                  {save.rankName} · {save.cityName}
                </Text>
                <Text style={{ fontSize: 10, color: '#aaa', marginTop: 1 }}>
                  在职第 {save.gameDays} 天 · 游龄 {Math.floor(save.gameDays / GAME_YEAR_DAYS)} 年
                </Text>
              </View>
              <View style={{ borderWidth: 1, borderColor: '#A62121', paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ fontSize: 12, color: '#A62121', fontWeight: '700', letterSpacing: 1 }}>
                  Lv.{save.rankLevel}
                </Text>
              </View>
            </View>
            <CareerProgressBar current={save.rankLevel} total={16} />
          </View>
        )}

        {/* 峰值职级 */}
        {save && peakName ? (
          <PeakRankBanner rankLevel={peakRankLevel} rankName={peakName} />
        ) : null}

        {/* 生涯统计 */}
        {records.length > 0 && (
          <View style={{ marginBottom: 12 }}>
            <Text style={{ fontSize: 9, color: '#888', letterSpacing: 2, marginBottom: 8, marginLeft: 2 }}>
              生涯统计
            </Text>
            <View style={{ flexDirection: 'row', gap: 6, marginBottom: 6 }}>
              <StatChip label="累计政绩" value={totalMerit >= 10000 ? `${(totalMerit / 10000).toFixed(1)}万` : String(totalMerit)} color="#C8102E" />
              <StatChip label="任职年数" value={`${Math.floor(totalDays / GAME_YEAR_DAYS)}`} color="#1D3B5E" sub="年" />
              <StatChip label="重大决策" value={String(totalEvents)} color="#2a7a3b" sub="次" />
              <StatChip label="综合均分" value={String(avgCityScore)} color={getCityScoreColor(avgCityScore)} sub="分" />
            </View>
            {/* 城市轨迹 */}
            {cities.length > 0 && <CityTrail cities={cities} />}
          </View>
        )}

        {/* 时间线标题 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 }}>
          <View style={{ width: 3, height: 14, backgroundColor: '#A62121' }} />
          <Text style={{ fontSize: 10, color: '#555', fontWeight: '700', letterSpacing: 2 }}>仕途时间线</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: '#E0DDD8' }} />
          <Text style={{ fontSize: 9, color: '#aaa' }}>{timeline.length} 段任职</Text>
        </View>

        {loading && (
          <View style={{ paddingVertical: 50, alignItems: 'center' }}>
            <ActivityIndicator size="small" color="#C8102E" />
            <Text style={{ fontSize: 12, color: '#888', marginTop: 10 }}>正在调取档案...</Text>
          </View>
        )}
        {!loading && timeline.length === 0 && (
          <View style={{ paddingVertical: 50, alignItems: 'center' }}>
            <Text style={{ fontSize: 36, marginBottom: 10 }}>📋</Text>
            <Text style={{ fontSize: 14, color: '#555', fontWeight: '600' }}>档案尚为空白</Text>
            <Text style={{ fontSize: 12, color: '#aaa', marginTop: 6, textAlign: 'center' }}>
              完成晋升后，将自动记录{'\n'}每段任职的仕途履历
            </Text>
          </View>
        )}
      </View>
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save, records, stats, timeline.length, loading]);

  // ── ListFooter：生涯评语 ──
  const ListFooter = useMemo(() => (
    !loading && timeline.length > 0 && save ? (
      <View style={{
        backgroundColor: '#FEFCF8',
        borderWidth: 1, borderColor: '#D8C89A',
        borderLeftWidth: 3, borderLeftColor: '#A62121',
        padding: 14, marginTop: 6, marginBottom: 24,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
          <Text style={{ fontSize: 12 }}>📜</Text>
          <Text style={{ fontSize: 10, color: '#7A6000', fontWeight: '700', letterSpacing: 1 }}>仕途评语</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: '#E8D89A', marginLeft: 4 }} />
        </View>
        <Text style={{ fontSize: 12, color: '#5A4500', lineHeight: 22 }}>
          {getCareerComment(save.rankLevel, stats.totalMerit, stats.avgCityScore, records.length)}
        </Text>
      </View>
    ) : null
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [loading, timeline.length, save, stats, records.length]);

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D2D44" />

      {/* 顶栏 */}
      <View style={{
        backgroundColor: '#1D2D44',
        paddingTop: 52,
        paddingBottom: 14,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 12,
      }}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Text style={{ color: '#ccc', fontSize: 24 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#a0b4cc', fontSize: 9, letterSpacing: 3 }}>CAREER · RECORD</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>仕途履历</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: '#a0b4cc', fontSize: 10 }}>{save?.rankName}</Text>
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '600' }}>{save?.cityName}</Text>
        </View>
      </View>

      <FlatList
        data={timeline}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        ListHeaderComponent={ListHeader}
        ListFooterComponent={ListFooter}
        contentContainerStyle={{ padding: 14 }}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
      />
    </View>
  );
}

// ── 生涯评语生成 ──────────────────────────────────────────────
function getCareerComment(rankLevel: number, totalMerit: number, avgScore: number, tenureCount: number): string {
  if (rankLevel >= 15) return '登顶权力巅峰，位列国家最高领导层，仕途之路可谓前无古人。党和人民将永远铭记您的历史功绩。';
  if (rankLevel >= 13) return '历经数十年风雨，从基层一路攀升至国务院核心层，展现了超凡的政治智慧与治国才能。';
  if (rankLevel >= 12) return '以部委之位，执国家行政之要务，仕途已至人臣巅峰。决策一言，影响千万民众福祉。';
  if (rankLevel >= 10) return '省部重器，一方封疆。数十年如一日的敬业精神，铸就了辉煌的从政履历。';
  if (rankLevel >= 8)  return `历经 ${tenureCount} 段任职，从基层到地级市主政，${totalMerit > 1000 ? '政绩卓著，口碑俱佳' : '稳扎稳打，勤勉尽职'}。综合均分 ${avgScore} 分，彰显治理实力。`;
  if (rankLevel >= 6)  return `厅局级领导干部，负责一方民生，综合评分 ${avgScore} 分，${avgScore >= 70 ? '群众满意度高，口碑良好' : '仍有提升空间，继续努力'}。`;
  if (rankLevel >= 4)  return `历经基层历练，逐步走上县处级领导岗位，${totalMerit > 200 ? '政绩显著，前途无量' : '起步扎实，砥砺奋进'}。`;
  return '仕途刚刚起步，一切皆有可能。坚守初心，脚踏实地，终将成就非凡事业。';
}

