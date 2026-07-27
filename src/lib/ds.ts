/**
 * Design System — 政务模拟游戏统一设计令牌
 *
 * 所有页面颜色/字号/间距/圆角均从此文件引入，
 * 禁止在页面内硬编码颜色常量。
 */

// ── 色彩系统 ─────────────────────────────────────────────────
export const C = {
  // 背景层
  bg:         '#F4F4F0', // 档案纸白 — 主背景
  bgDeep:     '#EDECEA', // 略深背景，用于凹陷区域
  card:       '#FFFFFF', // 卡片白
  cardMuted:  '#FAFAFA', // 次要卡片/已完成项

  // 主色：权威印泥红
  primary:    '#A62121',
  primaryDark:'#8A1B1B',
  primaryBg:  '#FFF5F5', // 主色浅底
  primaryRim: '#FFCCCC', // 主色描边

  // 次色：深政务蓝（页头/强调文字）
  navy:       '#1D2D44',
  navyDark:   '#152234',
  navyMid:    '#3D5166',
  navyLight:  '#546A82',
  navyPale:   '#EBF0F7', // 蓝色浅底

  // 强调：黄铜金（成就/警告）
  gold:       '#C49A6C',
  goldLight:  '#FFFBEF',
  goldRim:    '#FFE680',

  // 语义色
  success:    '#2A7A3B',
  successBg:  '#F0FFF4',
  warning:    '#B36800',
  warningBg:  '#FFF8ED',
  danger:     '#A62121', // = primary
  dangerBg:   '#FFF5F5',
  info:       '#1565C0',
  infoBg:     '#EBF3FF',

  // 文字层级
  text:       '#262626', // 主文字
  textSub:    '#595959', // 辅助文字
  textMuted:  '#8C8C8C', // 弱化文字
  textHint:   '#BFBFB3', // 占位/提示

  // 线条/分割线
  border:     '#E0E0DA', // 标准边框
  borderLight:'#EBEBEB', // 轻边框
  divider:    '#F0F0EA', // 分割线

  // 等级色（干部考核）
  gradeExcellent: '#2A7A3B',
  gradGood:       '#1D2D44',
  gradePass:      '#8C8C8C',
  gradeFail:      '#A62121',
} as const;

// ── 字体系统 ─────────────────────────────────────────────────
export const F = {
  // 字号
  xs:   8,
  sm:   10,
  base: 12,
  md:   13,
  lg:   14,
  xl:   16,
  h3:   18,
  h2:   20,
  h1:   24,

  // 字重
  normal:   '400' as const,
  medium:   '600' as const,
  bold:     '700' as const,
  black:    '800' as const,

  // 行高（倍数）
  tight:  1.2,
  normal_lh: 1.4,
  loose:  1.6,

  // 字间距
  wide:   0.5,
  wider:  1.0,
  widest: 1.5,
} as const;

// ── 间距系统（8pt 网格）─────────────────────────────────────
export const S = {
  xxs: 2,
  xs:  4,
  sm:  8,
  md:  12,
  base:16,
  lg:  20,
  xl:  24,
  xxl: 32,
  xxxl:48,
} as const;

// ── 圆角 ─────────────────────────────────────────────────────
export const R = {
  none: 0,
  xs:   3,  // badge / 状态标签
  sm:   6,  // 小卡片 / 输入框
  md:   10, // 标准卡片
  lg:   14, // 大卡片 / 模态
  xl:   20, // 突出展示卡片
  full: 999,
} as const;

// ── 阴影（使用 shadow className，此处仅作文档说明）──────────
// 卡片: shadow-sm shadow-black/5
// 弹窗: shadow-lg shadow-black/10
// 无阴影: 无 shadow 类

// ── 阴影样式对象（直接用于 style 属性）──────────────────────
export const SHADOW = {
  none: {},
  xs: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  sm: {
    shadowColor: '#1D2D44',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#1D2D44',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
} as const;

// ── 渐变预设（LinearGradient colors 数组）────────────────────
export const GRADIENT = {
  navy:       ['#1D2D44', '#243650'] as const,
  navyDeep:   ['#152234', '#1D2D44'] as const,
  primary:    ['#A62121', '#C02828'] as const,
  gold:       ['#B8853A', '#C49A6C'] as const,
  success:    ['#2A7A3B', '#348049'] as const,
  cardHeader: ['#F7F6F2', '#FFFFFF'] as const,
} as const;

// ── 页头高度（用于 paddingTop 计算）────────────────────────
export const HEADER = {
  bg:       C.navy,
  paddingTop: 52,  // iOS 安全区 + 额外留白
  paddingH:  16,
  paddingB:  14,
} as const;

// ── 辅助函数 ─────────────────────────────────────────────────

/** 根据 0-100 分值返回语义颜色 */
export function valueColor(v: number, thresholdGood = 70, thresholdWarn = 40): string {
  if (v >= thresholdGood) return C.success;
  if (v >= thresholdWarn) return C.navy;
  return C.primary;
}

/** 根据考核等级返回颜色 */
export function gradeColor(grade: string): string {
  switch (grade) {
    case '优秀': return C.gradeExcellent;
    case '良好': return C.gradGood;
    case '合格': return C.gradePass;
    default:     return C.gradeFail;
  }
}

/** 生成带透明度的颜色（简单实现，仅支持 #RRGGBB） */
export function alpha(hex: string, opacity: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${opacity})`;
}
