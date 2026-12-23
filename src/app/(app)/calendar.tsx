/**
 * 政务日历 / 日程台 — 把任务、事件、考核、履历汇总到时间轴
 *
 * 细节：档案纸页眉、月份热力条、今日焦点卡、倒计时标签、印章角标、
 *      刻度尺、状态脉冲与按类型筛选。
 */
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { HairlineRule, SealBadge, StatusPulse, TickScale } from '@/components/DetailDecor';
import { SectionHeader } from '@/components/NavCard';
import { useGame } from '@/ctx/GameContext';
import { supabase } from '@/client/supabase';
import { C, F, R, SHADOW, alpha } from '@/lib/ds';
import { MOTION } from '@/lib/motion';
import { gameDaysToDate, GAME_MONTH_DAYS } from '@/types/game';

type CalendarItem = {
  id: string;
  day: number;
  kind: 'task' | 'event' | 'report' | 'career' | 'petition';
  kindLabel: string;
  title: string;
  detail: string;
  tone: 'primary' | 'gold' | 'success' | 'navy';
  status?: string;
  deadlineDay?: number;
  route?: string;
};

const KIND_META: Record<CalendarItem['kind'], { label: string; color: string; bg: string }> = {
  task:     { label: '上司任务', color: C.primary,  bg: C.primaryBg },
  event:    { label: '突发事件', color: '#B36800',  bg: C.warningBg },
  report:   { label: '月度报告', color: C.navy,     bg: C.navyPale },
  career:   { label: '仕途履历', color: C.success,  bg: C.successBg },
  petition: { label: '信访处置', color: '#1565C0',  bg: C.infoBg },
};

const FILTERS: Array<{ key: 'all' | CalendarItem['kind']; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'task', label: '任务' },
  { key: 'event', label: '事件' },
  { key: 'report', label: '报告' },
  { key: 'career', label: '履历' },
  { key: 'petition', label: '信访' },
];

