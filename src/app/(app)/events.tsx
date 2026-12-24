// 突发事件页面

import { useFocusEffect, useRouter } from 'expo-router';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { DossierCode, SealBadge } from '@/components/DetailDecor';
import { C, F } from '@/lib/ds';
import { gameDaysToDate } from '@/types/game';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { saveEventRecord } from '@/db/gameApi';
import { getChainEvent, getMajorCrisisEvent, getRandomEventFiltered } from '@/lib/eventTemplates';
import type { EventChoice, EventTemplate } from '@/types/game';

const EVENT_TYPE_LABEL: Record<string, string> = {
  disaster: '自然灾害',
  corruption: '廉洁风险',
  opinion: '舆情危机',
  economic: '经济事件',
  security: '治安事件',
};

const EVENT_TYPE_COLOR: Record<string, string> = {
  disaster: '#A62121',
  corruption: '#6a1a6a',
  opinion: '#8B4513',
  economic: '#2a7a3b',
  security: '#1D2D44',
};

const RISK_TAG_CONFIG = {
  low:  { label: '低风险',   color: '#2A7A3B', bg: '#EDF7F0' },
  high: { label: '⚠ 高风险', color: '#A62121', bg: '#FDF0F0' },
  best: { label: '★ 最优解', color: '#9B7340', bg: '#FDF6ED' },
};

function ChangeTag({ value, label }: { value: number; label: string }) {
  if (value === 0) return null;
  const isPos = value > 0;
  const color = isPos ? '#2A7A3B' : '#A62121';
  return (
    <View style={{ borderWidth: 1, borderColor: color, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: isPos ? '#EDF7F0' : '#FDF0F0' }}>
      <Text style={{ fontSize: 10, color, fontVariant: ['tabular-nums'], fontWeight: '700' }}>
        {label} {value > 0 ? `+${value}` : value}
      </Text>
    </View>
  );
}

function RiskTagBadge({ tag }: { tag?: 'low' | 'high' | 'best' }) {
  if (!tag) return null;
  const cfg = RISK_TAG_CONFIG[tag];
  return (
    <View style={{ backgroundColor: cfg.bg, borderWidth: 1, borderColor: cfg.color, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2 }}>
      <Text style={{ fontSize: 10, color: cfg.color, fontWeight: '700' }}>{cfg.label}</Text>
    </View>
  );
}

