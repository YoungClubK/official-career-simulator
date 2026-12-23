// 政绩丰碑页面 — 展示玩家任期内所有重大成就，分类呈现已解锁/未解锁

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { checkAndGrantAchievements, clearAchievementCache, getAchievements, getCareerRecords, getChildrenAvgScore, getSubordinatePromotionCount } from '@/db/gameApi';
import type { AchievementCategory, AchievementRarity, PlayerAchievement } from '@/types/game';
import { ACHIEVEMENT_DEFS, GAME_YEAR_DAYS } from '@/types/game';

// ── 稀有度配置 ──────────────────────────────────────────────
const RARITY_CONFIG: Record<AchievementRarity, { label: string; color: string; bgColor: string; star: string }> = {
  common:    { label: '普通', color: '#666',    bgColor: '#F4F4F2', star: '⭐' },
  rare:      { label: '稀有', color: '#1D2D44', bgColor: '#EEF3FA', star: '💫' },
  epic:      { label: '史诗', color: '#6B2D7F', bgColor: '#F5EEFF', star: '🌟' },
  legendary: { label: '传说', color: '#A62121', bgColor: '#FFF0EC', star: '👑' },
};

// ── 分类配置 ──────────────────────────────────────────────────
interface CategoryConfig {
  key: AchievementCategory | 'all';
  label: string;
  icon: string;
  color: string;
  bgColor: string;
}

const CATEGORY_CONFIGS: CategoryConfig[] = [
  { key: 'all',       label: '全部',    icon: '🗂️', color: '#333',    bgColor: '#F2F0EC' },
  { key: 'career',    label: '仕途',    icon: '🎖️', color: '#A62121', bgColor: '#FFF0F0' },
  { key: 'city',      label: '城市',    icon: '🏙️', color: '#1D2D44', bgColor: '#F0F4FA' },
  { key: 'personnel', label: '人事',    icon: '📊', color: '#2a7a3b', bgColor: '#F0FAF2' },
  { key: 'integrity', label: '廉洁',    icon: '⚖️', color: '#7B3F00', bgColor: '#FFF8F0' },
  { key: 'family',    label: '家庭',    icon: '🏠', color: '#6B2D7F', bgColor: '#F8F0FF' },
  { key: 'special',   label: '特殊',    icon: '🌟', color: '#8B6914', bgColor: '#FFFBE8' },
];

function getCategoryConfig(key: AchievementCategory): CategoryConfig {
  return CATEGORY_CONFIGS.find(c => c.key === key) ?? CATEGORY_CONFIGS[1];
}

function formatUnlockDay(gameDay: number): string {
  const years = Math.floor(gameDay / GAME_YEAR_DAYS);
  const days  = gameDay % GAME_YEAR_DAYS;
  if (years > 0) return `第 ${years} 年第 ${days} 天解锁`;
  return `第 ${gameDay} 天解锁`;
}

// ── 稀有度徽章 ──────────────────────────────────────────────
function RarityBadge({ rarity }: { rarity: AchievementRarity }) {
  const cfg = RARITY_CONFIG[rarity];
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 2,
      backgroundColor: cfg.bgColor,
      borderWidth: 1, borderColor: cfg.color + '66',
      paddingHorizontal: 5, paddingVertical: 1,
    }}>
      <Text style={{ fontSize: 8 }}>{cfg.star}</Text>
      <Text style={{ fontSize: 8, color: cfg.color, fontWeight: '700', letterSpacing: 0.5 }}>
        {cfg.label}
      </Text>
    </View>
  );
}

