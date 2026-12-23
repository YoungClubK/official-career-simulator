/**
 * 成就徽章墙 — 档案式徽章陈列
 *
 * 细节：稀有度描边环（普通铜 / 稀有蓝 / 史诗紫 / 传说金）、
 *      解锁印章角标、未解锁灰阶 + 解锁提示、类别筛选、进度刻度尺。
 */
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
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
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());
  const [category, setCategory] = useState<'all' | AchievementCategory>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!save?.id) return;
    try {
      const list: PlayerAchievement[] = await getAchievements(save.id);
      setUnlocked(new Set(list.map(a => a.achievementKey)));
    } finally {
      setLoading(false);
    }
  }, [save?.id]);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(
    () => (category === 'all' ? ACHIEVEMENT_DEFS : ACHIEVEMENT_DEFS.filter(d => d.category === category)),
    [category],
  );

  const unlockedCount = useMemo(
    () => visible.filter(d => unlocked.has(d.key)).length,
    [visible, unlocked],
  );
  const completion = visible.length ? Math.round((unlockedCount / visible.length) * 100) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" backgroundColor={C.navy} />

      {/* 档案页眉 */}
      <View style={{
        backgroundColor: C.navy,
        paddingTop: 52, paddingBottom: 16, paddingHorizontal: 16,
        borderBottomWidth: 3, borderBottomColor: C.gold,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={{ color: '#A8BDD6', fontSize: F.lg, fontWeight: F.bold }}>‹ 返回</Text>
          </Pressable>
          <SealBadge label="荣誉档案" tone="gold" />
        </View>
        <Text style={{ color: '#F0F4FA', fontSize: F.h2, fontWeight: F.black, marginTop: 10, letterSpacing: F.wide }}>
          成就徽章墙
        </Text>
        <Text style={{ color: '#7A9AB8', fontSize: F.sm, marginTop: 2 }}>
          已解锁 {unlockedCount} / {visible.length} 枚 · 完成度 {completion}%
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* 完成度仪表 */}
        <View style={{
          backgroundColor: C.card, borderRadius: R.md, padding: 14,
          ...SHADOW.xs, borderWidth: 1, borderColor: C.border,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: F.md, fontWeight: F.bold, color: C.navy }}>荣誉收集度</Text>
            <SealBadge label={completion >= 100 ? '满贯' : completion >= 60 ? '丰厚' : '在途'} tone={completion >= 60 ? 'success' : 'gold'} />
          </View>
          <TickScale value={completion} color={C.gold} ticks={12} />
          <HairlineRule />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {(['common', 'rare', 'epic', 'legendary'] as AchievementRarity[]).map(r => {
              const total = ACHIEVEMENT_DEFS.filter(d => d.rarity === r).length;
              const got = ACHIEVEMENT_DEFS.filter(d => d.rarity === r && unlocked.has(d.key)).length;
              const meta = RARITY_META[r];
              return (
                <View key={r} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: meta.ring }} />
                  <Text style={{ fontSize: F.xs, color: C.textSub }}>
                    {meta.label} {got}/{total}
                  </Text>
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

        <SectionHeader label={`徽章陈列 · ${visible.length} 枚`} />

        {/* 徽章网格 */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {visible.map(def => {
            const isUnlocked = unlocked.has(def.key);
            const meta = RARITY_META[def.rarity];
            return (
              <View
                key={def.key}
                style={{
                  width: '47.5%',
                  backgroundColor: isUnlocked ? C.card : '#F5F4F0',
                  borderRadius: R.md,
                  borderWidth: 1,
                  borderColor: isUnlocked ? meta.ring : C.borderLight,
                  padding: 12,
                  gap: 6,
                  ...(isUnlocked ? SHADOW.xs : {}),
                  opacity: isUnlocked ? 1 : 0.72,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{
                    width: 34, height: 34, borderRadius: 17,
                    backgroundColor: isUnlocked ? meta.bg : '#EFEFEC',
                    alignItems: 'center', justifyContent: 'center',
                    borderWidth: 1.5, borderColor: isUnlocked ? meta.ring : C.border,
                  }}>
                    <Text style={{ fontSize: 17 }}>{def.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: F.base, fontWeight: F.bold, color: isUnlocked ? C.text : C.textMuted }} numberOfLines={1}>
                      {def.title}
                    </Text>
                    <Text style={{ fontSize: F.xs, color: meta.color, fontWeight: F.medium }}>
                      {meta.label} · {CATEGORY_META[def.category].label}
                    </Text>
                  </View>
                  {isUnlocked && <SealBadge label="已获" tone="success" size="sm" />}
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
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
