// 民生详情页面

import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { BenchmarkBar, DossierCode, HairlineRule } from '@/components/DetailDecor';
import { doWelfareAction, getWelfareHistory, type WelfareRecord } from '@/db/gameApi';
import { C, F, SHADOW } from '@/lib/ds';
import { gameDaysToDate } from '@/types/game';

interface WelfareOption {
  type: 'welfare' | 'education' | 'healthcare' | 'housing';
  label: string;
  icon: string;
  desc: string;
  costMerit: number;
  costFund: number;
  effectValue: number;
  field: 'residentIncome' | 'eduLevel' | 'healthcareRate' | 'housingRate';
}

const WELFARE_OPTIONS: WelfareOption[] = [
  { type: 'welfare',    label: '发放居民补贴',   icon: '💰', desc: '向全市居民发放生活补贴，提升收入水平',         costMerit: 20, costFund: 30,  effectValue: 5,  field: 'residentIncome' },
  { type: 'education',  label: '增加教育投入',   icon: '📚', desc: '加大教育财政投入，提升学校办学条件',           costMerit: 15, costFund: 20,  effectValue: 5,  field: 'eduLevel' },
  { type: 'healthcare', label: '改善医疗覆盖',   icon: '🏥', desc: '扩大基础医疗保险覆盖范围，提升就医可及性',     costMerit: 15, costFund: 20,  effectValue: 5,  field: 'healthcareRate' },
  { type: 'housing',    label: '推进保障房建设', icon: '🏘️', desc: '加快保障性住房建设，解决中低收入群众住房问题', costMerit: 25, costFund: 50,  effectValue: 5,  field: 'housingRate' },
];

// 四维贡献权重
const DIM_WEIGHTS = [
  { key: 'residentIncome', label: '居民收入', weight: 30, color: '#1D2D44', tip: '直接反映百姓生活质量，权重最高' },
  { key: 'healthcareRate', label: '医疗覆盖', weight: 28, color: '#A62121', tip: '关系居民健康保障，影响人口增长' },
  { key: 'eduLevel',       label: '教育水平', weight: 22, color: '#2a7a3b', tip: '影响城市人才吸引力与营商环境' },
  { key: 'housingRate',    label: '住房保障', weight: 20, color: '#7a5c2a', tip: '保障房建设影响人口流入与社会稳定' },
];

const WELFARE_TYPE_LABEL: Record<string, string> = {
  welfare: '发放补贴', education: '教育投入', healthcare: '医疗覆盖', housing: '保障房',
};

function calcPopulation(rankLevel: number, livelihood: number): number {
  const baseByLevel: Record<number, number> = {
    1: 8000, 2: 12000, 3: 20000, 4: 80000,
    5: 150000, 6: 200000, 7: 500000, 8: 800000,
    9: 1200000, 10: 5000000, 11: 8000000, 12: 0, 13: 0,
  };
  const base = baseByLevel[rankLevel] ?? 50000;
  return Math.round(base * (0.8 + livelihood / 100 * 0.4));
}

