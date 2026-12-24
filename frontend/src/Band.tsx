import type { ReactNode } from 'react'
import { useI18n } from './i18n'
import { ThemeSwitch } from './ThemeSwitch'

export function Band({ title, children }: { title: string; children?: ReactNode }) {
  const { t, lang, setLang } = useI18n()
  return (
    <header className="band" id="top">
      <span className="band-mark" aria-hidden="true">
        AJ
      </span>
      <div className="band-id">
        <span className="band-title">{title}</span>
        <span className="band-sub">
          adnanjasarevic.com
          {children}
        </span>
      </div>
      <div className="band-tools">
        <ThemeSwitch label={t.themeSwitch} />
        <button
          type="button"
          className="band-lang"
          lang={lang === 'en' ? 'bs' : 'en'}
          aria-label={t.langSwitchLabel}
          onClick={() => setLang(lang === 'en' ? 'bs' : 'en')}
        >
          {t.langSwitch}
        </button>
      </div>
    </header>
  )
}
