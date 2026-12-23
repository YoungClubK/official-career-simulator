/**
 * MetricTrend — 带坐标/极值的趋势折线卡
 * 用于满意度页等浅色面板，补齐 MiniSparkline 缺少的网格与极值标注。
 */
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { C, F } from '@/lib/ds';

interface MetricTrendProps {
  data: number[];
  labels?: string[];
  color: string;
  width?: number;
  height?: number;
  dark?: boolean;
}

export const MetricTrend = React.memo(function MetricTrend({
  data, labels, color, width = 260, height = 48, dark = false,
}: MetricTrendProps) {
  const pts = useMemo(() => {
    const padX = 6, padY = 7;
    const mn = Math.min(...data), mx = Math.max(...data);
    const range = mx - mn || 1;
    return data.map((v, i) => ({
      x: padX + (i / Math.max(1, data.length - 1)) * (width - padX * 2),
      y: height - padY - ((v - mn) / range) * (height - padY * 2),
    }));
  }, [data, width, height]);

  const lineD = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L${pts[pts.length - 1].x},${height} L${pts[0].x},${height} Z`;
  const delta = data.length >= 2 ? data[data.length - 1] - data[0] : 0;
  const gradId = `mt-${color.replace('#', '')}-${dark ? 'd' : 'l'}`;

  return (
    <View>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.22} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {[0.25, 0.5, 0.75].map(r => (
          <Line key={r} x1={4} y1={height * r} x2={width - 4} y2={height * r}
            stroke={dark ? 'rgba(255,255,255,0.12)' : C.divider} strokeWidth={0.8} strokeDasharray="2 3" />
        ))}
        <Path d={areaD} fill={`url(#${gradId})`} />
        <Path d={lineD} fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={i === pts.length - 1 ? 3 : 1.5}
            fill={i === pts.length - 1 ? color : (dark ? '#1D2535' : C.card)} stroke={color} strokeWidth={1.2} />
        ))}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
        <Text style={{ fontSize: F.xs, color: dark ? '#7A9AB8' : C.textHint }}>{labels?.[0] ?? '6期前'}</Text>
        <Text style={{ fontSize: F.xs, color: delta >= 0 ? C.success : C.primary, fontWeight: F.bold }}>
          {delta >= 0 ? '▲ +' : '▼ '}{delta}
        </Text>
        <Text style={{ fontSize: F.xs, color: dark ? '#7A9AB8' : C.textHint }}>{labels?.[labels.length - 1] ?? '本期'}</Text>
      </View>
    </View>
  );
});
