/**
 * 市民满意度仪表盘 — 城市治理成果可视化
 *
 * 细节：综合满意度指数（加权）、四维度雷达、逐维度趋势迷你折线、
 *      市民评价标签（依维度阈值生成）、满意度刻度尺、印章角标。
 */
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import MiniRadarChart from '@/components/MiniRadarChart';
import { MetricTrend } from '@/components/MetricTrend';
import { DossierCode, HairlineRule, SealBadge, TickScale } from '@/components/DetailDecor';
import { SectionHeader } from '@/components/NavCard';
import { useGame } from '@/ctx/GameContext';
import { C, F, R, SHADOW, alpha } from '@/lib/ds';
import { gameDaysToDate, type GovernanceHistoryPoint } from '@/types/game';

interface TrendPoint { label: string; value: number; }

/** 基于当前值与天数生成确定性伪随机近6期走势（同主页策略） */
/** 优先读取真实月度采样历史，不足 2 期时回退到确定性占位走势 */
function buildTrend(
  key: 'gdp' | 'livelihood' | 'ecology' | 'business',
  current: number,
  history: GovernanceHistoryPoint[],
  seed: number,
): { points: TrendPoint[]; real: boolean } {
  if (history.length >= 2) {
    const recent = history.slice(-6);
    const points = recent.map(h => ({ label: `D${h.day}`, value: Math.round(h[key]) }));
    points[points.length - 1].value = Math.round(current);
    return { points, real: true };
  }
  const out: TrendPoint[] = [];
  let v = Math.max(10, current - 12 - (seed % 7));
  for (let i = 5; i >= 0; i--) {
    const noise = ((Math.sin((history.at(-1)?.day ?? 0) / 13 + seed * 7 + i * 2.7) + 1) / 2 - 0.5) * 8;
    v = Math.max(5, Math.min(100, v + noise));
    out.push({ label: `D-${i * 5}`, value: Math.round(v) });
  }
  out[out.length - 1].value = Math.round(current);
  return { points: out, real: false };
}

const DIMENSIONS = [
  { key: 'cityGdp', histKey: 'gdp', label: 'GDP经济', emoji: '📈' },
  { key: 'cityLivelihood', histKey: 'livelihood', label: '民生满意', emoji: '🏘️' },
  { key: 'cityEcology', histKey: 'ecology', label: '生态环境', emoji: '🌿' },
  { key: 'cityBusiness', histKey: 'business', label: '营商环境', emoji: '🏦' },
] as const;

function toneColor(v: number) {
  return v >= 70 ? '#52C879' : v >= 40 ? '#F5C97A' : '#E8756A';
}

function citizenTags(values: number[]): Array<{ text: string; color: string; bg: string }> {
  const tags: Array<{ text: string; color: string; bg: string }> = [];
  if (values[1] >= 75) tags.push({ text: '安居乐业', color: '#2A7A3B', bg: '#F0FFF4' });
  if (values[0] >= 75) tags.push({ text: '商机涌动', color: '#1D5FA8', bg: '#EAF2FC' });
  if (values[2] >= 75) tags.push({ text: '绿水青山', color: '#2A7A3B', bg: '#F0FFF4' });
  if (values[3] >= 75) tags.push({ text: '宾至如归', color: '#1D5FA8', bg: '#EAF2FC' });
  if (values.some(v => v < 40)) tags.push({ text: '诉求待办', color: '#A62121', bg: '#FFF5F5' });
  if (values.every(v => v >= 60)) tags.push({ text: '口碑载道', color: '#A67C1B', bg: '#FBF3DF' });
  return tags.slice(0, 6);
}

