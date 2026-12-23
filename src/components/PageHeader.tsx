/**
 * PageHeader — 统一页面标题栏 v4
 * 精致深色页头 + 圆形返回按钮 + 副标题徽章
 */

import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { C, F, HEADER, R, S, SHADOW } from '@/lib/ds';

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

// ── 返回按钮子组件 ────────────────────────────────────────────
function BackButton({ onPress }: { onPress: () => void }) {
  const [pressed, setPressed] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      style={{
        opacity: pressed ? 0.55 : 1,
        marginRight: S.sm,
        width: 32, height: 32,
        borderRadius: R.full,
        backgroundColor: 'rgba(255,255,255,0.12)',
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.18)',
      }}
    >
      <Text style={{ color: '#FFFFFF', fontSize: 20, lineHeight: 24, marginTop: -1 }}>‹</Text>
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
        paddingBottom: HEADER.paddingB + 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: S.xs,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255,255,255,0.10)',
        ...SHADOW.md,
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
              color: 'rgba(255,255,255,0.50)',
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
