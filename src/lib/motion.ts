/**
 * 微交互动效令牌 — 政务模拟游戏
 *
 * 统一定义按压反馈、淡入节奏、数值过渡与状态脉冲参数，
 * 避免各页面各自硬编码 Animated 时长与曲线。
 */

export const MOTION = {
  /** 按压缩放（Pressable 按下时） */
  pressScale: 0.975,
  pressScaleStrong: 0.955,
  /** 时长（ms） */
  fast: 90,
  normal: 180,
  slow: 320,
  /** 缓动曲线 */
  easeOut: 'ease-out' as const,
  easeInOut: 'ease-in-out' as const,
  /** 列表逐项入场延迟步进（ms） */
  stagger: 35,
  /** 状态脉冲呼吸周期（ms） */
  pulse: 1600,
} as const;

/** 生成线性插值用的进度（0→1） */
export function progress(t: number, duration: number): number {
  if (duration <= 0) return 1;
  return Math.max(0, Math.min(1, t / duration));
}

/** 缓出三次方，适合数值滚动与卡片入场 */
export function easeOutCubic(t: number): number {
  const p = progress(t, 1);
  return 1 - Math.pow(1 - p, 3);
}
