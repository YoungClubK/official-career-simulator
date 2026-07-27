/**
 * StatBar — 数值进度条 v3
 * 三段配色 + 精致轨道 + 可选标注
 */
import React from 'react';
import { Text, View } from 'react-native';
import { C, F, S, R, valueColor } from '@/lib/ds';

interface StatBarProps {
  label: string;
  value: number;
  /** 覆盖自动配色（仅中间段） */
  color?: string;
  showValue?: boolean;
  /** 轨道高度，默认 5 */
  height?: number;
  /** 额外右侧注释文字 */
  note?: string;
}

export const StatBar = React.memo(function StatBar({
  label, value, color, showValue = true, height = 5, note,
}: StatBarProps) {
  const clamped   = Math.max(0, Math.min(100, value));
  const barColor  = color ?? valueColor(clamped);
  const trackColor = C.divider;

  return (
    <View style={{ marginBottom: S.md }}>
      {/* 标签行 */}
      <View style={{
        flexDirection: 'row', justifyContent: 'space-between',
        alignItems: 'center', marginBottom: S.xs,
      }}>
        <Text style={{ fontSize: F.base, color: C.textSub, letterSpacing: 0.2 }}>{label}</Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.xs }}>
          {note && (
            <Text style={{ fontSize: F.sm, color: C.textMuted }}>{note}</Text>
          )}
          {showValue && (
            <Text style={{
              fontSize: F.lg, color: barColor,
              fontVariant: ['tabular-nums'], fontWeight: F.black,
              minWidth: 28, textAlign: 'right',
            }}>
              {clamped.toFixed(0)}
            </Text>
          )}
        </View>
      </View>

      {/* 轨道 */}
      <View style={{
        height,
        backgroundColor: trackColor,
        borderRadius: R.xs,
        overflow: 'hidden',
      }}>
        {/* 填充条 */}
        <View style={{
          height,
          width: `${clamped}%` as `${number}%`,
          backgroundColor: barColor,
          borderRadius: R.xs,
        }} />
        {/* 刻度线（25/50/75）*/}
        {[25, 50, 75].map(tick => (
          <View key={tick} style={{
            position: 'absolute',
            left: `${tick}%` as `${number}%`,
            top: 0,
            width: 1,
            height,
            backgroundColor: 'rgba(255,255,255,0.45)',
          }} />
        ))}
      </View>
    </View>
  );
});
