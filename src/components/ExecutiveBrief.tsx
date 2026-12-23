/**
 * ExecutiveBrief — 政务速览（驾驶舱汇总卡）
 * 把待办、城市短板、财政、任期四项关键决策信息压缩到一屏可见；
 * 档案印章 / 刻度尺 / 脉冲点 / 点击直达对应页面。
 */
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BenchmarkBar, DossierCode, SealBadge, StatusPulse, TickScale } from '@/components/DetailDecor';
import { C, F, R, SHADOW } from '@/lib/ds';
import { formatMoney } from '@/types/game';

interface ExecutiveBriefProps {
  rankLevel: number;
  rankName: string;
  cityName: string;
  gameDays: number;
  meritPoints: number;
  requiredMerit: number;
  tenureYears: number;
  requiredTenure: number;
  fundBalance: number;
  cityGdp: number;
  cityLivelihood: number;
  cityEcology: number;
  cityBusiness: number;
  pendingTasks: number;
  pendingCases: number;
  eventPending: boolean;
  unreadReports: number;
  isExcellentRank: boolean;
  onNavigate: (route: string) => void;
}

export const ExecutiveBrief = React.memo(function ExecutiveBrief(p: ExecutiveBriefProps) {
  const dims = [
    { label: 'GDP经济', value: p.cityGdp, route: '/governance-actions' },
    { label: '民生满意', value: p.cityLivelihood, route: '/livelihood' },
    { label: '生态环境', value: p.cityEcology, route: '/governance-actions' },
    { label: '营商环境', value: p.cityBusiness, route: '/fiscal' },
  ];
  const weakest = dims.reduce((a, b) => (b.value < a.value ? b : a), dims[0]);
  const cityScore = Math.round((p.cityGdp + p.cityLivelihood + p.cityEcology + p.cityBusiness) / 4);
  const todo = p.pendingTasks + p.pendingCases + (p.eventPending ? 1 : 0) + p.unreadReports;
  // 三项加权均先归一到 0~100，再按 45/25/30 求和，确保总分严格落在 0~100
  const meritScore = Math.min(100, (p.meritPoints / Math.max(1, p.requiredMerit)) * 100);
  const tenureScore = Math.min(100, (p.tenureYears / Math.max(1, p.requiredTenure)) * 100);
  const overall = useMemo(
    () => Math.round(meritScore * 0.45 + tenureScore * 0.25 + cityScore * 0.3),
    [meritScore, tenureScore, cityScore],
  );

  const tone = overall >= 75 ? C.success : overall >= 45 ? C.gold : C.primary;

  return (
    <View style={{
      backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.border,
      ...SHADOW.xs, overflow: 'hidden',
    }}>
      {/* 抬头 */}
      <View style={{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 14, paddingVertical: 10,
        backgroundColor: C.navyPale, borderBottomWidth: 1, borderBottomColor: C.border,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <View style={{ width: 3, height: 13, backgroundColor: C.navy, borderRadius: R.full }} />
          <Text style={{ fontSize: F.xs, color: C.navy, fontWeight: F.bold, letterSpacing: 1.6 }}>政务速览</Text>
          <Text style={{ fontSize: F.xs, color: C.textMuted }}>{p.cityName} · Lv.{p.rankLevel}</Text>
        </View>
        <DossierCode code={`政综〔${Math.floor(2020 + p.gameDays / 360)}〕${String(p.gameDays).padStart(3, '0')}号`} level={p.isExcellentRank ? '机要' : '内部'} />
      </View>

      {/* 综合执政评估 + 待办脉冲 */}
      <View style={{ paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View>
            <Text style={{ fontSize: F.base, color: C.textSub, fontWeight: F.bold, letterSpacing: 0.8 }}>综合执政评估</Text>
            <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 1 }}>政绩 45% · 任期 25% · 城市 30%</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginTop: 2 }}>
              <Text style={{ fontSize: 28, fontWeight: F.black, color: tone, fontVariant: ['tabular-nums'], lineHeight: 32 }}>{overall}</Text>
              <Text style={{ fontSize: F.xs, color: C.textMuted }}>/ 100</Text>
            </View>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <StatusPulse color={todo > 0 ? C.primary : C.success} label={todo > 0 ? `${todo} 项待办` : '政务清朗'} size={5} />
            <Pressable onPress={() => p.onNavigate('/calendar')} hitSlop={6}>
              <Text style={{ fontSize: F.xs, color: C.info, fontWeight: F.bold }}>查看日程 ›</Text>
            </Pressable>
          </View>
        </View>
        <View style={{ marginTop: 9 }}>
          <TickScale value={overall} color={tone} ticks={16} />
        </View>
        <View style={{ marginTop: 10, gap: 8 }}>
          <BenchmarkBar value={p.meritPoints} target={p.requiredMerit} color={C.gold} label="任期政绩目标" />
          <BenchmarkBar value={p.tenureYears} target={p.requiredTenure} color={C.navy} label="任期年限要求（年）" />
        </View>
      </View>

      <HairlineRuleCompact />

      {/* 四格决策摘要：短板 / 财政 / 晋升 / 待办 */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {[
          {
            icon: '🎯', label: '治理短板',
            value: `${weakest.label} ${weakest.value}`,
            sub: weakest.value < 40 ? '急需补强' : '保持均衡',
            color: weakest.value < 40 ? C.primary : C.success,
            route: weakest.route,
          },
          {
            icon: '💰', label: '可支配资金',
            value: `${formatMoney(p.fundBalance * 10000)}`,
            sub: '城市财政',
            color: C.navy,
            route: '/fiscal',
          },
          {
            icon: '🏅', label: '晋升进度',
            value: `${Math.min(999, Math.round((p.meritPoints / Math.max(1, p.requiredMerit)) * 100))}%`,
            sub: `${Math.floor(p.meritPoints)} / ${p.requiredMerit} 政绩`,
            color: C.gold,
            route: '/promotion',
          },
          {
            icon: '📋', label: '待办事项',
            value: `${todo} 项`,
            sub: `任务${p.pendingTasks} · 案件${p.pendingCases}`,
            color: todo > 0 ? C.primary : C.success,
            route: '/tasks',
          },
        ].map((cell, i) => (
          <Pressable
            key={cell.label}
            onPress={() => p.onNavigate(cell.route)}
            style={{
              width: '50%',
              paddingHorizontal: 14, paddingVertical: 10,
              borderRightWidth: i % 2 === 0 ? 1 : 0,
              borderBottomWidth: i < 2 ? 1 : 0,
              borderColor: C.divider,
              backgroundColor: i < 2 ? C.card : C.cardMuted,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ fontSize: 10 }}>{cell.icon}</Text>
              <Text style={{ fontSize: F.base, color: C.textSub, letterSpacing: 0.5 }}>{cell.label}</Text>
            </View>
            <Text style={{ fontSize: F.md, fontWeight: F.black, color: cell.color, marginTop: 4, fontVariant: ['tabular-nums'] }}>
              {cell.value}
            </Text>
            <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 2 }} numberOfLines={1}>
              {cell.sub} ›
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
});

function HairlineRuleCompact() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
      <View style={{ width: 4, height: 4, backgroundColor: C.gold, transform: [{ rotate: '45deg' }], opacity: 0.7 }} />
      <View style={{ flex: 1, height: 1, backgroundColor: C.divider }} />
    </View>
  );
}
