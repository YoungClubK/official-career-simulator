// 迷你折线图 — 驾驶舱顶栏城市趋势用
import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface MiniSparklineProps {
  /** 数据点（至少2个），范围 0-100 */
  data: number[];
  width?: number;
  height?: number;
  /** 上升颜色 */
  upColor?: string;
  /** 下降颜色 */
  downColor?: string;
  /** 背景填充透明度 */
  fillOpacity?: number;
}

function buildPathD(points: { x: number; y: number }[]): string {
  if (points.length < 2) return '';
  return points.reduce((acc, p, i) => {
    return acc + (i === 0 ? `M${p.x},${p.y}` : ` L${p.x},${p.y}`);
  }, '');
}

function buildFillD(points: { x: number; y: number }[], h: number): string {
  if (points.length < 2) return '';
  const line = buildPathD(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L${last.x},${h} L${first.x},${h} Z`;
}

export default function MiniSparkline({
  data,
  width = 56,
  height = 24,
  upColor = '#52C879',
  downColor = '#E8756A',
  fillOpacity = 0.18,
}: MiniSparklineProps) {
  const pts = data.length >= 2 ? data : [50, 50];
  const trend = pts[pts.length - 1] - pts[0];
  const color = trend >= 0 ? upColor : downColor;

  const points = useMemo(() => {
    const mn = Math.min(...pts);
    const mx = Math.max(...pts);
    const range = mx - mn || 1;
    const pad = 2;
    return pts.map((v, i) => ({
      x: (i / (pts.length - 1)) * (width - pad * 2) + pad,
      y: height - pad - ((v - mn) / range) * (height - pad * 2),
    }));
  }, [pts, width, height]);

  const lineD = buildPathD(points);
  const fillD = buildFillD(points, height);

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={fillOpacity * 2.5} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {/* 填充区域 */}
        <Path d={fillD} fill="url(#sparkFill)" />
        {/* 折线 */}
        <Polyline
          points={points.map(p => `${p.x},${p.y}`).join(' ')}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}