// ── 单个成就卡片 ──────────────────────────────────────────────
const AchievementCard = React.memo(function AchievementCard({
  defKey,
  title,
  description,
  hint,
  icon,
  category,
  rarity,
  unlocked,
  gameDay,
}: {
  defKey: string;
  title: string;
  description: string;
  hint?: string;
  icon: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  unlocked: boolean;
  gameDay?: number;
}) {
  const cfg      = getCategoryConfig(category);
  const rarCfg   = RARITY_CONFIG[rarity];

  return (
    <View style={{
      backgroundColor: unlocked ? '#fff' : '#F8F7F5',
      borderWidth: 1,
      borderColor: unlocked ? rarCfg.color + '88' : '#EDEBE6',
      borderLeftWidth: unlocked ? 3 : 1,
      borderLeftColor: unlocked ? rarCfg.color : '#D9D9D9',
      padding: 12,
      marginBottom: 8,
      opacity: unlocked ? 1 : 0.7,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        {/* 图标区 */}
        <View style={{
          width: 44,
          height: 44,
          backgroundColor: unlocked ? rarCfg.bgColor : '#EEECEA',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: unlocked ? rarCfg.color + '66' : '#E0DDD8',
          flexShrink: 0,
        }}>
          <Text style={{ fontSize: 22, opacity: unlocked ? 1 : 0.35 }}>
            {unlocked ? icon : '🔒'}
          </Text>
        </View>

        {/* 内容区 */}
        <View style={{ flex: 1, gap: 4 }}>
          {/* 标题行 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <Text style={{
              fontSize: 13,
              fontWeight: '700',
              color: unlocked ? '#111' : '#aaa',
              letterSpacing: 0.5,
            }}>
              {unlocked ? title : '???'}
            </Text>
            <RarityBadge rarity={rarity} />
            {/* 分类小标签 */}
            <View style={{
              borderWidth: 1, borderColor: cfg.color + '55',
              paddingHorizontal: 4, paddingVertical: 1,
              backgroundColor: cfg.bgColor,
            }}>
              <Text style={{ fontSize: 8, color: cfg.color }}>{cfg.label}</Text>
            </View>
            {unlocked && (
              <View style={{ backgroundColor: cfg.color, paddingHorizontal: 5, paddingVertical: 1 }}>
                <Text style={{ fontSize: 8, color: '#fff', fontWeight: '700' }}>已获得</Text>
              </View>
            )}
          </View>

          {/* 描述 */}
          <Text style={{
            fontSize: 11,
            color: unlocked ? '#444' : '#bbb',
            lineHeight: 17,
          }}>
            {unlocked ? description : (hint ?? '完成特定条件后解锁此成就')}
          </Text>

          {/* 解锁时间 */}
          {unlocked && gameDay && gameDay > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
              <Text style={{ fontSize: 8, color: '#bbb' }}>🕐</Text>
              <Text style={{ fontSize: 9, color: '#bbb' }}>{formatUnlockDay(gameDay)}</Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
});

// ── 分类标题行 ──────────────────────────────────────────────
function CategoryHeader({
  config,
  total,
  unlocked,
}: {
  config: CategoryConfig;
  total: number;
  unlocked: number;
}) {
  const allDone = unlocked === total && total > 0;
  const pct = total > 0 ? Math.round((unlocked / total) * 100) : 0;
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center', gap: 8,
      marginBottom: 8, marginTop: 14,
    }}>
      <View style={{
        width: 30, height: 30,
        backgroundColor: config.bgColor,
        borderWidth: 1, borderColor: config.color,
        alignItems: 'center', justifyContent: 'center',
      }}>
        <Text style={{ fontSize: 15 }}>{config.icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: config.color, letterSpacing: 1 }}>
          {config.label}
        </Text>
        {/* 分类进度条 */}
        <View style={{ height: 3, backgroundColor: '#EEE', borderRadius: 2, marginTop: 4, width: 80 }}>
          <View style={{
            height: 3,
            width: `${pct}%` as `${number}%`,
            backgroundColor: config.color,
            borderRadius: 2,
          }} />
        </View>
      </View>
      <View style={{
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: allDone ? config.bgColor : '#F2F0EC',
        borderWidth: 1, borderColor: allDone ? config.color : '#D9D9D9',
        paddingHorizontal: 8, paddingVertical: 3,
      }}>
        <Text style={{
          fontSize: 10,
          color: allDone ? config.color : '#888',
          fontWeight: allDone ? '700' : '400',
          fontVariant: ['tabular-nums'],
        }}>
          {unlocked}/{total}
        </Text>
        {allDone && <Text style={{ fontSize: 9, color: config.color }}>全集✓</Text>}
      </View>
    </View>
  );
}

