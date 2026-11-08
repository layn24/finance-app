export type ThemePreference = 'light' | 'dark' | 'system'

const STORAGE_KEY = 'theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

export function getThemePreference(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored === 'light' || stored === 'dark' ? stored : 'system'
}

export function applyTheme(pref: ThemePreference = getThemePreference()): void {
  const dark = pref === 'dark' || (pref === 'system' && media().matches)
  document.documentElement.classList.toggle('dark', dark)
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#0b1215' : '#0F766E')
}

export function setThemePreference(pref: ThemePreference): void {
  if (pref === 'system') localStorage.removeItem(STORAGE_KEY)
  else localStorage.setItem(STORAGE_KEY, pref)
  // Cross-fade colors only during a user-initiated switch (index.css, reduced-motion aware).
  const root = document.documentElement
  root.classList.add('theme-transition')
  applyTheme(pref)
  window.setTimeout(() => root.classList.remove('theme-transition'), 350)
}

/** Applies the theme now and follows OS changes while the preference is "system". */
export function initTheme(): void {
  applyTheme()
  media().addEventListener('change', () => {
    if (getThemePreference() === 'system') applyTheme('system')
  })
}
