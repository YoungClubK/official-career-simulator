// 教学提示弹窗组件
import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInUp } from 'react-native-reanimated';
import { useTutorial } from '@/ctx/TutorialContext';

export default function TipModal() {
  const { activeTip, activeTipStep, nextTipStep, closeTip } = useTutorial();

  if (!activeTip) return null;

  const isLast = activeTipStep === activeTip.steps.length - 1;

  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      style={{
        position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.45)',
        alignItems: 'center', justifyContent: 'center', zIndex: 9999,
      }}
    >
      <Animated.View
        entering={SlideInUp.duration(250).springify()}
        style={{
          width: 300, backgroundColor: '#FFFFFF',
          borderRadius: 8, overflow: 'hidden',
          shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.15, shadowRadius: 12, elevation: 12,
        }}
      >
        {/* 红色顶栏 */}
        <View style={{ backgroundColor: '#A62121', paddingHorizontal: 16, paddingVertical: 12,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>
            📖 {activeTip.title}
          </Text>
          <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)' }}>
            {activeTipStep + 1}/{activeTip.steps.length}
          </Text>
        </View>

        {/* 步骤点指示器 */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 4, paddingTop: 12, paddingBottom: 4 }}>
          {activeTip.steps.map((_, i) => (
            <View key={i} style={{
              width: i === activeTipStep ? 18 : 6, height: 6, borderRadius: 3,
              backgroundColor: i === activeTipStep ? '#A62121' : '#D9D9D9',
            }} />
          ))}
        </View>

        {/* 步骤内容 */}
        <View style={{ paddingHorizontal: 18, paddingVertical: 14, minHeight: 72, justifyContent: 'center' }}>
          <Text style={{ fontSize: 14, color: '#1A1A1A', lineHeight: 22, textAlign: 'center' }}>
            {activeTip.steps[activeTipStep]}
          </Text>
        </View>

        {/* 操作按钮 */}
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#F0F0ED' }}>
          <Pressable
            onPress={closeTip}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 12,
              borderRightWidth: 1, borderRightColor: '#F0F0ED' }}
          >
            <Text style={{ fontSize: 13, color: '#888' }}>不再提示</Text>
          </Pressable>
          <Pressable
            onPress={nextTipStep}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 12 }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#A62121' }}>
              {isLast ? '知道了' : '下一步 →'}
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </Animated.View>
  );
}
