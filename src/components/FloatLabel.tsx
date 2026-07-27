// 数值变动浮层动画组件
// 用法：<FloatLabel value="+50 政绩" color="#C82829" />
// 出现后自动向上飘动并淡出
import React, { useEffect } from 'react';
import { Text } from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle,
  withTiming, withSequence, runOnJS,
} from 'react-native-reanimated';

export interface FloatLabelProps {
  value: string;
  color?: string;
  onDone?: () => void;
}

export default function FloatLabel({ value, color = '#A62121', onDone }: FloatLabelProps) {
  const opacity = useSharedValue(1);
  const translateY = useSharedValue(0);

  useEffect(() => {
    translateY.value = withTiming(-36, { duration: 900 });
    opacity.value = withSequence(
      withTiming(1, { duration: 100 }),
      withTiming(0, { duration: 800 }, (finished) => {
        if (finished && onDone) runOnJS(onDone)();
      }),
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[{ position: 'absolute', alignSelf: 'center' }, style]}
      pointerEvents="none">
      <Text style={{
        fontSize: 15, fontWeight: '700', color,
        fontVariant: ['tabular-nums'],
        textShadowColor: 'rgba(0,0,0,0.08)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2,
      }}>
        {value}
      </Text>
    </Animated.View>
  );
}
