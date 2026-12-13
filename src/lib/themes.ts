/**
 * 三套阅读主题。这里是颜色的唯一出处：
 * 页面通过 CSS 变量使用它们，导出离线 HTML 时也从这里取值写进内嵌样式。
 */
export type ThemeId = 'light' | 'sepia' | 'dark'
export type FontSizeId = 's' | 'm' | 'l'
export type WidthId = 'narrow' | 'medium' | 'wide'

export interface ThemeColors {
  bg: string
  surface: string
  text: string
  muted: string
  line: string
  accent: string
  chrome: string
  code: string
  /** 分段控件的底槽与滑块 */
  track: string
  thumb: string
  scheme: 'light' | 'dark'
}

export const THEMES: Record<ThemeId, ThemeColors> = {
  // 清雅白
  light: {
    bg: '#F5F5F7',
    surface: '#FFFFFF',
    text: '#1D1D1F',
    muted: '#6E6E73',
    line: '#E5E5EA',
    accent: '#0066CC',
    chrome: 'rgba(255,255,255,0.82)',
    code: '#F5F5F7',
    track: 'rgba(0,0,0,0.06)',
    thumb: '#FFFFFF',
    scheme: 'light',
  },
  // 护眼暖纸
  sepia: {
    bg: '#EDE4D0',
    surface: '#F8F1E3',
    text: '#3D3222',
    muted: '#786850',
    line: '#DED1B5',
    accent: '#8A5418',
    chrome: 'rgba(248,241,227,0.86)',
    code: '#EFE5CF',
    track: 'rgba(70,50,15,0.10)',
    thumb: '#FFFBF2',
    scheme: 'light',
  },
  // 静谧深色
  dark: {
    bg: '#111113',
    surface: '#1C1C1E',
    text: '#E8E8ED',
    muted: '#98989F',
    line: '#38383A',
    accent: '#6CB0FF',
    chrome: 'rgba(28,28,30,0.82)',
    code: '#2A2A2D',
    track: 'rgba(255,255,255,0.10)',
    thumb: '#4A4A4E',
    scheme: 'dark',
  },
}

export const THEME_IDS: ThemeId[] = ['light', 'sepia', 'dark']
export const FONT_SIZES: Record<FontSizeId, number> = { s: 16, m: 18, l: 20 }
export const WIDTHS: Record<WidthId, number> = { narrow: 600, medium: 720, wide: 880 }

export function applyTheme(theme: ThemeId): void {
  const c = THEMES[theme]
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = c.scheme
  root.style.setProperty('--ca-bg', c.bg)
  root.style.setProperty('--ca-surface', c.surface)
  root.style.setProperty('--ca-text', c.text)
  root.style.setProperty('--ca-muted', c.muted)
  root.style.setProperty('--ca-line', c.line)
  root.style.setProperty('--ca-accent', c.accent)
  root.style.setProperty('--ca-chrome', c.chrome)
  root.style.setProperty('--ca-code', c.code)
  root.style.setProperty('--ca-track', c.track)
  root.style.setProperty('--ca-thumb', c.thumb)
}
