/**
 * ArchiveHeader — 公文式档案页眉（统一 48 页视觉细节）
 * 深蓝底 + 金线 + 文号密级 + 印章 + 可选水印，供各功能页复用。
 */
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DossierCode, SealBadge } from '@/components/DetailDecor';
import { C, F, alpha } from '@/lib/ds';

interface ArchiveHeaderProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  code?: string;
  level?: '公开' | '内部' | '机要';
  seal?: string;
  right?: React.ReactNode;
  onBack?: () => void;
  /** 淡金档案水印文字 */
  watermark?: string;
}

export const ArchiveHeader = React.memo(function ArchiveHeader({
  eyebrow, title, subtitle, code, level = '内部', seal, right, onBack, watermark,
}: ArchiveHeaderProps) {
  return (
    <View style={{
      backgroundColor: C.navy, paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16,
      borderBottomWidth: 3, borderBottomColor: C.gold, overflow: 'hidden',
    }}>
      {!!watermark && (
        <Text style={{
          position: 'absolute', right: -6, top: 34,
          fontSize: 62, fontWeight: '900', color: alpha(C.gold, 0.07),
          letterSpacing: 6, transform: [{ rotate: '-12deg' }],
        }} pointerEvents="none">{watermark}</Text>
      )}
      <StatusBar style="light" backgroundColor={C.navy} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable onPress={onBack} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: '#A8BDD6', fontSize: F.lg, fontWeight: F.bold }}>‹ 返回</Text>
          <Text style={{ color: '#5C7896', fontSize: F.xs, letterSpacing: 1.6 }}>{eyebrow}</Text>
        </Pressable>
        {seal ? <SealBadge label={seal} tone="gold" /> : right}
      </View>
      <Text style={{ color: '#F0F4FA', fontSize: F.h2, fontWeight: F.black, marginTop: 10, letterSpacing: F.wide }}>
        {title}
      </Text>
      {!!subtitle && (
        <Text style={{ color: '#7A9AB8', fontSize: F.sm, marginTop: 2 }}>{subtitle}</Text>
      )}
      {!!code && (
        <View style={{ marginTop: 8 }}>
          <DossierCode code={code} level={level} dark />
        </View>
      )}
      {seal && right && <View style={{ marginTop: 8 }}>{right}</View>}
      {/* 底部微刻度装饰 + 骑缝装订点 */}
      <View style={{ flexDirection: 'row', gap: 3, marginTop: 10 }}>
        {Array.from({ length: 24 }).map((_, i) => (
          <View key={i} style={{
            flex: 1, height: i % 6 === 0 ? 3 : 1,
            backgroundColor: alpha(C.gold, i % 6 === 0 ? 0.55 : 0.2),
          }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 5 }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={{
            width: 4, height: 4, borderRadius: 2,
            backgroundColor: alpha(C.gold, i % 2 === 0 ? 0.4 : 0.22),
          }} />
        ))}
      </View>
    </View>
  );
});
