import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

// Matches --band in index.css and the script in index.html.
const THEME_COLOR: Record<Theme, string> = { light: '#1d4f9c', dark: '#1a4588' }

const systemDark = matchMedia('(prefers-color-scheme: dark)')
const systemTheme = (): Theme => (systemDark.matches ? 'dark' : 'light')

function savedChoice(): Theme | null {
  try {
    const saved = localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // storage blocked: follow the system
  }
  return null
}

let choice = savedChoice()
const listeners = new Set<() => void>()
const current = () => choice ?? systemTheme()

function apply() {
  const theme = current()
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme])
  listeners.forEach((listener) => listener())
}

function reload() {
  choice = savedChoice()
  apply()
}

systemDark.addEventListener('change', apply)
window.addEventListener('storage', (e) => {
  if (e.key === 'theme' || e.key === null) reload()
})
// Back and forward can restore a page from before the theme was changed on another one.
window.addEventListener('pageshow', (e) => {
  if (e.persisted) reload()
})

export function setTheme(theme: Theme) {
  choice = theme
  try {
    localStorage.setItem('theme', theme)
  } catch {
    // not saved; the choice still applies to this visit
  }
  apply()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useTheme = () => useSyncExternalStore(subscribe, current)
