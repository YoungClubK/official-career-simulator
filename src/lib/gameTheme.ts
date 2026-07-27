/**
 * 《人民公仆模拟器》全局设计令牌
 * 风格：体制内案牍风（Bureaucratic Rationalism）
 */

// ─── 基础色板 ───────────────────────────────────────────────
/** 档案纸白 — 主背景色 */
export const BG_PAGE    = '#F4F4F0';
/** 卡片白 */
export const BG_CARD    = '#FFFFFF';
/** 深藏青 — 页头/次要背景 */
export const BG_HEADER  = '#1D2D44';
/** 深藏青暗色 — 二级导航/强调背景 */
export const BG_DARK    = '#0F1E30';
/** 辅助灰 — 禁用/空态背景 */
export const BG_MUTED   = '#F9F9F6';

// ─── 品牌色 ─────────────────────────────────────────────────
/** 权威印泥红 — 主色，用于主按钮/核心状态/晋升提醒 */
export const COLOR_PRIMARY  = '#A62121';
/** 印泥红深色 — 按压态 */
export const COLOR_PRIMARY_DARK = '#7D1818';
/** 做旧黄铜色 — 强调色，用于政绩/成就/高级标签 */
export const COLOR_GOLD     = '#C49A6C';
/** 做旧黄铜深色 */
export const COLOR_GOLD_DARK = '#9B7340';

// ─── 功能色 ─────────────────────────────────────────────────
/** 成功绿 */
export const COLOR_SUCCESS   = '#2A7A3B';
/** 警告橙 */
export const COLOR_WARNING   = '#B36800';
/** 危机红（同主色） */
export const COLOR_DANGER    = '#A62121';
/** 信息蓝 */
export const COLOR_INFO      = '#1D3B5E';

// ─── 文字色 ─────────────────────────────────────────────────
/** 深墨灰 — 主文字 */
export const TEXT_PRIMARY    = '#262626';
/** 次要文字 */
export const TEXT_SECONDARY  = '#595959';
/** 辅助文字 */
export const TEXT_MUTED      = '#888888';
/** 反色文字（深色背景上） */
export const TEXT_ON_DARK    = '#FFFFFF';
/** 浅反色文字 */
export const TEXT_ON_DARK_SUB = '#A0B4CC';

// ─── 边框/分割线 ────────────────────────────────────────────
/** 标准边框色 */
export const BORDER_DEFAULT  = '#D9D9D9';
/** 轻量分割线 */
export const BORDER_LIGHT    = '#EDEBE6';
/** 卡片边框 */
export const BORDER_CARD     = '#D1D1D1';

// ─── 指标颜色（根据数值高低） ───────────────────────────────
export function getValueColor(v: number): string {
  if (v >= 70) return COLOR_SUCCESS;
  if (v >= 40) return COLOR_INFO;
  return COLOR_PRIMARY;
}

export function getFavorColor(v: number): string {
  if (v >= 60) return COLOR_SUCCESS;
  if (v >= 25) return COLOR_WARNING;
  return COLOR_DANGER;
}

// ─── 阴影 ───────────────────────────────────────────────────
export const SHADOW_CARD = [
  { offsetX: 0, offsetY: 1, blurRadius: 3, color: 'rgba(0,0,0,0.06)' },
];
export const SHADOW_ELEVATED = [
  { offsetX: 0, offsetY: 2, blurRadius: 8, color: 'rgba(0,0,0,0.10)' },
];

// ─── 节标题样式（复用） ─────────────────────────────────────
export const SECTION_LABEL_STYLE = {
  fontSize: 10,
  color: BG_HEADER,
  fontWeight: '700' as const,
  letterSpacing: 2,
} as const;
