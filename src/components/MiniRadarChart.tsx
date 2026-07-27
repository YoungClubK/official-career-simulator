// 迷你雷达图 — 城市运营面板4维度可视化
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Polygon, Line, Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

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
}: MiniRadarChartProps) {
  const n = items.length;
  if (n < 3) return null;

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2 - 14;
  const angleStep = 360 / n;

  // 网格层级
  const gridLevels = [0.25, 0.5, 0.75, 1.0];

  // 计算数据多边形顶点
  const dataPoints = items.map((item, i) => {
    const r = (item.value / 100) * maxR;
    return polarToXY(i * angleStep, r, cx, cy);
  });
  const dataPolygon = dataPoints.map(p => `${p.x},${p.y}`).join(' ');

  // 网格多边形
  const gridPolygons = gridLevels.map(level => {
    const pts = items.map((_, i) => {
      const p = polarToXY(i * angleStep, maxR * level, cx, cy);
      return `${p.x},${p.y}`;
    });
    return pts.join(' ');
  });

  // 轴端点
  const axisPoints = items.map((_, i) => polarToXY(i * angleStep, maxR, cx, cy));

  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={size} height={size}>
        {/* 网格 */}
        {gridPolygons.map((pts, i) => (
          <Polygon
            key={i}
            points={pts}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={0.8}
          />
        ))}
        {/* 轴线 */}
        {axisPoints.map((p, i) => (
          <Line
            key={i}
            x1={cx} y1={cy}
            x2={p.x} y2={p.y}
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={0.8}
          />
        ))}
        {/* 数据面 */}
        <Polygon
          points={dataPolygon}
          fill={fillColor}
          stroke={strokeColor}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        {/* 数据点 */}
        {dataPoints.map((p, i) => (
          <Circle key={i} cx={p.x} cy={p.y} r={2.5} fill={strokeColor} />
        ))}
      </Svg>
      {/* 标签（外圈，绝对定位模拟） */}
      <View style={{ position: 'absolute', width: size, height: size }}>
        {items.map((item, i) => {
          const labelR = maxR + 10;
          const pos = polarToXY(i * angleStep, labelR, cx, cy);
          const scoreColor = item.value >= 70 ? '#52C879' : item.value >= 40 ? '#F5C97A' : '#E8756A';
          return (
            <View
              key={item.label}
              style={{
                position: 'absolute',
                left: pos.x - 16,
                top: pos.y - 8,
                alignItems: 'center',
                width: 32,
              }}
            >
              <Text style={{ fontSize: 8, color: 'rgba(255,255,255,0.5)', lineHeight: 9 }}>{item.label}</Text>
              <Text style={{ fontSize: 9, color: scoreColor, fontWeight: '700' }}>{Math.round(item.value)}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
