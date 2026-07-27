/**
 * 通用小型 UI 组件集合
 * Tag / Divider / EmptyState / LoadingView / InfoRow / GradeTag
 */
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { C, F, S, R, gradeColor } from '@/lib/ds';

// ── Tag（标签/状态徽章）─────────────────────────────────────
interface TagProps {
  label: string;
  color?: string;
  bg?: string;
  size?: 'sm' | 'md';
}
export function Tag({ label, color = C.navy, bg, size = 'sm' }: TagProps) {
  const bgColor = bg ?? (color + '18'); // 自动生成浅底（约 10% 透明度）
  const fs = size === 'md' ? F.base : F.xs;
  return (
    <View style={{
      alignSelf: 'flex-start',
      backgroundColor: bgColor,
      borderWidth: 1,
      borderColor: color + '40',
      paddingHorizontal: S.xs + 2,
      paddingVertical: 2,
      borderRadius: R.xs,
    }}>
      <Text style={{ fontSize: fs, color, fontWeight: F.bold, letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
}

// ── SolidTag（纯色底标签，用于状态栏）──────────────────────
export function SolidTag({ label, color = C.navy }: { label: string; color?: string }) {
  return (
    <View style={{
      alignSelf: 'flex-start',
      backgroundColor: color,
      paddingHorizontal: S.sm,
      paddingVertical: 2,
      borderRadius: R.xs,
    }}>
      <Text style={{ fontSize: F.xs, color: '#fff', fontWeight: F.bold }}>{label}</Text>
    </View>
  );
}

// ── GradeTag（考核等级）────────────────────────────────────
export function GradeTag({ grade }: { grade: string }) {
  return <Tag label={grade} color={gradeColor(grade)} />;
}

// ── Divider（带文字的分割线）────────────────────────────────
interface DividerProps {
  label?: string;
  color?: string;
  marginV?: number;
}
export function Divider({ label, color = C.textMuted, marginV = S.sm }: DividerProps) {
  if (!label) {
    return (
      <View style={{ height: 1, backgroundColor: C.divider, marginVertical: marginV }} />
    );
  }
  return (
    <View style={{
      flexDirection: 'row', alignItems: 'center',
      gap: S.sm, marginVertical: marginV,
    }}>
      <View style={{ width: 3, height: 10, backgroundColor: color, borderRadius: R.xs }} />
      <Text style={{
        fontSize: F.xs, color, fontWeight: F.bold, letterSpacing: F.widest,
      }}>{label}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
    </View>
  );
}

// ── EmptyState（空数据提示）────────────────────────────────
interface EmptyStateProps {
  icon?: string;
  title: string;
  desc?: string;
}
export function EmptyState({ icon = '📭', title, desc }: EmptyStateProps) {
  return (
    <View style={{
      alignItems: 'center', justifyContent: 'center',
      paddingVertical: S.xxxl, gap: S.sm,
    }}>
      <Text style={{ fontSize: 36 }}>{icon}</Text>
      <Text style={{
        fontSize: F.lg, color: C.textSub,
        fontWeight: F.medium, textAlign: 'center',
      }}>{title}</Text>
      {desc && (
        <Text style={{
          fontSize: F.base, color: C.textMuted,
          textAlign: 'center', lineHeight: 18,
          maxWidth: 240,
        }}>{desc}</Text>
      )}
    </View>
  );
}

// ── LoadingView（加载状态）─────────────────────────────────
export function LoadingView({ text = '加载中…' }: { text?: string }) {
  return (
    <View style={{
      flex: 1, alignItems: 'center', justifyContent: 'center',
      paddingVertical: S.xxxl, gap: S.md,
    }}>
      <ActivityIndicator size="small" color={C.navy} />
      <Text style={{ fontSize: F.base, color: C.textMuted }}>{text}</Text>
    </View>
  );
}

// ── InfoRow（键值对信息行）─────────────────────────────────
interface InfoRowProps {
  label: string;
  value: string | number;
  valueColor?: string;
  border?: boolean;
}
export function InfoRow({ label, value, valueColor: vc = C.text, border = true }: InfoRowProps) {
  return (
    <View style={{
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingVertical: S.sm,
      borderBottomWidth: border ? 1 : 0,
      borderBottomColor: C.divider,
    }}>
      <Text style={{ fontSize: F.base, color: C.textSub }}>{label}</Text>
      <Text style={{ fontSize: F.md, color: vc, fontWeight: F.bold }}>{value}</Text>
    </View>
  );
}

// ── ProgressBar（通用进度条，用于非 StatBar 场景）──────────
interface ProgressBarProps {
  progress: number; // 0-100
  color?: string;
  height?: number;
}
export function ProgressBar({ progress, color = C.gold, height = 4 }: ProgressBarProps) {
  const w = Math.max(0, Math.min(100, progress));
  return (
    <View style={{
      height, backgroundColor: C.divider,
      borderRadius: R.xs, overflow: 'hidden',
    }}>
      <View style={{
        height, width: `${w}%` as `${number}%`,
        backgroundColor: color, borderRadius: R.xs,
      }} />
    </View>
  );
}
