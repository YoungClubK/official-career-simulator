// 提示气泡组件
// 用法：在重要操作按钮旁放置 <TooltipBubble text="说明文字" />
// 用户点击 ❓ 图标触发气泡，再次点击或失焦关闭
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

interface Props {
  text: string;
  direction?: 'top' | 'bottom' | 'left' | 'right';
}

export default function TooltipBubble({ text, direction = 'top' }: Props) {
  const [visible, setVisible] = useState(false);

  const bubbleOffset: Record<string, object> = {
    top:    { bottom: '100%', left: '50%', transform: [{ translateX: '-50%' }], marginBottom: 6 },
    bottom: { top: '100%',   left: '50%', transform: [{ translateX: '-50%' }], marginTop: 6 },
    left:   { right: '100%', top: '50%',  transform: [{ translateY: '-50%' }], marginRight: 6 },
    right:  { left: '100%',  top: '50%',  transform: [{ translateY: '-50%' }], marginLeft: 6 },
  };

  return (
    <View style={{ position: 'relative' }}>
      <Pressable
        onPress={() => setVisible(v => !v)}
        style={{
          width: 18, height: 18, borderRadius: 9,
          backgroundColor: '#2B4A78', alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 10, color: '#FFFFFF', fontWeight: '700', lineHeight: 14 }}>?</Text>
      </Pressable>

      {visible && (
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(120)}
          style={[{
            position: 'absolute', zIndex: 9999,
            backgroundColor: '#1A1A1A', borderRadius: 6,
            paddingHorizontal: 10, paddingVertical: 7,
            maxWidth: 200, minWidth: 100,
            shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.18, shadowRadius: 6, elevation: 8,
          }, bubbleOffset[direction]]}
        >
          <Text style={{ fontSize: 11, color: '#FFFFFF', lineHeight: 16 }}>{text}</Text>
          {/* 关闭按钮 */}
          <Pressable
            onPress={() => setVisible(false)}
            style={{ position: 'absolute', top: 2, right: 4 }}
          >
            <Text style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)' }}>✕</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}