export default function EventsScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();
  const [currentEvent, setCurrentEvent] = useState<EventTemplate | null>(null);
  const [resolvedChoice, setResolvedChoice] = useState<EventChoice | null>(null);
  const [resolved, setResolved] = useState(false);
  // 链式事件待触发的chainNext
  const [pendingChainNext, setPendingChainNext] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (save?.isEventPending) {
        setCurrentEvent(getRandomEventFiltered(save.rankLevel ?? 1, save.cityName ?? ''));
        setResolved(false);
        setResolvedChoice(null);
        setPendingChainNext(null);
      }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [save?.isEventPending])
  );

  const handleGenerateEvent = () => {
    const rankLevel = save?.rankLevel ?? 1;
    // rank8+ 有20%概率触发重大危机事件
    if (rankLevel >= 8 && Math.random() < 0.2) {
      setCurrentEvent(getMajorCrisisEvent(rankLevel));
    } else {
      setCurrentEvent(getRandomEventFiltered(rankLevel, save?.cityName ?? ''));
    }
    setResolved(false);
    setResolvedChoice(null);
    setPendingChainNext(null);
  };

  const handleChoice = async (choice: EventChoice, choiceIndex: number) => {
    if (!save || !currentEvent) return;

    await updateGameSave({
      meritPoints: save.meritPoints + choice.meritChange,
      moralValue: Math.max(0, Math.min(100, save.moralValue + choice.moralChange)),
      cityGdp: Math.max(0, Math.min(100, save.cityGdp + choice.gdpChange)),
      cityLivelihood: Math.max(0, Math.min(100, save.cityLivelihood + choice.livelihoodChange)),
      cityEcology: Math.max(0, Math.min(100, save.cityEcology + choice.ecologyChange)),
      cityBusiness: Math.max(0, Math.min(100, save.cityBusiness + choice.businessChange)),
      isEventPending: false,
    });

    setResolvedChoice(choice);
    setResolved(true);
    if (currentEvent.chainNext) {
      setPendingChainNext(currentEvent.chainNext);
    }

    try {
      const { supabase } = await import('@/client/supabase');
      const { data: userData } = await supabase.auth.getUser();
      await saveEventRecord({
        saveId: save.id,
        userId: userData?.user?.id ?? '',
        eventType: currentEvent.type,
        title: currentEvent.title,
        description: currentEvent.description,
        choiceIndex,
        choiceText: choice.text,
        meritChange: choice.meritChange,
        moralChange: choice.moralChange,
        gdpChange: choice.gdpChange,
        livelihoodChange: choice.livelihoodChange,
        ecologyChange: choice.ecologyChange,
        businessChange: choice.businessChange,
        gameDay: save.gameDays,
      });
    } catch (_) {
      // 记录失败不影响主流程
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <ArchiveHeader
        eyebrow="EVENTS"
        title="突发事件处置"
        subtitle={`${save?.rankName ?? ''} · ${save?.cityName ?? ''} · ${gameDaysToDate(save?.gameDays ?? 0)}`}
        code={`应档〔${Math.floor(2020 + (save?.gameDays ?? 0) / 360)}〕${String((save?.eventsThisYear ?? 0) + (resolved ? 1 : 0)).padStart(3, '0')}号`}
        level={currentEvent ? '机要' : '内部'}
        seal={resolved ? '已处置' : '应急督办'}
        watermark="应急"
        onBack={() => router.back()}
        right={
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>本年事件</Text>
            <Text style={{ color: '#F0F4FA', fontSize: F.md, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{save?.eventsThisYear ?? 0} 起</Text>
          </View>
        }
      />

      <ScrollView contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>
        <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 12, marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: F.sm, color: C.navy, fontWeight: F.bold, letterSpacing: F.wider }}>应急档案摘要</Text>
            <SealBadge label={currentEvent ? EVENT_TYPE_LABEL[currentEvent.type] ?? '突发事件' : '常态值守'} tone={currentEvent ? 'primary' : 'success'} />
          </View>
          <DossierCode code={`急报〔第${save?.gameDays ?? 0}天〕`} level={currentEvent ? '机要' : '公开'} />
          <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 6, lineHeight: 15 }}>
            {currentEvent ? `事件类别 ${EVENT_TYPE_LABEL[currentEvent.type] ?? currentEvent.type} · 请审慎选择处置方案，结果同步归档至政务日历` : '当前无待处置事件，可主动模拟应急推演或推进时间等待新事件'}
          </Text>
        </View>
        {!currentEvent && (
          <View style={{ alignItems: 'center', marginTop: 80 }}>
            <Text style={{ fontSize: 16, color: '#888', marginBottom: 8 }}>当前无待处置事件</Text>
            <Text style={{ fontSize: 12, color: '#aaa', marginBottom: 24, textAlign: 'center' }}>
              推进时间后可能触发突发事件{'\n'}也可手动模拟一个突发事件
            </Text>
            <Pressable
              onPress={handleGenerateEvent}
              style={{ backgroundColor: '#1D2D44', paddingHorizontal: 24, paddingVertical: 12 }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14, letterSpacing: 1 }}>模拟突发事件</Text>
            </Pressable>
          </View>
        )}

        {currentEvent && !resolved && (
          <View>
            {/* 事件卡片 */}
            <View style={{
              backgroundColor: '#fff',
              borderWidth: 1,
              borderColor: currentEvent.isMajorCrisis ? '#A62121' : (EVENT_TYPE_COLOR[currentEvent.type] ?? '#D9D9D9'),
              borderTopWidth: 3,
              padding: 16,
              marginBottom: 16,
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <View style={{
                  borderWidth: 1,
                  borderColor: EVENT_TYPE_COLOR[currentEvent.type] ?? '#D9D9D9',
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                }}>
                  <Text style={{ fontSize: 10, color: EVENT_TYPE_COLOR[currentEvent.type], fontWeight: '700' }}>
                    {EVENT_TYPE_LABEL[currentEvent.type] ?? currentEvent.type}
                  </Text>
                </View>
                {currentEvent.isMajorCrisis ? (
                  <View style={{ backgroundColor: '#A62121', paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ fontSize: 10, color: '#fff', fontWeight: '800', letterSpacing: 1 }}>重大危机</Text>
                  </View>
                ) : (
                  <View style={{ borderWidth: 1, borderColor: '#D9D9D9', paddingHorizontal: 6, paddingVertical: 2 }}>
                    <Text style={{ fontSize: 10, color: '#595959' }}>紧急事件</Text>
                  </View>
                )}
              </View>

              <Text style={{ fontSize: 16, fontWeight: '800', color: '#262626', marginBottom: 10, letterSpacing: 0.3 }}>
                {currentEvent.title}
              </Text>
              <Text style={{ fontSize: 13, color: '#595959', lineHeight: 20 }}>
                {currentEvent.description}
              </Text>
            </View>

            {/* 风险说明行 */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              {(['best', 'low', 'high'] as const).map(tag => (
                <RiskTagBadge key={tag} tag={tag} />
              ))}
            </View>

            {/* 选项标题 */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <View style={{ width: 2, height: 12, backgroundColor: '#1D2D44' }} />
              <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>请选择处置方案</Text>
            </View>

            {currentEvent.choices.map((choice, idx) => {
              const leftColor = choice.riskTag === 'best' ? '#C49A6C' : choice.riskTag === 'high' ? '#A62121' : '#2A7A3B';
              return (
              <Pressable
                key={idx}
                onPress={() => handleChoice(choice, idx)}
                style={{
                  backgroundColor: '#fff',
                  borderWidth: 1,
                  borderColor: '#D9D9D9',
                  borderLeftWidth: 3,
                  borderLeftColor: leftColor,
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                  <Text style={{ fontSize: 14, fontWeight: '800', color: '#1D2D44', minWidth: 22 }}>
                    {String.fromCharCode(65 + idx)}.
                  </Text>
                  <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: '#262626', lineHeight: 20 }}>
                    {choice.text}
                  </Text>
                  {choice.riskTag && <RiskTagBadge tag={choice.riskTag} />}
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingLeft: 30 }}>
                  <ChangeTag value={choice.meritChange} label="政绩" />
                  <ChangeTag value={choice.moralChange} label="道德" />
                  <ChangeTag value={choice.gdpChange} label="GDP" />
                  <ChangeTag value={choice.livelihoodChange} label="民生" />
                  <ChangeTag value={choice.ecologyChange} label="生态" />
                  <ChangeTag value={choice.businessChange} label="营商" />
                  {(choice.securityChange ?? 0) !== 0 && <ChangeTag value={choice.securityChange!} label="治安" />}
                  {(choice.bossFavorChange ?? 0) !== 0 && <ChangeTag value={choice.bossFavorChange!} label="上司" />}
                </View>
              </Pressable>
              );
            })}
          </View>
        )}

        {currentEvent && resolved && resolvedChoice && (
          <View>
            {/* 事件标题回顾 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', borderLeftWidth: 3, borderLeftColor: '#1D2D44', padding: 14, marginBottom: 12 }}>
              <Text style={{ fontSize: 11, color: '#888', marginBottom: 4 }}>已处置事件：{currentEvent.title}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#262626', flex: 1 }}>
                  {resolvedChoice.text}
                </Text>
                {resolvedChoice.riskTag && <RiskTagBadge tag={resolvedChoice.riskTag} />}
              </View>
            </View>

            {/* 结果展示 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#2A7A3B', borderTopWidth: 3, borderTopColor: '#2A7A3B', padding: 16, marginBottom: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 }}>
                <View style={{ width: 2, height: 12, backgroundColor: '#2A7A3B' }} />
                <Text style={{ fontSize: 10, color: '#2A7A3B', fontWeight: '700', letterSpacing: 2 }}>处置结果</Text>
              </View>
              <Text style={{ fontSize: 13, color: '#595959', lineHeight: 20, marginBottom: 14 }}>
                {resolvedChoice.description}
              </Text>
              <Text style={{ fontSize: 10, color: '#888', marginBottom: 6, letterSpacing: 1 }}>城市指标变化</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
                <ChangeTag value={resolvedChoice.gdpChange} label="GDP" />
                <ChangeTag value={resolvedChoice.livelihoodChange} label="民生" />
                <ChangeTag value={resolvedChoice.ecologyChange} label="生态" />
                <ChangeTag value={resolvedChoice.businessChange} label="营商" />
                {(resolvedChoice.securityChange ?? 0) !== 0 && <ChangeTag value={resolvedChoice.securityChange!} label="治安" />}
              </View>
              <Text style={{ fontSize: 10, color: '#888', marginBottom: 6, letterSpacing: 1 }}>个人属性变化</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                <ChangeTag value={resolvedChoice.meritChange} label="政绩" />
                <ChangeTag value={resolvedChoice.moralChange} label="道德" />
                {(resolvedChoice.bossFavorChange ?? 0) !== 0 && <ChangeTag value={resolvedChoice.bossFavorChange!} label="上司好感" />}
              </View>
            </View>

            {/* 处置完成 - 返回主界面 */}
            {pendingChainNext && (
              <Pressable
                onPress={() => {
                  const chainEvent = getChainEvent(pendingChainNext);
                  if (chainEvent) {
                    setCurrentEvent(chainEvent);
                    setResolved(false);
                    setResolvedChoice(null);
                    setPendingChainNext(null);
                  }
                }}
                style={{ paddingVertical: 12, alignItems: 'center', backgroundColor: '#A62121', marginBottom: 8 }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14, letterSpacing: 2 }}>⚠ 收到后续事件通报</Text>
              </Pressable>
            )}
            <Pressable
              onPress={() => {
                if (router.canGoBack()) {
                  router.back();
                } else {
                  router.replace('/(app)/home');
                }
              }}
              style={{ paddingVertical: 14, alignItems: 'center', backgroundColor: '#1D2D44' }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, letterSpacing: 2 }}>收到，继续工作</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}
