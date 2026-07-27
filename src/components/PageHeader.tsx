/**
 * PageHeader — 统一页面标题栏
 * 消除各子页面重复的 View+StatusBar+返回按钮模板代码
 */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { C, F, S, HEADER } from '@/lib/ds';

interface PageHeaderProps {
  title: string;
  /** 副标题（可选） */
  subtitle?: string;
  /** 右侧自定义内容 */
  right?: React.ReactNode;
  /** 隐藏返回按钮（首页等顶层页面） */
  noBack?: boolean;
  /** 自定义返回行为 */
  onBack?: () => void;
  /** 覆盖背景色 */
  bgColor?: string;
}

// ── 返回按钮子组件（避免 function-style Pressable）────────────
function BackButton({ onPress }: { onPress: () => void }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={{
        opacity: pressed ? 0.6 : 1,
        marginRight: S.xs,
        width: 28, height: 28,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: F.xl, lineHeight: 22 }}>‹</Text>
    </Pressable>
  );
}

export const PageHeader = React.memo(function PageHeader({
  title,
  subtitle,
  right,
  noBack = false,
  onBack,
  bgColor = HEADER.bg,
}: PageHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) { onBack(); return; }
    router.back();
  };

  return (
    <>
      <StatusBar style="light" backgroundColor={bgColor} />
      <View style={{
        backgroundColor: bgColor,
        paddingTop: HEADER.paddingTop,
        paddingHorizontal: HEADER.paddingH,
        paddingBottom: HEADER.paddingB,
        flexDirection: 'row',
        alignItems: 'center',
        gap: S.sm,
        // 底部细线增加层次感
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.08)',
      }}>
        {/* 返回按钮 */}
        {!noBack && (
          <BackButton onPress={handleBack} />
        )}

        {/* 标题区 */}
        <View style={{ flex: 1 }}>
          {subtitle && (
            <Text style={{
              fontSize: F.xs,
              color: 'rgba(255,255,255,0.45)',
              letterSpacing: F.widest,
              marginBottom: 2,
              textTransform: 'uppercase',
            }}>{subtitle}</Text>
          )}
          <Text style={{
            fontSize: F.lg,
            fontWeight: F.bold,
            color: '#FFFFFF',
            letterSpacing: F.wide,
          }} numberOfLines={1}>{title}</Text>
        </View>

        {/* 右侧插槽 */}
        {right && (
          <View style={{ alignItems: 'flex-end' }}>
            {right}
          </View>
        )}
      </View>
    </>
  );
});
