export type ColorTheme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'planvo-theme'

export function readStoredTheme(): ColorTheme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    /* storage unavailable */
  }
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export function applyTheme(theme: ColorTheme): void {
  document.documentElement.dataset.theme = theme
}

export function storeTheme(theme: ColorTheme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    /* storage unavailable */
  }
}