export default function CalendarPage() {
  const router = useRouter();
  const { save } = useGame();
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [filter, setFilter] = useState<'all' | CalendarItem['kind']>('all');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!save?.id) return;
    const sid = save.id;
    const [tasks, events, reports, careers, petitions] = await Promise.all([
      supabase.from('boss_tasks').select('*').eq('save_id', sid),
      supabase.from('event_records').select('*').eq('save_id', sid).order('game_day', { ascending: false }).limit(60),
      supabase.from('monthly_reports').select('*').eq('save_id', sid).order('created_at', { ascending: false }).limit(30),
      supabase.from('career_records').select('*').eq('save_id', sid).order('created_at', { ascending: false }).limit(30),
      supabase.from('petition_events').select('*').eq('save_id', sid).order('game_day', { ascending: false }).limit(30),
    ]);

    const list: CalendarItem[] = [];
    for (const t of (tasks.data ?? []) as any[]) {
      if (t.status === 'completed' || t.status === 'failed') continue;
      list.push({
        id: `t-${t.id}`,
        day: Number(t.created_day ?? t.createdDay ?? t.deadline_days ?? t.deadlineDay ?? 0),
        deadlineDay: Number(t.deadline_days ?? t.deadlineDay ?? 0),
        kind: 'task',
        kindLabel: '上司任务',
        title: t.title || '未命名任务',
        detail: `进度 ${t.current_value ?? t.currentValue ?? 0}/${t.target_value ?? t.targetValue ?? 1} · 奖励政绩 +${t.reward_merit ?? t.rewardMerit ?? 0}`,
        tone: 'primary',
        status: t.deadline_days ? `截止第${t.deadline_days}天` : t.status,
        route: '/tasks',
      });
    }
    for (const e of (events.data ?? []) as any[]) {
      list.push({
        id: `e-${e.id}`,
        day: Number(e.game_day ?? e.gameDay ?? 0),
        kind: 'event',
        kindLabel: '突发事件',
        title: e.title || '突发事件',
        detail: e.choice_text || e.description || '已记录处置结果',
        tone: 'gold',
        route: '/events',
      });
    }
    for (const r of (reports.data ?? []) as any[]) {
      list.push({
        id: `r-${r.id}`,
        day: Number(r.game_day ?? r.gameDay ?? 0),
        kind: 'report',
        kindLabel: '月度报告',
        title: r.title || '月度施政报告',
        detail: `部门 ${r.dept_key ?? r.deptKey ?? '-'} · 政绩 +${r.merit_reward ?? r.meritReward ?? 0}`,
        tone: 'navy',
        route: '/monthly-report',
      });
    }
    for (const c of (careers.data ?? []) as any[]) {
      list.push({
        id: `c-${c.id}`,
        day: Number(c.game_day ?? c.gameDay ?? c.ended_day ?? c.endedDay ?? 0),
        kind: 'career',
        kindLabel: '仕途履历',
        title: c.title || c.event || `${c.rank_name || c.rankName || ''} 任期履历` || '履历记录',
        detail: c.description || (c.city_name ? `${c.city_name} · 政绩 ${c.merit_total ?? 0}` : '重要任职节点'),
        tone: 'success',
        route: '/career-history',
      });
    }
    for (const p of (petitions.data ?? []) as any[]) {
      list.push({
        id: `p-${p.id}`,
        day: Number(p.game_day ?? p.gameDay ?? 0),
        kind: 'petition',
        kindLabel: '信访处置',
        title: p.title || '群众来信',
        detail: p.description || '已归档信访件',
        tone: 'navy',
        route: '/petition-center',
      });
    }
    list.sort((a, b) => b.day - a.day || a.id.localeCompare(b.id));
    setItems(list);
  }, [save?.id]);

  useEffect(() => { load(); }, [load]);

  const currentDay = save?.gameDays ?? 0;
  const visible = useMemo(
    () => (filter === 'all' ? items : items.filter(i => i.kind === filter)),
    [items, filter],
  );

  // 本月 30 天事件密度（按 gameDay 聚合）
  const monthStart = Math.max(0, Math.floor(currentDay / GAME_MONTH_DAYS) * GAME_MONTH_DAYS);
  const density = useMemo(() => {
    const arr = Array.from({ length: GAME_MONTH_DAYS }, () => 0);
    for (const i of items) {
      const idx = i.day - monthStart;
      if (idx >= 0 && idx < GAME_MONTH_DAYS) arr[idx]++;
    }
    return arr;
  }, [items, monthStart]);
  const maxDensity = Math.max(1, ...density);

  const imminent = useMemo(
    () => items.filter(i => i.kind === 'task' && (i.deadlineDay ?? i.day) >= currentDay).sort((a, b) => (a.deadlineDay ?? a.day) - (b.deadlineDay ?? b.day)),
    [items, currentDay],
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" backgroundColor={C.navy} />

      {/* 档案页眉 */}
      <View style={{
        backgroundColor: C.navy,
        paddingTop: 52, paddingBottom: 16, paddingHorizontal: 16,
        borderBottomWidth: 3, borderBottomColor: C.gold,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={{ color: '#A8BDD6', fontSize: F.lg, fontWeight: F.bold }}>‹ 返回</Text>
          </Pressable>
          <SealBadge label="政务日程" tone="gold" />
        </View>
        <Text style={{ color: '#F0F4FA', fontSize: F.h2, fontWeight: F.black, marginTop: 10, letterSpacing: F.wide }}>
          政务日历
        </Text>
        <Text style={{ color: '#7A9AB8', fontSize: F.sm, marginTop: 2 }}>
          {gameDaysToDate(currentDay)} · 第 {Math.floor(currentDay / GAME_MONTH_DAYS) + 1} 月 · 共归档 {items.length} 条
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        {/* 本月事件密度热力条 */}
        <View style={{
          backgroundColor: C.card, borderRadius: R.md, padding: 14,
          ...SHADOW.xs, borderWidth: 1, borderColor: C.border,
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <Text style={{ fontSize: F.md, fontWeight: F.bold, color: C.navy }}>本月政务密度</Text>
            <StatusPulse color={C.primary} label="实时归档" size={5} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 44 }}>
            {density.map((d, idx) => {
              const h = Math.max(4, Math.round((d / maxDensity) * 36));
              const isToday = monthStart + idx === currentDay;
              return (
                <View key={idx} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 44 }}>
                  <View style={{
                    width: '100%', height: h,
                    backgroundColor: d > 0 ? alpha(C.primary, 0.35 + 0.6 * (d / maxDensity)) : C.divider,
                    borderRadius: 2,
                    borderWidth: isToday ? 1.5 : 0,
                    borderColor: isToday ? C.gold : 'transparent',
                  }} />
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            <Text style={{ fontSize: F.xs, color: C.textMuted }}>初一</Text>
            <Text style={{ fontSize: F.xs, color: C.textMuted }}>十五</Text>
            <Text style={{ fontSize: F.xs, color: C.textMuted }}>三十</Text>
          </View>
          <HairlineRule />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: F.xs, color: C.textSub }}>本月活跃度</Text>
            <TickScale value={density.reduce((a, b) => a + b, 0)} max={20} color={C.gold} />
          </View>
        </View>

        {/* 临期任务提醒 */}
        {imminent.length > 0 && (
          <View style={{
            marginTop: 14, backgroundColor: C.primaryBg, borderRadius: R.md,
            padding: 13, borderWidth: 1, borderColor: C.primaryRim,
          }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ fontSize: F.md, fontWeight: F.bold, color: C.primary }}>⏳ 临期任务</Text>
              <Text style={{ fontSize: F.xs, color: C.primary }}>{imminent.length} 项待办</Text>
            </View>
            {imminent.slice(0, 3).map(t => {
              const left = t.day - currentDay;
              return (
                <Pressable
                  key={t.id}
                  onPress={() => router.push(t.route as any)}
                  style={{
                    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
                    paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.primaryRim,
                  }}
                >
                  <Text style={{ flex: 1, fontSize: F.base, color: C.text, marginRight: 8 }} numberOfLines={1}>{t.title}</Text>
                  <View style={{
                    backgroundColor: left <= 7 ? C.primary : C.card,
                    paddingHorizontal: 6, paddingVertical: 2, borderRadius: R.xs,
                  }}>
                    <Text style={{ fontSize: F.xs, fontWeight: F.bold, color: left <= 7 ? '#fff' : C.primary }}>
                      {left === 0 ? '今日截止' : `剩 ${left} 天`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* 类型筛选 */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 16, marginBottom: 4 }}>
          {FILTERS.map(f => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={{
                  paddingHorizontal: 11, paddingVertical: 6, borderRadius: R.full,
                  backgroundColor: active ? C.navy : C.card,
                  borderWidth: 1, borderColor: active ? C.navy : C.border,
                }}
              >
                <Text style={{ fontSize: F.sm, fontWeight: active ? F.bold : F.medium, color: active ? '#fff' : C.textSub }}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <SectionHeader label={`时间轴 · ${visible.length} 条记录`} />

        {visible.length === 0 && (
          <View style={{ backgroundColor: C.card, borderRadius: R.md, padding: 30, alignItems: 'center', borderWidth: 1, borderColor: C.border }}>
            <Text style={{ fontSize: 26 }}>📜</Text>
            <Text style={{ fontSize: F.md, color: C.textMuted, marginTop: 8 }}>暂无该类政务记录，推进时间后会自动归档</Text>
          </View>
        )}

        {visible.map((item, idx) => {
          const meta = KIND_META[item.kind];
          const isRecent = item.day >= currentDay - 3;
          return (
            <Pressable
              key={item.id}
              onPress={() => item.route && router.push(item.route as any)}
              style={{
                backgroundColor: C.card,
                borderRadius: R.md,
                padding: 13,
                marginBottom: 9,
                flexDirection: 'row',
                gap: 11,
                borderWidth: 1,
                borderColor: isRecent ? alpha(C.gold, 0.55) : C.border,
                borderLeftWidth: 3,
                borderLeftColor: meta.color,
                ...SHADOW.xs,
                opacity: 1,
              }}
            >
              {/* 日期柱 */}
              <View style={{ width: 44, alignItems: 'center', justifyContent: 'flex-start' }}>
                <Text style={{ fontSize: F.sm, color: C.textMuted, fontVariant: ['tabular-nums'] }}>第</Text>
                <Text style={{ fontSize: F.h3, fontWeight: F.black, color: C.navy, fontVariant: ['tabular-nums'] }}>{item.day}</Text>
                <Text style={{ fontSize: F.xs, color: C.textMuted }}>天</Text>
              </View>

              {/* 内容 */}
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <View style={{ backgroundColor: meta.bg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: R.xs }}>
                    <Text style={{ fontSize: F.xs, fontWeight: F.bold, color: meta.color }}>{item.kindLabel}</Text>
                  </View>
                  {idx === 0 && <SealBadge label="最新" tone="gold" />}
                  {item.kind === 'task' && item.day < currentDay && <SealBadge label="逾期" tone="primary" />}
                </View>
                <Text style={{ fontSize: F.lg, fontWeight: F.bold, color: C.text }} numberOfLines={2}>{item.title}</Text>
                <Text style={{ fontSize: F.sm, color: C.textSub, marginTop: 3 }} numberOfLines={2}>{item.detail}</Text>
                <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 5, fontVariant: ['tabular-nums'] }}>
                  {gameDaysToDate(item.day)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
