/**
 * NavCard — 功能入口宫格卡片 v5
 * 精致图标区 + accent 深色 + 微交互（按压缩放）+ badge
 */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { C, F, R, S, SHADOW, alpha } from '@/lib/ds';
import { MOTION } from '@/lib/motion';

interface NavCardProps {
  label: string;
  icon: string;
  badge?: number;
  onPress: () => void;
  /** 深色强调（重要/紧急功能） */
  accent?: boolean;
  /** 未解锁状态 */
  locked?: boolean;
  unlockLevel?: number;
  /** 标签说明文字（显示在 label 下方） */
  desc?: string;
}

export const NavCard = React.memo(function NavCard({
  label, icon, badge, onPress,
  accent = false, locked = false, unlockLevel, desc,
}: NavCardProps) {

  // ── 锁定态 ────────────────────────────────────────────────
  if (locked) {
    return (
      <View style={{
        flex: 1, minHeight: 88,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: C.borderLight, borderStyle: 'dashed',
        backgroundColor: C.bgDeep, opacity: 0.45,
        padding: S.sm, borderRadius: R.md,
      }}>
        <View style={{
          width: 36, height: 36, borderRadius: R.sm,
          backgroundColor: C.divider,
          alignItems: 'center', justifyContent: 'center',
          marginBottom: S.xs,
          borderWidth: 1, borderStyle: 'dashed', borderColor: C.border,
        }}>
          <Text style={{ fontSize: 18, opacity: 0.35 }}>{icon}</Text>
          <View style={{ position: 'absolute', top: -3, right: -3, width: 5, height: 5, borderRadius: 3, backgroundColor: C.gold }} />
        </View>
        <Text style={{ fontSize: F.sm, color: C.textHint, fontWeight: F.medium }}>{label}</Text>
        {unlockLevel !== undefined && (
          <View style={{
            marginTop: 3, paddingHorizontal: 5, paddingVertical: 1,
            borderRadius: R.xs, borderWidth: 1, borderColor: C.border,
          }}>
            <Text style={{ fontSize: F.xs, color: C.textHint }}>Lv.{unlockLevel} 解锁</Text>
          </View>
        )}
      </View>
    );
  }

  // ── 正常态 ────────────────────────────────────────────────
  const bgColor    = accent ? C.navy     : C.card;
  const labelColor = accent ? '#E8F0FB'  : C.text;
  const descColor  = accent ? 'rgba(232,240,251,0.55)' : C.textMuted;
  const iconBg     = accent ? 'rgba(255,255,255,0.12)' : C.navyPale;

  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: withTiming(pressed ? 0.82 : 1, { duration: MOTION.fast }),
  }));

  return (
    <Animated.View style={[{ flex: 1 }, cardStyle]}>
    <Pressable
      onPress={onPress}
      onPressIn={() => { setPressed(true); scale.value = withTiming(MOTION.pressScale, { duration: MOTION.fast }); }}
      onPressOut={() => { setPressed(false); scale.value = withTiming(1, { duration: MOTION.normal }); }}
      style={{
        flex: 1,
        minHeight: 88,
        backgroundColor: bgColor,
        borderWidth: 1,
        borderColor: accent ? C.navyMid : C.borderLight,
        borderRadius: R.md,
        borderBottomWidth: 3,
        borderBottomColor: accent ? C.primary : C.border,
        padding: S.sm,
        // 档案骑缝压痕：左上角细金线
        borderTopWidth: 1,
        borderTopColor: accent ? 'rgba(196,154,108,0.35)' : alpha(C.gold, 0.22),
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        ...SHADOW.sm,
      }}
    >
      {/* 左上骑缝线装饰 */}
      <View style={{ position: 'absolute', top: 6, left: 6, width: 8, height: 1, backgroundColor: alpha(C.gold, 0.55) }} />
      <View style={{ position: 'absolute', top: 6, left: 6, width: 1, height: 8, backgroundColor: alpha(C.gold, 0.55) }} />

      {/* 图标框：双层描边 + 左上角高光 */}
      <View style={{
        width: 36, height: 36, borderRadius: R.sm,
        backgroundColor: iconBg,
        alignItems: 'center', justifyContent: 'center',
        marginBottom: S.xs + 1,
        borderWidth: 1,
        borderColor: accent ? 'rgba(255,255,255,0.18)' : C.navyPale,
      }}>
        <View style={{
          position: 'absolute', top: 3, left: 3,
          width: 5, height: 5, borderRadius: 3,
          backgroundColor: accent ? 'rgba(196,154,108,0.55)' : alpha(C.gold, 0.45),
        }} />
        <Text style={{ fontSize: 19 }}>{icon}</Text>
      </View>

      {/* 标签 */}
      <Text style={{
        fontSize: F.sm, fontWeight: F.bold,
        color: labelColor,
        textAlign: 'center',
        letterSpacing: 0.3,
        lineHeight: 14,
      }}>{label}</Text>

      {/* 可选描述 */}
      {desc && (
        <Text style={{
          fontSize: F.xs, color: descColor,
          textAlign: 'center', marginTop: 2,
          lineHeight: 12,
        }} numberOfLines={1}>{desc}</Text>
      )}

      {/* Badge */}
      {badge !== undefined && badge > 0 && (
        <View style={{
          position: 'absolute', top: 6, right: 6,
          backgroundColor: C.primary,
          minWidth: 17, height: 17,
          alignItems: 'center', justifyContent: 'center',
          paddingHorizontal: 3,
          borderRadius: R.full,
          borderWidth: 1.5,
          borderColor: bgColor,
        }}>
          <Text style={{ color: '#fff', fontSize: F.xs - 1, fontWeight: F.black, lineHeight: 15 }}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      )}
    </Pressable>
    </Animated.View>
  );
});

// ── 分组标题 ──────────────────────────────────────────────────
export function SectionHeader({ label, subtitle, accent = false }: { label: string; subtitle?: string; accent?: boolean }) {
  const color = accent ? C.primary : C.navy;
  return (
    <View style={{ marginBottom: S.sm, marginTop: S.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
        <View style={{ width: 3, height: 14, backgroundColor: color, borderRadius: R.full }} />
        <Text style={{
          fontSize: F.xs, fontWeight: F.bold,
          letterSpacing: F.widest, color,
        }}>{label}</Text>
        {!!subtitle && (
          <Text style={{ fontSize: 9, color: C.textMuted, letterSpacing: 0.5 }}>{subtitle}</Text>
        )}
        <View style={{ flex: 1, height: 1, backgroundColor: C.divider, marginLeft: 2 }} />
      </View>
    </View>
  );
}