function formatPop(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`;
  return `${n}`;
}

function formatFund(n: number): string {
  return `${n}万`;
}

function MiniBar({ value, color }: { value: number; color: string }) {
  return (
    <View style={{ height: 6, backgroundColor: '#e8e8e6', flex: 1 }}>
      <View style={{ height: 6, width: `${Math.min(100, value)}%`, backgroundColor: color }} />
    </View>
  );
}

function WeightBar({ weight, color }: { weight: number; color: string }) {
  return (
    <View style={{ height: 4, backgroundColor: '#EDEBE6', flex: 1 }}>
      <View style={{ height: 4, width: `${weight}%`, backgroundColor: color }} />
    </View>
  );
}

export default function LivelihoodPage() {
  const router = useRouter();
  const { save, refreshSave, spendFund } = useGame();
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [actionSuccess, setActionSuccess] = useState(false);
  const [history, setHistory] = useState<WelfareRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useFocusEffect(useCallback(() => {
    setActionMsg('');
    setActionSuccess(false);
    if (save) {
      getWelfareHistory(save.id, 5).then(setHistory);
    }
  }, [save?.id])
);

  if (!save) return null;

  const population = calcPopulation(save.rankLevel, save.cityLivelihood);

  // 民心综合得分（四维加权）
  const compositeScore = Math.round(
    save.residentIncome * 0.30 +
    save.healthcareRate * 0.28 +
    save.eduLevel * 0.22 +
    save.housingRate * 0.20
  );

  const handleAction = async (opt: WelfareOption) => {
    if (save.meritPoints < opt.costMerit) {
      setActionMsg(`政绩值不足，需 ${opt.costMerit} 点（当前 ${save.meritPoints.toFixed(0)} 点）`);
      setActionSuccess(false);
      return;
    }
    if (save.fundBalance < opt.costFund) {
      setActionMsg(`资金余额不足，需 ${formatFund(opt.costFund)}（当前 ${formatFund(save.fundBalance)}）`);
      setActionSuccess(false);
      return;
    }
    setLoading(true);
    setActionMsg('');
    const ok = await doWelfareAction(save.id, save.userId, opt.type, opt.costMerit, opt.effectValue, save.gameDays, opt.costFund);
    if (ok) {
      const newVal = Math.min(100, (save[opt.field] as number) + opt.effectValue);
      const fieldMap: Record<string, Partial<typeof save>> = {
        residentIncome: { residentIncome: newVal },
        eduLevel:       { eduLevel: newVal },
        healthcareRate: { healthcareRate: newVal },
        housingRate:    { housingRate: newVal },
      };
      await spendFund(opt.costFund, `民生支出 · ${opt.label}`, {
        meritPoints: Math.max(0, save.meritPoints - opt.costMerit),
        cityLivelihood: Math.min(100, save.cityLivelihood + 1),
        ...fieldMap[opt.field],
      });
      await refreshSave();
      const fieldLabel: Record<string, string> = {
        residentIncome: '居民收入', eduLevel: '教育水平',
        healthcareRate: '医疗覆盖率', housingRate: '住房保障率',
      };
      setActionMsg(`✓ ${opt.label}已执行 · ${fieldLabel[opt.field]} +${opt.effectValue} · 消耗资金 ${formatFund(opt.costFund)}`);
      setActionSuccess(true);
      getWelfareHistory(save.id, 5).then(setHistory);
    } else {
      setActionMsg('操作失败，请重试');
      setActionSuccess(false);
    }
    setLoading(false);
  };

  const indicators = [
    { label: '居民收入水平', value: save.residentIncome,  color: '#1D2D44' },
    { label: '教育水平',     value: save.eduLevel,        color: '#2a7a3b' },
    { label: '医疗覆盖率',   value: save.healthcareRate,  color: '#A62121' },
    { label: '住房保障率',   value: save.housingRate,     color: '#7a5c2a' },
  ];

  const scoreColor = compositeScore >= 70 ? '#2a7a3b' : compositeScore >= 45 ? '#e67e22' : '#A62121';
  const scoreLabel = compositeScore >= 70 ? '民心向背：良好' : compositeScore >= 45 ? '民心向背：一般' : '民心向背：较差';

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <ArchiveHeader
        eyebrow="LIVELIHOOD BUREAU"
        title="民生详情"
        subtitle={`${save.rankName} · ${save.cityName} · ${gameDaysToDate(save.gameDays)}`}
        code={`民档〔${Math.floor(2020 + save.gameDays / 360)}〕${String(compositeScore).padStart(3, '0')}号`}
        level="公开"
        seal="民心档案"
        watermark="民生"
        onBack={() => router.back()}
        right={
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>民心综合得分</Text>
            <Text style={{ color: '#7EFF9A', fontSize: F.md, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{compositeScore} 分</Text>
          </View>
        }
      />

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 14 }}>

        {/* 城市人口 + 民心综合分 */}
        <View style={{ backgroundColor: '#1D2D44', padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>城市常住人口</Text>
            <Text style={{ color: '#fff', fontSize: 26, fontWeight: '700', marginTop: 4, fontVariant: ['tabular-nums'] }}>
              {formatPop(population)} <Text style={{ fontSize: 13, fontWeight: '400' }}>人</Text>
            </Text>
            <Text style={{ color: '#a0b4cc', fontSize: 11, marginTop: 4 }}>民生指数 {save.cityLivelihood.toFixed(0)}</Text>
          </View>
          <View style={{ alignItems: 'center', borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.15)', paddingLeft: 16 }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 1, marginBottom: 4 }}>民心综合得分</Text>
            <Text style={{ color: '#fff', fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{compositeScore}</Text>
            <Text style={{ fontSize: 10, color: scoreColor === '#2a7a3b' ? '#81c784' : scoreColor === '#e67e22' ? '#ffb74d' : '#ef9a9a', marginTop: 2 }}>{scoreLabel}</Text>
          </View>
        </View>

        {/* 四维民生指标 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
          <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 12 }}>民生核心指标</Text>
          {indicators.map(ind => (
            <View key={ind.label} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 12, color: '#333' }}>{ind.label}</Text>
                <Text style={{ fontSize: 12, color: ind.color, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{ind.value}</Text>
              </View>
              <MiniBar value={ind.value} color={ind.color} />
            </View>
          ))}
        </View>

        {/* 四维贡献权重说明 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
          <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 12 }}>民心综合分 · 四维贡献权重</Text>
          {DIM_WEIGHTS.map(d => (
            <View key={d.key} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 3 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 8, height: 8, backgroundColor: d.color }} />
                  <Text style={{ fontSize: 12, color: '#333', fontWeight: '600' }}>{d.label}</Text>
                </View>
                <Text style={{ fontSize: 11, color: d.color, fontWeight: '700' }}>{d.weight}%</Text>
              </View>
              <WeightBar weight={d.weight} color={d.color} />
              <Text style={{ fontSize: 10, color: '#aaa', marginTop: 2 }}>{d.tip}</Text>
            </View>
          ))}
        </View>

        {/* 民生档案细节 */}
        <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 14, ...SHADOW.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: F.sm, color: C.navy, fontWeight: F.bold, letterSpacing: F.wider }}>民生考核对照</Text>
            <Text style={{ fontSize: F.xs, color: scoreColor, fontWeight: F.bold }}>{scoreLabel}</Text>
          </View>
          <DossierCode code={`民评〔第${save.gameDays}天〕`} level="公开" />
          <HairlineRule />
          <BenchmarkBar value={compositeScore} target={70} color={C.navy} label="民心达标线（70 分）" />
          <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 6 }}>
            居民收入 30% · 医疗覆盖 28% · 教育水平 22% · 住房保障 20%
          </Text>
        </View>

        {/* 惠民操作区 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
          <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 10 }}>民生改善操作</Text>
          <View style={{ flexDirection: 'row', gap: 16, marginBottom: 12 }}>
            <Text style={{ fontSize: 11, color: '#555' }}>政绩：<Text style={{ color: '#1D2D44', fontWeight: '700' }}>{save.meritPoints.toFixed(0)}</Text></Text>
            <Text style={{ fontSize: 11, color: '#555' }}>资金：<Text style={{ color: '#2a7a3b', fontWeight: '700' }}>{formatFund(save.fundBalance)}</Text></Text>
          </View>
          {actionMsg ? (
            <View style={{ backgroundColor: actionSuccess ? '#f0faf3' : '#fff5f5', borderWidth: 1, borderColor: actionSuccess ? '#2a7a3b' : '#A62121', padding: 10, marginBottom: 10 }}>
              <Text style={{ fontSize: 12, color: actionSuccess ? '#2a7a3b' : '#A62121' }}>{actionMsg}</Text>
            </View>
          ) : null}
          <View style={{ gap: 10 }}>
            {WELFARE_OPTIONS.map(opt => (
              <Pressable
                key={opt.type}
                onPress={() => void handleAction(opt)}
                disabled={loading}
                style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#D1D1CF', padding: 12, backgroundColor: '#fafafa', gap: 12 }}
              >
                <Text style={{ fontSize: 22 }}>{opt.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#222' }}>{opt.label}</Text>
                  <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{opt.desc}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={{ fontSize: 11, color: '#A62121', fontWeight: '700' }}>-{opt.costMerit}政绩</Text>
                  <Text style={{ fontSize: 10, color: '#7a5c2a' }}>-{formatFund(opt.costFund)}资金</Text>
                  <Text style={{ fontSize: 11, color: '#2a7a3b' }}>+{opt.effectValue}点</Text>
                </View>
              </Pressable>
            ))}
          </View>
          {loading && <ActivityIndicator style={{ marginTop: 12 }} color="#1D3B5E" />}
        </View>

        {/* 惠民措施历史 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
          <Pressable
            onPress={() => setShowHistory(v => !v)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: showHistory ? 12 : 0 }}
          >
            <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2 }}>惠民措施历史记录</Text>
            <Text style={{ fontSize: 11, color: '#1D2D44' }}>{showHistory ? '收起' : `查看(${history.length})`}</Text>
          </Pressable>
          {showHistory && (
            history.length === 0 ? (
              <Text style={{ fontSize: 12, color: '#aaa', textAlign: 'center', paddingVertical: 12 }}>暂无惠民记录</Text>
            ) : (
              history.map((rec, i) => (
                <View key={rec.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: '#F0EEEA' }}>
                  <View>
                    <Text style={{ fontSize: 12, color: '#333', fontWeight: '600' }}>{WELFARE_TYPE_LABEL[rec.actionType] ?? rec.actionType}</Text>
                    <Text style={{ fontSize: 10, color: '#aaa', marginTop: 1 }}>第{rec.doneDay}天</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 1 }}>
                    <Text style={{ fontSize: 11, color: '#2a7a3b', fontWeight: '600' }}>效果 +{rec.effectValue}</Text>
                    <Text style={{ fontSize: 10, color: '#A62121' }}>消耗 {rec.costMerit}政绩</Text>
                    {rec.costFund > 0 && <Text style={{ fontSize: 10, color: '#7a5c2a' }}>{formatFund(rec.costFund)}资金</Text>}
                  </View>
                </View>
              ))
            )
          )}
        </View>

        {/* 民生与城市关系 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
          <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>民生与城市发展关系</Text>
          <Text style={{ fontSize: 12, color: '#555', lineHeight: 20 }}>
            · 居民收入提升将带动GDP增长速度加快{'\n'}
            · 教育水平影响营商环境中的人才吸引力{'\n'}
            · 医疗覆盖率提升可直接提高民生满意度{'\n'}
            · 住房保障率高将吸引更多外来人口定居{'\n'}
            · 城市人口增长与民生满意度直接挂钩
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
