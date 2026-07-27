/**
 * NavCard — 功能入口宫格卡片 v3
 * 使用统一设计令牌，提升视觉精致度
 */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, F, S, R } from '@/lib/ds';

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
        flex: 1, minHeight: 76,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1, borderColor: C.borderLight, borderStyle: 'dashed',
        backgroundColor: C.bgDeep, opacity: 0.5,
        padding: S.sm, borderRadius: R.sm,
      }}>
        <View style={{
          width: 34, height: 34, borderRadius: R.sm,
          backgroundColor: C.divider,
          alignItems: 'center', justifyContent: 'center',
          marginBottom: S.xs,
        }}>
          <Text style={{ fontSize: 17, opacity: 0.4 }}>{icon}</Text>
        </View>
        <Text style={{ fontSize: F.sm, color: C.textHint, fontWeight: F.medium }}>{label}</Text>
        {unlockLevel !== undefined && (
          <Text style={{ fontSize: F.xs, color: C.textHint, marginTop: 2 }}>Lv.{unlockLevel} 解锁</Text>
        )}
      </View>
    );
  }

  // ── 正常态 ────────────────────────────────────────────────
  const bgColor    = accent ? C.navy     : C.card;
  const rimColor   = accent ? C.primary  : C.border;
  const labelColor = accent ? '#E8F0FB'  : C.text;
  const descColor  = accent ? 'rgba(232,240,251,0.55)' : C.textMuted;
  const iconBg     = accent ? 'rgba(255,255,255,0.10)' : C.navyPale;

  const [pressed, setPressed] = useState(false);

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={{
        flex: 1,
        minHeight: 76,
        backgroundColor: bgColor,
        borderWidth: 1,
        borderColor: accent ? C.navyDark : C.borderLight,
        borderRadius: R.sm,
        borderBottomWidth: 2,
        borderBottomColor: rimColor,
        padding: S.sm,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        opacity: pressed ? 0.75 : 1,
      }}
    >
      {/* 图标框 */}
      <View style={{
        width: 34, height: 34, borderRadius: R.sm,
        backgroundColor: iconBg,
        alignItems: 'center', justifyContent: 'center',
        marginBottom: S.xs,
      }}>
        <Text style={{ fontSize: 18 }}>{icon}</Text>
      </View>

      {/* 标签 */}
      <Text style={{
        fontSize: F.sm, fontWeight: F.bold,
        color: labelColor,
        textAlign: 'center',
        letterSpacing: 0.3,
        lineHeight: 13,
      }}>{label}</Text>

      {/* 可选描述 */}
      {desc && (
        <Text style={{
          fontSize: F.xs, color: descColor,
          textAlign: 'center', marginTop: 2,
          lineHeight: 11,
        }} numberOfLines={1}>{desc}</Text>
      )}

      {/* Badge */}
      {badge !== undefined && badge > 0 && (
        <View style={{
          position: 'absolute', top: 5, right: 5,
          backgroundColor: C.primary,
          minWidth: 16, height: 16,
          alignItems: 'center', justifyContent: 'center',
          paddingHorizontal: 3,
          borderRadius: R.xs,
          borderWidth: 1,
          borderColor: bgColor,
        }}>
          <Text style={{ color: '#fff', fontSize: F.xs, fontWeight: F.black, lineHeight: 14 }}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </View>
      )}
    </Pressable>
  );
});

// ── 分组标题 ──────────────────────────────────────────────────
export function SectionHeader({ label, accent = false }: { label: string; accent?: boolean }) {
  const color = accent ? C.primary : C.navy;
  return (
    <View style={{ marginBottom: S.sm, marginTop: S.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
        <View style={{ width: 3, height: 12, backgroundColor: color, borderRadius: R.xs }} />
        <Text style={{
          fontSize: F.xs, fontWeight: F.bold,
          letterSpacing: F.widest, color,
        }}>{label}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: C.divider, marginLeft: 2 }} />
      </View>
    </View>
  );
}