// ── 顶部分类过滤Tab ──────────────────────────────────────────
function CategoryFilterBar({
  selected,
  onSelect,
  unlockedMap,
}: {
  selected: AchievementCategory | 'all';
  onSelect: (key: AchievementCategory | 'all') => void;
  unlockedMap: Map<string, PlayerAchievement>;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 14, gap: 8, paddingVertical: 4 }}
    >
      {CATEGORY_CONFIGS.map(cfg => {
        const isActive = selected === cfg.key;
        const count = cfg.key === 'all'
          ? unlockedMap.size
          : ACHIEVEMENT_DEFS.filter(d => d.category === cfg.key && unlockedMap.has(d.key)).length;
        const total = cfg.key === 'all'
          ? ACHIEVEMENT_DEFS.length
          : ACHIEVEMENT_DEFS.filter(d => d.category === cfg.key).length;
        return (
          <Pressable
            key={cfg.key}
            onPress={() => onSelect(cfg.key as AchievementCategory | 'all')}
            style={{
              flexDirection: 'row', alignItems: 'center', gap: 5,
              paddingHorizontal: 10, paddingVertical: 6,
              backgroundColor: isActive ? cfg.color : '#F5F4F0',
              borderWidth: 1,
              borderColor: isActive ? cfg.color : '#D9D9D9',
            }}
          >
            <Text style={{ fontSize: 12 }}>{cfg.icon}</Text>
            <Text style={{
              fontSize: 10, fontWeight: isActive ? '700' : '400',
              color: isActive ? '#fff' : '#555',
              letterSpacing: 0.5,
            }}>
              {cfg.label}
            </Text>
            <View style={{
              backgroundColor: isActive ? 'rgba(255,255,255,0.3)' : '#EEE',
              paddingHorizontal: 4, paddingVertical: 1, borderRadius: 8,
            }}>
              <Text style={{
                fontSize: 9, color: isActive ? '#fff' : '#888',
                fontVariant: ['tabular-nums'],
              }}>
                {count}/{total}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ── 主页面 ────────────────────────────────────────────────────
export default function MonumentScreen() {
  const router = useRouter();
  const { save } = useGame();
  const [achievements, setAchievements]         = useState<PlayerAchievement[]>([]);
  const [loading, setLoading]                   = useState(true);
  const [granting, setGranting]                 = useState(false);
  const [activeCategory, setActiveCategory]     = useState<AchievementCategory | 'all'>('all');
  const [showUnlockedOnly, setShowUnlockedOnly] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      async function load() {
        if (!save?.id) return;
        setLoading(true);
        try {
          setGranting(true);
          const { supabase } = await import('@/client/supabase');
          const { data: userData } = await supabase.auth.getUser();
          const userId = userData?.user?.id ?? '';

          // ── 强制清除缓存，确保本次重新查库检测 ──
          clearAchievementCache(save.id);

          // ── 并行查询所有 extra 数据 ──
          const [careerRecords, childResult, subPromoCount] = await Promise.all([
            getCareerRecords(save.id),
            getChildrenAvgScore(save.id),
            getSubordinatePromotionCount(save.id),
          ]);

          const extra = {
            careerRecords,
            // 历史任期事件数 + 当前任期事件数
            eventCount: careerRecords.reduce((sum, r) => sum + (r.eventCount ?? 0), 0) + (save.eventsThisYear ?? 0),
            // 提拔下属次数（subordinate_resumes 中 note='晋升' 的记录数）
            promotionCount: subPromoCount,
            childCount: childResult.childCount,
            // 历史任期政绩总和 + 当前任期政绩（晋升后meritPoints归零，必须累加历史值）
            totalMerit: careerRecords.reduce((sum, r) => sum + (r.meritTotal ?? 0), 0) + (save.meritPoints ?? 0),
          };

          await checkAndGrantAchievements(save.id, userId, save, extra);
          setGranting(false);
          const data = await getAchievements(save.id);
          if (active) setAchievements(data);
        } finally {
          if (active) setLoading(false);
        }
      }
      load();
      return () => { active = false; };
    // save.eventsThisYear 变化时也要重新检测
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [save?.id, save?.gameDays])
  );

  const unlockedMap = useMemo(() => {
    const m = new Map<string, PlayerAchievement>();
    achievements.forEach(a => m.set(a.achievementKey, a));
    return m;
  }, [achievements]);

  const totalDefs     = ACHIEVEMENT_DEFS.length;
  const totalUnlocked = achievements.length;
  const completionPct = totalDefs > 0 ? Math.round((totalUnlocked / totalDefs) * 100) : 0;

  // 稀有度统计
  const rarityStats = useMemo(() => {
    const result: Record<AchievementRarity, { total: number; unlocked: number }> = {
      common:    { total: 0, unlocked: 0 },
      rare:      { total: 0, unlocked: 0 },
      epic:      { total: 0, unlocked: 0 },
      legendary: { total: 0, unlocked: 0 },
    };
    ACHIEVEMENT_DEFS.forEach(d => {
      result[d.rarity].total++;
      if (unlockedMap.has(d.key)) result[d.rarity].unlocked++;
    });
    return result;
  }, [unlockedMap]);

  // ── 扁平化数据 ──
  type FlatHeader = { type: 'header'; cfg: CategoryConfig; total: number; unlocked: number };
  type FlatItem   = {
    type: 'item';
    defKey: string; title: string; description: string; hint?: string;
    icon: string; category: AchievementCategory; rarity: AchievementRarity;
    unlocked: boolean; gameDay?: number;
  };
  type FlatRow = FlatHeader | FlatItem;

  const flatData = useMemo<FlatRow[]>(() => {
    const rows: FlatRow[] = [];
    const categories = activeCategory === 'all'
      ? CATEGORY_CONFIGS.filter(c => c.key !== 'all') as (CategoryConfig & { key: AchievementCategory })[]
      : [CATEGORY_CONFIGS.find(c => c.key === activeCategory)!] as (CategoryConfig & { key: AchievementCategory })[];

    for (const cfg of categories) {
      let defs = ACHIEVEMENT_DEFS.filter(d => d.category === cfg.key);
      if (showUnlockedOnly) defs = defs.filter(d => unlockedMap.has(d.key));
      if (defs.length === 0) continue;

      const unlCnt = defs.filter(d => unlockedMap.has(d.key)).length;
      const totalCnt = ACHIEVEMENT_DEFS.filter(d => d.category === cfg.key).length;
      rows.push({ type: 'header', cfg, total: showUnlockedOnly ? defs.length : totalCnt, unlocked: unlCnt });

      // 已解锁的排前面，未解锁按稀有度排序
      const unlocked   = defs.filter(d => unlockedMap.has(d.key));
      const locked     = defs.filter(d => !unlockedMap.has(d.key)).sort((a, b) => {
        const order: AchievementRarity[] = ['legendary', 'epic', 'rare', 'common'];
        return order.indexOf(a.rarity) - order.indexOf(b.rarity);
      });
      const sorted = [...unlocked, ...locked];

      for (const def of sorted) {
        const rec = unlockedMap.get(def.key);
        rows.push({
          type: 'item',
          defKey: def.key,
          title: def.title,
          description: def.description,
          hint: def.hint,
          icon: def.icon,
          category: def.category,
          rarity: def.rarity,
          unlocked: !!rec,
          gameDay: rec?.gameDay,
        });
      }
    }
    return rows;
  }, [unlockedMap, activeCategory, showUnlockedOnly]);

  const renderRow = useCallback(({ item }: { item: FlatRow }) => {
    if (item.type === 'header') {
      return <CategoryHeader config={item.cfg} total={item.total} unlocked={item.unlocked} />;
    }
    return (
      <AchievementCard
        defKey={item.defKey}
        title={item.title}
        description={item.description}
        hint={item.hint}
        icon={item.icon}
        category={item.category}
        rarity={item.rarity}
        unlocked={item.unlocked}
        gameDay={item.gameDay}
      />
    );
  }, []);

  // ── ListHeader：完成度汇总 + 稀有度分布 ──
  const ListHeader = useMemo(() => (
    <View>
      {/* 总完成度卡片 */}
      <View style={{
        backgroundColor: '#fff',
        borderWidth: 1, borderColor: '#D8C89A',
        padding: 14, marginBottom: 12,
      }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <View>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#5A3500', letterSpacing: 1 }}>成就完成度</Text>
            <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>
              已解锁 {totalUnlocked} / {totalDefs} 项成就
            </Text>
          </View>
          <View style={{
            width: 60, height: 60, borderRadius: 30,
            borderWidth: 2, borderColor: completionPct >= 100 ? '#A62121' : '#C8B060',
            alignItems: 'center', justifyContent: 'center',
            backgroundColor: completionPct >= 100 ? '#FFF0EC' : '#FFFBE8',
          }}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: '#7B3F00', fontVariant: ['tabular-nums'] }}>
              {completionPct}%
            </Text>
            {completionPct >= 100 && <Text style={{ fontSize: 8, color: '#A62121' }}>全集</Text>}
          </View>
        </View>

        {/* 总进度条 */}
        <View style={{ height: 8, backgroundColor: '#F0EDE6', borderRadius: 1, overflow: 'hidden', marginBottom: 12 }}>
          <View style={{
            height: 8,
            width: `${completionPct}%` as `${number}%`,
            backgroundColor: completionPct >= 100 ? '#A62121' : '#C8A030',
            borderRadius: 1,
          }} />
        </View>

        {/* 稀有度分布 */}
        <View style={{ marginBottom: 4 }}>
          <Text style={{ fontSize: 9, color: '#888', letterSpacing: 1, marginBottom: 8 }}>稀有度分布</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(Object.entries(rarityStats) as [AchievementRarity, { total: number; unlocked: number }][]).map(([rarity, stat]) => {
              const rcfg = RARITY_CONFIG[rarity];
              const pct = stat.total > 0 ? Math.round((stat.unlocked / stat.total) * 100) : 0;
              return (
                <View key={rarity} style={{
                  flex: 1, alignItems: 'center',
                  backgroundColor: rcfg.bgColor,
                  borderWidth: 1, borderColor: rcfg.color + '55',
                  padding: 6,
                }}>
                  <Text style={{ fontSize: 12 }}>{rcfg.star}</Text>
                  <Text style={{ fontSize: 9, color: rcfg.color, fontWeight: '700', marginTop: 2 }}>
                    {rcfg.label}
                  </Text>
                  <Text style={{ fontSize: 10, color: rcfg.color, fontVariant: ['tabular-nums'], fontWeight: '700' }}>
                    {stat.unlocked}/{stat.total}
                  </Text>
                  <View style={{ width: '100%', height: 3, backgroundColor: '#EEE', borderRadius: 1, marginTop: 4 }}>
                    <View style={{
                      width: `${pct}%` as `${number}%`,
                      height: 3, backgroundColor: rcfg.color, borderRadius: 1,
                    }} />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </View>

      {/* 加载中提示 */}
      {(loading || granting) && (
        <View style={{ paddingVertical: 40, alignItems: 'center' }}>
          <ActivityIndicator size="small" color="#7B3F00" />
          <Text style={{ fontSize: 12, color: '#888', marginTop: 10 }}>
            {granting ? '正在检测新成就...' : '加载成就数据...'}
          </Text>
        </View>
      )}

      {/* 已解锁/全部 切换按钮 */}
      {!loading && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <Pressable
            onPress={() => setShowUnlockedOnly(false)}
            style={{
              flex: 1, paddingVertical: 8, alignItems: 'center',
              backgroundColor: !showUnlockedOnly ? '#1D2D44' : '#F2F0EC',
              borderWidth: 1, borderColor: !showUnlockedOnly ? '#1D2D44' : '#D9D9D9',
            }}
          >
            <Text style={{ fontSize: 11, color: !showUnlockedOnly ? '#fff' : '#888', fontWeight: '600' }}>
              全部成就 ({totalDefs})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setShowUnlockedOnly(true)}
            style={{
              flex: 1, paddingVertical: 8, alignItems: 'center',
              backgroundColor: showUnlockedOnly ? '#2a7a3b' : '#F2F0EC',
              borderWidth: 1, borderColor: showUnlockedOnly ? '#2a7a3b' : '#D9D9D9',
            }}
          >
            <Text style={{ fontSize: 11, color: showUnlockedOnly ? '#fff' : '#888', fontWeight: '600' }}>
              已解锁 ({totalUnlocked})
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [totalUnlocked, totalDefs, completionPct, rarityStats, loading, granting, showUnlockedOnly]);

  // ── ListFooter：激励语 ──
  const ListFooter = useMemo(() => (
    !loading ? (
      <View style={{
        backgroundColor: '#FEFCF8',
        borderWidth: 1, borderColor: '#D8C89A',
        borderLeftWidth: 3, borderLeftColor: '#C8A030',
        padding: 14, marginTop: 10, marginBottom: 24,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <Text style={{ fontSize: 12 }}>📜</Text>
          <Text style={{ fontSize: 10, color: '#7A6000', fontWeight: '700', letterSpacing: 1 }}>丰碑寄语</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: '#E8D89A', marginLeft: 4 }} />
        </View>
        <Text style={{ fontSize: 12, color: '#5A4500', lineHeight: 22 }}>
          {getMotivationQuote(completionPct, totalUnlocked)}
        </Text>
      </View>
    ) : null
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [loading, completionPct, totalUnlocked]);

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#7B3F00" />

      {/* 顶栏 */}
      <View style={{
        backgroundColor: '#7B3F00',
        paddingTop: 52,
        paddingBottom: 14,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 12,
      }}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Text style={{ color: '#F5D8A8', fontSize: 24 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#D4A85A', fontSize: 9, letterSpacing: 3 }}>ACHIEVEMENT · MONUMENT</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>政绩丰碑</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: '#D4A85A', fontSize: 10 }}>{save?.rankName}</Text>
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '600' }}>{totalUnlocked}/{totalDefs}</Text>
        </View>
      </View>

      {/* 分类 Tab */}
      <View style={{ backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#EDEBE6', paddingVertical: 4 }}>
        <CategoryFilterBar
          selected={activeCategory}
          onSelect={setActiveCategory}
          unlockedMap={unlockedMap}
        />
      </View>

      <FlatList
        data={loading ? [] : flatData}
        keyExtractor={(item, idx) =>
          item.type === 'header'
            ? `h-${item.cfg.key}`
            : `i-${(item as { defKey: string }).defKey}-${idx}`
        }
        renderItem={renderRow}
        ListHeaderComponent={ListHeader}
        ListFooterComponent={ListFooter}
        contentContainerStyle={{ padding: 14 }}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
      />
    </View>
  );
}

// ── 激励文案 ──────────────────────────────────────────────────
function getMotivationQuote(pct: number, total: number): string {
  if (pct >= 100) return '功勋卓著，载入史册！您已解锁所有成就，仕途之路留下了浓墨重彩的印迹，必将名垂千古。';
  if (pct >= 80)  return '政绩斐然，有目共睹。绝大多数成就已收入囊中，继续奋进，完成最后的征途！';
  if (pct >= 60)  return `已解锁 ${total} 项成就，成果丰硕。百尺竿头，更进一步，方能铸就真正的政绩丰碑。`;
  if (pct >= 30)  return '初露锋芒，成就累累。仕途之路漫漫其修远兮，尚有诸多成就等待开创。';
  if (pct >= 10)  return '万丈高楼平地起，星星之火可以燎原。每一项成就都是通往辉煌的一块基石。';
  return '仕途方兴未艾，政绩丰碑等待书写。坚守初心，廉洁奉公，必能成就一番伟业！';
}
