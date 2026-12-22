import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/archivo/wdth-italic.css'
import './index.css'
import { I18nProvider } from './i18n'
import { Home } from './home/Home'
import { sites } from './portfolio/sites'

const Portfolio = lazy(() => import('./portfolio/Portfolio').then((m) => ({ default: m.Portfolio })))
const Admin = lazy(() => import('./admin/Admin').then((m) => ({ default: m.Admin })))

const [page, slug] = window.location.pathname.split('/').filter(Boolean)
const showPortfolio = page === 'portfolio' && sites.length > 0

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {page === 'admin' ? (
      <Suspense fallback={null}>
        <Admin />
      </Suspense>
    ) : (
      <I18nProvider>
        {showPortfolio ? (
          <Suspense fallback={null}>
            <Portfolio slug={slug} />
          </Suspense>
        ) : (
          <Home />
        )}
      </I18nProvider>
    )}
  </StrictMode>,
)
