import { setTheme, useTheme, type Theme } from './theme'

const ICONS: Record<Theme, string> = {
  dark: 'M13.5 9.8A6 6 0 0 1 6.2 2.5a6 6 0 1 0 7.3 7.3Z',
  light: 'M8 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM8 .75v2M8 13.25v2M.75 8h2M13.25 8h2M2.9 2.9l1.4 1.4M11.7 11.7l1.4 1.4M2.9 13.1l1.4-1.4M11.7 4.3l1.4-1.4',
}

export function ThemeSwitch({ label }: { label: (to: Theme) => string }) {
  const to: Theme = useTheme() === 'dark' ? 'light' : 'dark'
  return (
    <button type="button" className="band-theme" aria-label={label(to)} title={label(to)} onClick={() => setTheme(to)}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d={ICONS[to]} />
      </svg>
    </button>
  )
}
