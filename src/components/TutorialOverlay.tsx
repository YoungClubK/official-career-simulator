// 新手引导浮层组件
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { GUIDE_STEPS, useTutorial } from '@/ctx/TutorialContext';

export default function TutorialOverlay() {
  const { progress, isTutorialVisible, completeStep, skipAll } = useTutorial();

  if (!isTutorialVisible || !progress) return null;

  const completedCount = GUIDE_STEPS.filter(s => !!progress[
    s.stepKey === 'step_advance_time' ? 'stepAdvanceTime' :
    s.stepKey === 'step_view_dept'    ? 'stepViewDept'    :
    s.stepKey === 'step_handle_event' ? 'stepHandleEvent' :
    s.stepKey === 'step_appoint_sub'  ? 'stepAppointSub'  :
    s.stepKey === 'step_boss_task'    ? 'stepBossTask'     :
    'stepViewFamily'
  ]).length;

  const isStepDone = (key: string): boolean => {
    const map: Record<string, keyof typeof progress> = {
      step_advance_time: 'stepAdvanceTime',
      step_view_dept:    'stepViewDept',
      step_handle_event: 'stepHandleEvent',
      step_appoint_sub:  'stepAppointSub',
      step_boss_task:    'stepBossTask',
      step_view_family:  'stepViewFamily',
    };
    return !!progress[map[key]];
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(300)}
      exiting={FadeOut.duration(200)}
      style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1, borderTopColor: '#E0E0E0',
        borderTopLeftRadius: 16, borderTopRightRadius: 16,
        shadowColor: '#000', shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.08, shadowRadius: 8,
        elevation: 10, zIndex: 999, maxHeight: 340,
      }}
    >
      {/* 顶部标题栏 */}
      <View style={{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10,
        borderBottomWidth: 1, borderBottomColor: '#F0F0ED',
      }}>
        <View>
          <Text style={{ fontSize: 15, fontWeight: '700', color: '#1A1A1A' }}>新手引导</Text>
          <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
            已完成 {completedCount}/{GUIDE_STEPS.length} 项
          </Text>
        </View>
        <Pressable
          onPress={skipAll}
          style={{ paddingHorizontal: 12, paddingVertical: 6,
            borderWidth: 1, borderColor: '#A62121', borderRadius: 4 }}
        >
          <Text style={{ fontSize: 12, color: '#A62121', fontWeight: '600' }}>跳过全部引导</Text>
        </Pressable>
      </View>

      {/* 进度条 */}
      <View style={{ height: 3, backgroundColor: '#F0F0ED', marginHorizontal: 16, marginTop: 10, borderRadius: 2 }}>
        <View style={{
          height: 3, borderRadius: 2, backgroundColor: '#A62121',
          width: `${(completedCount / GUIDE_STEPS.length) * 100}%`,
        }} />
      </View>

      {/* 步骤列表 */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 14, gap: 8, flexDirection: 'row' }}
      >
        {GUIDE_STEPS.map((step, idx) => {
          const done = isStepDone(step.stepKey);
          return (
            <Pressable
              key={step.stepKey}
              onPress={() => { if (!done) void completeStep(step.stepKey); }}
              style={{
                width: 130, borderRadius: 8,
                borderWidth: 1,
                borderColor: done ? '#A62121' : '#D9D9D9',
                backgroundColor: done ? '#FFF5F5' : '#FAFAF8',
                padding: 10, alignItems: 'center',
              }}
            >
              <View style={{
                width: 32, height: 32, borderRadius: 16,
                backgroundColor: done ? '#A62121' : '#EFEFED',
                alignItems: 'center', justifyContent: 'center', marginBottom: 6,
              }}>
                {done
                  ? <Text style={{ fontSize: 16, color: '#FFF' }}>✓</Text>
                  : <Text style={{ fontSize: 18 }}>{step.icon}</Text>
                }
              </View>
              <Text style={{
                fontSize: 13, fontWeight: '700',
                color: done ? '#A62121' : '#1A1A1A', marginBottom: 3,
              }}>
                {idx + 1}. {step.label}
              </Text>
              <Text style={{ fontSize: 10, color: '#888', textAlign: 'center', lineHeight: 14 }}>
                {step.desc}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}
