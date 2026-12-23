/**
 * 细节装饰组件库 — 让政务档案质感落实到每一处细节
 *
 * SealBadge     印章角标（带轻微旋转与双线边框）
 * HairlineRule  纸张纹理分隔线（带菱形铆钉）
 * StatusPulse   状态脉冲点（待办/进行中/预警）
 * TickScale     数据刻度尺（用于数值区间可视化）
 * MetricDelta   数值变化标注（涨/跌，政务语义色）
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import { C, F, R, alpha } from '@/lib/ds';
import { MOTION } from '@/lib/motion';

/** 印章角标：用于「已批阅」「机要」「年度考核」等状态 */
export function SealBadge({
  label,
  tone = 'primary',
  size = 'sm',
}: {
  label: string;
  tone?: 'primary' | 'gold' | 'success' | 'navy';
  size?: 'sm' | 'md';
}) {
  const palette = {
    primary: { color: C.primary, bg: C.primaryBg },
    gold:    { color: '#9B6B2E', bg: C.goldLight },
    success: { color: C.success, bg: C.successBg },
    navy:    { color: C.navy, bg: C.navyPale },
  }[tone];
  const fontSize = size === 'sm' ? 9 : 11;
  return (
    <View style={{
      paddingHorizontal: size === 'sm' ? 6 : 9,
      paddingVertical: size === 'sm' ? 2 : 4,
      borderRadius: R.xs,
      borderWidth: 1,
      borderColor: alpha(palette.color, 0.55),
      backgroundColor: palette.bg,
      transform: [{ rotate: '-3deg' }],
      alignSelf: 'flex-start',
    }}>
      <Text style={{
        color: palette.color,
        fontSize,
        fontWeight: F.bold,
        letterSpacing: F.wider,
      }}>{label}</Text>
    </View>
  );
}

/** 纸张纹理分隔线：双线 + 中心菱形铆钉 */
export function HairlineRule({ color = C.border }: { color?: string }) {
  return (
    <View style={{ marginVertical: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: color }} />
        <View style={{ width: 4, height: 4, backgroundColor: C.gold, transform: [{ rotate: '45deg' }], opacity: 0.75 }} />
        <View style={{ flex: 1, height: 1, backgroundColor: color }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
        <View style={{ flex: 1, height: 0.5, backgroundColor: alpha(color, 0.45) }} />
        <View style={{ width: 2, height: 2, backgroundColor: C.gold, transform: [{ rotate: '45deg' }], opacity: 0.4 }} />
        <View style={{ flex: 1, height: 0.5, backgroundColor: alpha(color, 0.45) }} />
      </View>
    </View>
  );
}

/** 状态脉冲点：带呼吸动画，适合「待办」「进行中」「预警」 */
export function StatusPulse({
  color = C.primary,
  label,
  size = 6,
}: {
  color?: string;
  label?: string;
  size?: number;
}) {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.3, duration: MOTION.pulse / 2, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: MOTION.pulse / 2, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Animated.View style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
      }} />
      {!!label && (
        <Text style={{ fontSize: F.sm, color, fontWeight: F.medium }}>{label}</Text>
      )}
    </View>
  );
}

/** 数据刻度尺：把 0-100 分值以 10 格刻度呈现，带高亮指针 */
export function TickScale({
  value,
  max = 100,
  color = C.navy,
  ticks = 10,
}: {
  value: number;
  max?: number;
  color?: string;
  ticks?: number;
}) {
  const ratio = Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const lit = Math.round(ratio * ticks);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 12 }}>
      {Array.from({ length: ticks }).map((_, i) => {
        const active = i < lit;
        return (
          <View
            key={i}
            style={{
              flex: 1,
              height: 5 + (i % 5 === 0 ? 4 : i % 2 === 0 ? 2 : 0),
              borderRadius: 1,
              backgroundColor: active ? color : C.borderLight,
              opacity: active ? 0.9 : 1,
            }}
          />
        );
      })}
    </View>
  );
}

/** 数值变化标注：政务语义（正向绿 / 负向红） */
export function MetricDelta({
  delta,
  suffix = '',
}: {
  delta: number;
  suffix?: string;
}) {
  if (!delta) return null;
  const positive = delta > 0;
  return (
    <View style={{
      backgroundColor: positive ? C.successBg : C.dangerBg,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: R.xs,
    }}>
      <Text style={{
        fontSize: F.xs,
        fontWeight: F.bold,
        color: positive ? C.success : C.danger,
      }}>
        {positive ? '▲ +' : '▼ '}{delta}{suffix}
      </Text>
    </View>
  );
}
