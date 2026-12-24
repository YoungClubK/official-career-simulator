/**
 * 成就徽章墙 — 档案式徽章陈列
 *
 * 细节：稀有度描边环（普通铜 / 稀有蓝 / 史诗紫 / 传说金）、
 *      解锁印章角标、未解锁灰阶 + 解锁提示、类别筛选、进度刻度尺。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { HairlineRule, SealBadge, TickScale } from '@/components/DetailDecor';
import { SectionHeader } from '@/components/NavCard';
import { useGame } from '@/ctx/GameContext';
import { getAchievements } from '@/db/gameApi';
import { C, F, R, SHADOW, alpha } from '@/lib/ds';
import type { AchievementCategory, AchievementDef, AchievementRarity, PlayerAchievement } from '@/types/game';
import { ACHIEVEMENT_DEFS } from '@/types/game';

const RARITY_META: Record<AchievementRarity, { label: string; color: string; bg: string; ring: string }> = {
  common:    { label: '普通', color: '#8C6A3F', bg: '#F7F1E6', ring: '#C9A96A' },
  rare:      { label: '稀有', color: '#1D5FA8', bg: '#EAF2FC', ring: '#4A90D9' },
  epic:      { label: '史诗', color: '#7A3FA8', bg: '#F4ECFB', ring: '#9B6BD9' },
  legendary: { label: '传说', color: '#A67C1B', bg: '#FBF3DF', ring: '#E0B84C' },
};

const CATEGORY_META: Record<AchievementCategory, { label: string; icon: string }> = {
  career:    { label: '仕途晋升', icon: '🎖️' },
  city:      { label: '城市治理', icon: '🏙️' },
  personnel: { label: '干部人事', icon: '👥' },
  family:    { label: '家庭生活', icon: '🏠' },
  integrity: { label: '廉洁自律', icon: '🛡️' },
  special:   { label: '特殊荣誉', icon: '🌟' },
};

const CATEGORIES: Array<{ key: 'all' | AchievementCategory; label: string; icon: string }> = [
  { key: 'all', label: '全部', icon: '📜' },
  ...(['career', 'city', 'personnel', 'family', 'integrity', 'special'] as AchievementCategory[]).map(c => ({
    key: c, label: CATEGORY_META[c].label, icon: CATEGORY_META[c].icon,
  })),
];

export default function AchievementsPage() {
  const router = useRouter();
  const { save } = useGame();
  const [unlockedRows, setUnlockedRows] = useState<PlayerAchievement[]>([]);
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [freshlyUnlocked, setFreshlyUnlocked] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<AchievementDef | null>(null);
  const [showUnlockedOnly, setShowUnlockedOnly] = useState(false);
  const [rarityFilter, setRarityFilter] = useState<'all' | AchievementRarity>('all');
  const [showTimeline, setShowTimeline] = useState(false);
  const medalScale = useRef(new Animated.Value(1)).current;
  const [category, setCategory] = useState<'all' | AchievementCategory>('all');
  const [, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!save?.id) return;
    try {
      const list: PlayerAchievement[] = await getAchievements(save.id);
      setUnlockedRows(list);
      const next = new Set(list.map(a => a.achievementKey));
      setUnlocked(prev => {
        const added = new Set([...next].filter(k => prev.size > 0 && !prev.has(k)));
        if (added.size > 0) {
          setFreshlyUnlocked(added);
          Animated.sequence([
            Animated.timing(medalScale, { toValue: 1.08, duration: 160, useNativeDriver: true }),
            Animated.timing(medalScale, { toValue: 1, duration: 220, useNativeDriver: true }),
          ]).start();
        }
        return next;
      });
    } finally {
      setLoading(false);
    }
  }, [save?.id]);

  useEffect(() => { load(); }, [load]);

  const unlockedAtMap = useMemo(() => new Map(unlockedRows.map(a => [a.achievementKey, a.gameDay])), [unlockedRows]);

  const scopeDefs = useMemo(
    () => ACHIEVEMENT_DEFS
      .filter(d => category === 'all' || d.category === category)
      .filter(d => rarityFilter === 'all' || d.rarity === rarityFilter),
    [category, rarityFilter],
  );
  const visible = useMemo(
    () => scopeDefs.filter(d => !showUnlockedOnly || unlocked.has(d.key)),
    [scopeDefs, showUnlockedOnly, unlocked],
  );

  const timeline = useMemo(
    () => unlockedRows
      .map(a => ({ ...a, def: ACHIEVEMENT_DEFS.find(d => d.key === a.achievementKey) }))
      .filter(a => a.def)
      .sort((a, b) => b.gameDay - a.gameDay || b.createdAt.localeCompare(a.createdAt)),
    [unlockedRows],
  );
  const unlockedCount = useMemo(
    () => scopeDefs.filter(d => unlocked.has(d.key)).length,
    [scopeDefs, unlocked],
  );
  const completion = scopeDefs.length ? Math.round((unlockedCount / scopeDefs.length) * 100) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>

      {/* 档案页眉 */}
      <ArchiveHeader
        eyebrow="HONORS"
        title="成就徽章墙"
        subtitle={`已解锁 ${unlockedCount} / ${scopeDefs.length} 枚 · 完成度 ${completion}%`}
        code={`荣档〔${Math.floor(2020 + (save?.gameDays ?? 0) / 360)}〕${String(ACHIEVEMENT_DEFS.length).padStart(3, '0')}号`}
        level="公开"
        seal="荣誉档案"
        watermark="嘉奖"
        onBack={() => router.back()}
      />

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* 完成度仪表 */}
        <View style={{
          backgroundColor: C.card, borderRadius: R.md, padding: 14,
          ...SHADOW.xs, borderWidth: 1, borderColor: C.border,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: F.md, fontWeight: F.bold, color: C.navy }}>荣誉收集度</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {freshlyUnlocked.size > 0 && <SealBadge label={`新解锁 ${freshlyUnlocked.size}`} tone="primary" />}
              <SealBadge label={completion >= 100 ? '满贯' : completion >= 60 ? '丰厚' : '在途'} tone={completion >= 60 ? 'success' : 'gold'} />
            </View>
          </View>
          <TickScale value={completion} color={C.gold} ticks={12} />
          <HairlineRule />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['common', 'rare', 'epic', 'legendary'] as AchievementRarity[]).map(r => {
              const total = ACHIEVEMENT_DEFS.filter(d => d.rarity === r).length;
              const got = ACHIEVEMENT_DEFS.filter(d => d.rarity === r && unlocked.has(d.key)).length;
              const meta = RARITY_META[r];
              return (
                <View key={r} style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 3 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: meta.ring }} />
                    <Text style={{ fontSize: F.xs, color: C.textSub }}>
                      {meta.label} {got}/{total}
                    </Text>
                  </View>
                  <View style={{ height: 4, backgroundColor: C.bgDeep, borderRadius: 2, overflow: 'hidden' }}>
                    <View style={{ width: `${total ? (got / total) * 100 : 0}%`, height: '100%', backgroundColor: meta.ring }} />
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* 类别筛选 */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14, marginBottom: 4 }}>
          {CATEGORIES.map(c => {
            const active = category === c.key;
            return (
              <Pressable
                key={c.key}
                onPress={() => setCategory(c.key)}
                style={{
                  paddingHorizontal: 10, paddingVertical: 6, borderRadius: R.full,
                  backgroundColor: active ? C.navy : C.card,
                  borderWidth: 1, borderColor: active ? C.navy : C.border,
                }}
              >
                <Text style={{ fontSize: F.sm, fontWeight: active ? F.bold : F.medium, color: active ? '#fff' : C.textSub }}>
                  {c.icon} {c.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* 稀有度筛选 + 视图切换 */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {(['all', 'common', 'rare', 'epic', 'legendary'] as const).map(r => {
            const active = rarityFilter === r;
            const meta = r === 'all' ? null : RARITY_META[r];
            return (
              <Pressable
                key={r}
                onPress={() => setRarityFilter(r)}
                style={{
                  paddingHorizontal: 9, paddingVertical: 5, borderRadius: R.xs,
                  borderWidth: 1, borderColor: active ? (meta?.ring ?? C.navy) : C.border,
                  backgroundColor: active ? (meta?.bg ?? C.navyPale) : C.card,
                }}
              >
                <Text style={{ fontSize: F.xs, fontWeight: active ? F.bold : F.medium, color: active ? (meta?.color ?? C.navy) : C.textMuted }}>
                  {r === 'all' ? '全部稀有度' : meta!.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
          <Pressable
            onPress={() => setShowUnlockedOnly(v => !v)}
            style={{
              paddingHorizontal: 10, paddingVertical: 5,
              borderRadius: R.xs, borderWidth: 1,
              borderColor: showUnlockedOnly ? C.gold : C.border,
              backgroundColor: showUnlockedOnly ? C.goldLight : C.card,
            }}
          >
            <Text style={{ fontSize: F.xs, fontWeight: F.bold, color: showUnlockedOnly ? '#9B6B2E' : C.textMuted }}>
              {showUnlockedOnly ? '✓ 仅看已解锁' : '□ 仅看已解锁'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setShowTimeline(v => !v)}
            style={{
              paddingHorizontal: 10, paddingVertical: 5,
              borderRadius: R.xs, borderWidth: 1,
              borderColor: showTimeline ? C.navy : C.border,
              backgroundColor: showTimeline ? C.navy : C.card,
            }}
          >
            <Text style={{ fontSize: F.xs, fontWeight: F.bold, color: showTimeline ? '#fff' : C.textMuted }}>
              {showTimeline ? '📜 返回徽章墙' : `🕰 授勋时间线 · ${timeline.length}`}
            </Text>
          </Pressable>
        </View>

        <SectionHeader label={showTimeline ? `授勋时间线 · ${timeline.length} 条` : `徽章陈列 · ${visible.length} 枚`} />

        {showTimeline ? (
          <View>
            {timeline.length === 0 ? (
              <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, borderRadius: R.md, padding: 24, alignItems: 'center' }}>
                <Text style={{ fontSize: 24 }}>🕰</Text>
                <Text style={{ fontSize: F.base, color: C.textMuted, marginTop: 6 }}>尚无授勋记录，推进仕途即可解锁荣誉</Text>
              </View>
            ) : timeline.map((a, idx) => {
              const meta = RARITY_META[a.def!.rarity];
              return (
                <View key={a.id || a.achievementKey} style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ alignItems: 'center', width: 22 }}>
                    <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: meta.ring, marginTop: 5 }} />
                    {idx < timeline.length - 1 && <View style={{ flex: 1, width: 1, backgroundColor: C.border, marginVertical: 4 }} />}
                  </View>
                  <View style={{
                    flex: 1, backgroundColor: C.card, borderRadius: R.sm,
                    borderWidth: 1, borderColor: C.border, borderLeftWidth: 3, borderLeftColor: meta.ring,
                    padding: 10, marginBottom: 8, ...SHADOW.xs,
                  }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: F.base, fontWeight: F.bold, color: C.navy }}>
                        {a.def!.icon} {a.def!.title}
                      </Text>
                      <Text style={{ fontSize: F.xs, color: C.textMuted, fontVariant: ['tabular-nums'] }}>第 {a.gameDay} 天</Text>
                    </View>
                    <Text style={{ fontSize: F.xs, color: C.textSub, marginTop: 3 }}>{a.def!.description}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
        /* 徽章网格 */
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {visible.map(def => {
            const isUnlocked = unlocked.has(def.key);
            const meta = RARITY_META[def.rarity];
            return (
              <Pressable
                key={def.key}
                onPress={() => setSelected(def)}
                style={{
                  width: '47.5%',
                  backgroundColor: isUnlocked ? C.card : '#F5F4F0',
                  borderRadius: R.md,
                  borderWidth: freshlyUnlocked.has(def.key) ? 1.5 : 1,
                  borderColor: freshlyUnlocked.has(def.key) ? C.primary : isUnlocked ? meta.ring : C.borderLight,
                  padding: 12,
                  gap: 6,
                  ...(isUnlocked ? SHADOW.xs : {}),
                  opacity: isUnlocked ? 1 : 0.72,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Animated.View style={{
                    width: 34, height: 34, borderRadius: 17,
                    backgroundColor: isUnlocked ? meta.bg : '#EFEFEC',
                    alignItems: 'center', justifyContent: 'center',
                    borderWidth: 1.5, borderColor: isUnlocked ? meta.ring : C.border,
                    transform: isUnlocked && freshlyUnlocked.has(def.key) ? [{ scale: medalScale }] : [],
                  }}>
                    <Text style={{ fontSize: 17 }}>{def.icon}</Text>
                  </Animated.View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: F.base, fontWeight: F.bold, color: isUnlocked ? C.text : C.textMuted }} numberOfLines={1}>
                      {def.title}
                    </Text>
                    <Text style={{ fontSize: F.xs, color: meta.color, fontWeight: F.medium }}>
                      {meta.label} · {CATEGORY_META[def.category].label}
                    </Text>
                  </View>
                  {isUnlocked && <SealBadge label={freshlyUnlocked.has(def.key) ? '新获' : '已获'} tone={freshlyUnlocked.has(def.key) ? 'primary' : 'success'} size="sm" />}
                  {!isUnlocked && <Text style={{ fontSize: 9, color: C.textHint, fontVariant: ['tabular-nums'] }}>未解锁</Text>}
                </View>
                <Text style={{ fontSize: F.xs, color: C.textSub, lineHeight: 16 }} numberOfLines={3}>
                  {def.description}
                </Text>
                {!isUnlocked && (
                  <View style={{
                    backgroundColor: C.bgDeep, borderRadius: R.xs, paddingHorizontal: 7, paddingVertical: 4,
                    borderLeftWidth: 2, borderLeftColor: alpha(meta.color, 0.5),
                  }}>
                    <Text style={{ fontSize: 9, color: C.textMuted, lineHeight: 14 }} numberOfLines={3}>
                      💡 {def.hint}
                    </Text>
                  </View>
                )}
                {isUnlocked && unlockedAtMap.has(def.key) && (
                  <Text style={{ fontSize: 9, color: C.textHint, fontVariant: ['tabular-nums'] }}>
                    授勋于第 {unlockedAtMap.get(def.key)} 天
                  </Text>
                )}
              </Pressable>
            );
          })}
        </View>
        )}
      </ScrollView>

      {/* 徽章详情弹窗 */}
      {selected && (() => {
        const isUnlocked = unlocked.has(selected.key);
        const meta = RARITY_META[selected.rarity];
        return (
          <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <View style={{ backgroundColor: C.card, width: '100%', borderRadius: R.md, overflow: 'hidden', borderWidth: 1, borderColor: meta.ring, ...SHADOW.lg }}>
              <View style={{ backgroundColor: C.navy, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: meta.ring }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ color: '#9FB5CC', fontSize: F.xs, letterSpacing: 1.6 }}>荣誉档案 · 徽章详情</Text>
                  <SealBadge label={isUnlocked ? '已授予' : '待解锁'} tone={isUnlocked ? 'success' : 'gold'} />
                </View>
              </View>
              <View style={{ padding: 16, alignItems: 'center', gap: 8 }}>
                <View style={{
                  width: 64, height: 64, borderRadius: 32,
                  backgroundColor: isUnlocked ? meta.bg : '#EFEFEC',
                  borderWidth: 2, borderColor: isUnlocked ? meta.ring : C.border,
                  alignItems: 'center', justifyContent: 'center',
                }}>
                  <Text style={{ fontSize: 30, opacity: isUnlocked ? 1 : 0.45 }}>{selected.icon}</Text>
                </View>
                <Text style={{ fontSize: F.h3, fontWeight: F.black, color: isUnlocked ? C.navy : C.textMuted }}>{selected.title}</Text>
                <Text style={{ fontSize: F.xs, color: meta.color, fontWeight: F.bold }}>{meta.label} · {CATEGORY_META[selected.category].label}</Text>
                <HairlineRule />
                <Text style={{ fontSize: F.base, color: C.textSub, lineHeight: 20, textAlign: 'center' }}>{selected.description}</Text>
                <Text style={{ fontSize: F.xs, color: C.textMuted }}>
                  {isUnlocked ? `授勋于第 ${unlockedAtMap.get(selected.key) ?? 0} 天` : '尚未达成解锁条件'}
                </Text>
                <View style={{ width: '100%', backgroundColor: C.bgDeep, borderRadius: R.xs, padding: 10, borderLeftWidth: 2, borderLeftColor: meta.ring }}>
                  <Text style={{ fontSize: F.xs, color: C.textMuted, lineHeight: 16 }}>💡 {selected.hint}</Text>
                </View>
                <Pressable
                  onPress={() => setSelected(null)}
                  style={{ width: '100%', backgroundColor: C.navy, paddingVertical: 11, borderRadius: R.xs, alignItems: 'center', marginTop: 6 }}
                >
                  <Text style={{ color: '#fff', fontSize: F.base, fontWeight: F.bold }}>归档收起</Text>
                </Pressable>
              </View>
            </View>
          </View>
        );
      })()}
    </View>
  );
}
