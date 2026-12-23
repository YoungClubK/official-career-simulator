/**
 * StatBar — 数值进度条 v4
 * 渐变填充 + 精致刻度 + 动态三段配色
 */
import React from 'react';
import { Text, View } from 'react-native';
import { C, F, R, S, SHADOW, valueColor } from '@/lib/ds';

interface StatBarProps {
  label: string;
  value: number;
  /** 覆盖自动配色 */
  color?: string;
  showValue?: boolean;
  /** 轨道高度，默认 6 */
  height?: number;
  /** 额外右侧注释文字 */
  note?: string;
  /** 目标值（显示目标刻度线） */
  target?: number;
}

export const StatBar = React.memo(function StatBar({
  label, value, color, showValue = true, height = 6, note, target,
}: StatBarProps) {
  const clamped   = Math.max(0, Math.min(100, value));
  const barColor  = color ?? valueColor(clamped);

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
        height: height + 2,
        backgroundColor: C.bgDeep,
        borderRadius: R.xs,
        overflow: 'hidden',
        padding: 1,
        ...SHADOW.xs,
      }}>
        <View style={{
          flex: 1,
          backgroundColor: C.divider,
          borderRadius: R.xs,
          overflow: 'hidden',
        }}>
          {/* 填充条 */}
          <View style={{
            height: '100%',
            width: `${clamped}%` as `${number}%`,
            backgroundColor: barColor,
            borderRadius: R.xs,
          }} />
          {/* 刻度线（25/50/75）*/}
          {[25, 50, 75].map(tick => (
            <View key={tick} style={{
              position: 'absolute',
              left: `${tick}%` as `${number}%`,
              top: 0, bottom: 0,
              width: 1,
              backgroundColor: 'rgba(255,255,255,0.5)',
            }} />
          ))}
          {/* 目标刻度 */}
          {target !== undefined && target > 0 && target <= 100 && (
            <View style={{
              position: 'absolute',
              left: `${Math.min(100, target)}%` as `${number}%`,
              top: -1, bottom: -1,
              width: 2,
              backgroundColor: C.gold,
              borderRadius: 1,
            }} />
          )}
        </View>
      </View>
    </View>
  );
});