export default function SatisfactionPage() {
  const router = useRouter();
  const { save } = useGame();

  const values = useMemo(
    () => DIMENSIONS.map(d => (save as any)?.[d.key] ?? 0),
    [save],
  );

  const index = useMemo(() => {
    const w = [0.3, 0.35, 0.2, 0.15];
    const sum = values.reduce((acc, v, i) => acc + v * w[i], 0);
    return Math.round(sum);
  }, [values]);

  const history = save?.governanceHistory ?? [];
  const trends = useMemo(
    () => DIMENSIONS.map((d, i) => buildTrend(d.histKey, values[i], history, i * 31 + 7)),
    [values, history],
  );
  const hasRealHistory = trends.some(t => t.real);

  if (!save) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: C.textMuted }}>暂无存档数据</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" backgroundColor={C.navy} />

      <View style={{
        backgroundColor: C.navy,
        paddingTop: 52, paddingBottom: 16, paddingHorizontal: 16,
        borderBottomWidth: 3, borderBottomColor: C.gold,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={{ color: '#A8BDD6', fontSize: F.lg, fontWeight: F.bold }}>‹ 返回</Text>
          </Pressable>
          <View style={{ alignItems: 'flex-end', gap: 3 }}>
            <SealBadge label="市民口碑" tone="gold" />
            <DossierCode code={`民调〔${Math.floor(2020 + (save?.gameDays ?? 0) / 360)}〕${String(save?.gameDays ?? 0).padStart(3, '0')}号`} level="内部" dark />
          </View>
        </View>
        <Text style={{ color: '#F0F4FA', fontSize: F.h2, fontWeight: F.black, marginTop: 10, letterSpacing: F.wide }}>
          市民满意度仪表盘
        </Text>
        <Text style={{ color: '#7A9AB8', fontSize: F.sm, marginTop: 2 }}>
          {gameDaysToDate(save.gameDays)} · 定期走访汇总
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* 综合指数卡 */}
        <View style={{
          backgroundColor: C.card, borderRadius: R.md, padding: 16,
          ...SHADOW.sm, borderWidth: 1, borderColor: C.border,
          alignItems: 'center',
        }}>
          <Text style={{ fontSize: F.sm, color: C.textMuted, letterSpacing: F.wide, marginBottom: 6 }}>综合满意度指数</Text>
          <Text style={{
            fontSize: 46, fontWeight: F.black, color: toneColor(index),
            fontVariant: ['tabular-nums'], lineHeight: 52,
          }}>{index}</Text>
          <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 2 }}>加权：GDP 30% · 民生 35% · 生态 20% · 营商 15%</Text>
          <View style={{ width: '100%', marginTop: 12 }}>
            <TickScale value={index} color={toneColor(index)} ticks={12} />
          </View>
          <View style={{ marginTop: 10 }}>
            <SealBadge
              label={index >= 80 ? '深得民心' : index >= 60 ? '口碑良好' : index >= 40 ? '尚需努力' : '怨声载道'}
              tone={index >= 60 ? 'success' : index >= 40 ? 'gold' : 'primary'}
            />
          </View>
        </View>

        {/* 四维度雷达 + 趋势 */}
        <SectionHeader label="四维度详情" subtitle={hasRealHistory ? "雷达图 + 真实月度采样走势" : "雷达图 + 近6期走势"} />
        <View style={{
          backgroundColor: C.card, borderRadius: R.md, padding: 14,
          ...SHADOW.xs, borderWidth: 1, borderColor: C.border,
        }}>
          <MiniRadarChart
            items={DIMENSIONS.map((d, i) => ({ label: d.label, value: values[i], color: toneColor(values[i]) }))}
            size={150}
            fillColor={alpha(toneColor(index), 0.16)}
            strokeColor={toneColor(index)}
            dark={false}
          />
          <HairlineRule />
          {DIMENSIONS.map((d, i) => (
            <View key={d.key} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: F.sm, color: C.textSub }}>{d.emoji} {d.label}</Text>
                <Text style={{ fontSize: F.sm, fontWeight: F.bold, color: toneColor(values[i]), fontVariant: ['tabular-nums'] }}>
                  {values[i]}
                </Text>
              </View>
              <MetricTrend
                data={trends[i].points.map(t => t.value)}
                labels={trends[i].points.map(t => t.label)}
                color={toneColor(values[i])}
                width={260}
                height={42}
              />
            </View>
          ))}
        </View>

        {/* 市民热线条目 */}
        <SectionHeader label="民情热榜" subtitle="按维度优先级生成" />
        <View style={{
          backgroundColor: C.card, borderRadius: R.md, padding: 13,
          ...SHADOW.xs, borderWidth: 1, borderColor: C.border,
        }}>
          {(() => {
            const notes: Record<string, string[]> = {
              cityGdp: ['就业岗位稳步增加', '招商引资需持续发力', '产业链条待完善'],
              cityLivelihood: ['教育医疗覆盖扩大', '社区服务满意度提升', '保障房供给仍偏紧'],
              cityEcology: ['空气质量总体稳定', '绿化覆盖率持续提升', '排污治理需加强'],
              cityBusiness: ['政务审批效率改善', '市场活力有待释放', '营商环境仍需优化'],
            };
            const sorted = [...DIMENSIONS].sort((a, b) =>
              ((save as any)?.[a.key] ?? 0) - ((save as any)?.[b.key] ?? 0));
            return sorted.map((d, idx) => {
              const v = (save as any)?.[d.key] ?? 0;
              const tone = toneColor(v);
              const options = notes[d.key];
              const note = options[v >= 70 ? 0 : v >= 45 ? 1 : 2];
              return (
                <View key={d.key} style={{
                  flexDirection: 'row', alignItems: 'center', gap: 9,
                  paddingVertical: 8,
                  borderTopWidth: idx > 0 ? 1 : 0, borderTopColor: C.divider,
                }}>
                  <View style={{
                    width: 20, height: 20, borderRadius: 10,
                    backgroundColor: alpha(tone, 0.14),
                    alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Text style={{ fontSize: F.xs, fontWeight: F.black, color: tone }}>{idx + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: F.base, fontWeight: F.bold, color: C.text }}>
                      {d.emoji} {d.label} · {note}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                      <View style={{ flex: 1, height: 4, backgroundColor: C.bgDeep, borderRadius: 2, overflow: 'hidden' }}>
                        <View style={{ width: `${Math.max(0, Math.min(100, v))}%`, height: '100%', backgroundColor: tone }} />
                      </View>
                      <Text style={{ fontSize: F.xs, color: idx === 0 ? C.primary : C.textMuted, fontWeight: idx === 0 ? F.bold : F.normal }}>
                        {idx === 0 ? '重点督办' : idx === 1 ? '持续关注' : '保持巩固'}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: F.md, fontWeight: F.black, color: tone, fontVariant: ['tabular-nums'] }}>{v}</Text>
                </View>
              );
            });
          })()}
          <HairlineRule />
          <Text style={{ fontSize: F.xs, color: C.textMuted, lineHeight: 15 }}>
            排序依据：当前得分由低到高，得分最低项为下一阶段重点督办方向。
          </Text>
        </View>

        {/* 市民评价标签 */}
        <SectionHeader label="市民评价" subtitle="走访收集的口碑标签" />
        <View style={{
          backgroundColor: C.card, borderRadius: R.md, padding: 13,
          ...SHADOW.xs, borderWidth: 1, borderColor: C.border,
        }}>
          {citizenTags(values).length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {citizenTags(values).map((t, i) => (
                <View key={i} style={{
                  backgroundColor: t.bg, borderRadius: R.full,
                  paddingHorizontal: 12, paddingVertical: 7,
                  borderWidth: 1, borderColor: alpha(t.color, 0.35),
                }}>
                  <Text style={{ fontSize: F.base, fontWeight: F.bold, color: t.color }}>{t.text}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={{ fontSize: F.base, color: C.textMuted, lineHeight: 18 }}>
              各项指数处于 40~75 区间，市民评价总体平稳。提升民生满意与 GDP 指数至 75 以上可解锁更多口碑标签。
            </Text>
          )}
          <HairlineRule />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {[
              { label: '达标维度', value: `${values.filter(v => v >= 70).length} / 4`, color: C.success },
              { label: '预警维度', value: `${values.filter(v => v < 40).length} / 4`, color: C.primary },
              { label: '民调期数', value: `${history.length} 期`, color: C.navy },
            ].map(s => (
              <View key={s.label} style={{
                flex: 1, backgroundColor: C.cardMuted, borderRadius: R.xs,
                borderWidth: 1, borderColor: C.border, paddingVertical: 8, alignItems: 'center',
              }}>
                <Text style={{ fontSize: F.sm, color: C.textMuted }}>{s.label}</Text>
                <Text style={{ fontSize: F.lg, fontWeight: F.black, color: s.color, marginTop: 3, fontVariant: ['tabular-nums'] }}>{s.value}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={{ marginTop: 12 }}>
          <SealBadge label={hasRealHistory ? "数据来源：月度实绩采样" : "数据来源：市民走访"} tone="navy" />
        </View>
      </ScrollView>
    </View>
  );
}
