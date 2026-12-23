// 迷你雷达图 — 城市运营面板4维度可视化（支持深色/浅色底）
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon } from 'react-native-svg';

interface RadarItem {
  label: string;
  value: number; // 0-100
  color?: string;
}

interface MiniRadarChartProps {
  items: RadarItem[];
  size?: number;
  fillColor?: string;
  strokeColor?: string;
  /** 深色底（驾驶舱）用浅色网格与标签，浅色底（仪表盘）用深色 */
  dark?: boolean;
}

function polarToXY(angle: number, r: number, cx: number, cy: number) {
  const rad = (angle - 90) * (Math.PI / 180);
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

export default function MiniRadarChart({
  items,
  size = 110,
  fillColor = 'rgba(41,130,218,0.18)',
  strokeColor = '#2982DA',
  dark = true,
}: MiniRadarChartProps) {
  const n = items.length;
  if (n < 3) return null;

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2 - 14;
  const angleStep = 360 / n;
  const gridLevels = [0.25, 0.5, 0.75, 1.0];
  const gridColor = dark ? 'rgba(255,255,255,0.08)' : 'rgba(29,45,68,0.10)';
  const axisColor = dark ? 'rgba(255,255,255,0.10)' : 'rgba(29,45,68,0.12)';
  const labelColor = dark ? 'rgba(255,255,255,0.5)' : '#8C8C8C';

  const dataPoints = items.map((item, i) => {
    const r = (Math.max(0, Math.min(100, item.value)) / 100) * maxR;
    return polarToXY(i * angleStep, r, cx, cy);
  });
  const dataPolygon = dataPoints.map(p => `${p.x},${p.y}`).join(' ');

  const gridPolygons = gridLevels.map(level => (
    items.map((_, i) => {
      const p = polarToXY(i * angleStep, maxR * level, cx, cy);
      return `${p.x},${p.y}`;
    }).join(' ')
  ));
  const axisPoints = items.map((_, i) => polarToXY(i * angleStep, maxR, cx, cy));

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={size} height={size}>
        {gridPolygons.map((pts, i) => (
          <Polygon key={i} points={pts} fill="none" stroke={gridColor} strokeWidth={0.8} />
        ))}
        {axisPoints.map((p, i) => (
          <Line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={axisColor} strokeWidth={0.8} />
        ))}
        <Polygon
          points={dataPolygon}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        {dataPoints.map((p, i) => <Circle key={i} cx={p.x} cy={p.y} r={2.5} fill={strokeColor} />)}
      </Svg>
      <View style={{ position: 'absolute', width: size, height: size }}>
        {items.map((item, i) => {
          const pos = polarToXY(i * angleStep, maxR + 10, cx, cy);
          const scoreColor = item.value >= 70 ? '#52C879' : item.value >= 40 ? '#F5C97A' : '#E8756A';
          return (
            <View key={item.label} style={{
              position: 'absolute',
              left: pos.x - 24, top: pos.y - 9,
              alignItems: 'center', width: 48,
            }}>
              <Text style={{ fontSize: 8, color: labelColor, lineHeight: 10 }} numberOfLines={1}>{item.label}</Text>
              <Text style={{ fontSize: 9, color: scoreColor, fontWeight: '700' }}>{Math.round(item.value)}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
