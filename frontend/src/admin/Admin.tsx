import { useEffect, useState, type ReactNode } from 'react'
import { ThemeSwitch } from '../ThemeSwitch'
import { checkSession, errorMessage, LOGIN_URL, request, sessionStore } from './client'
import { CvPage } from './Cv'
import { EntryPage, ProfilePage } from './CvForms'
import { clearData, messages } from './data'
import { ConfirmDialog } from './dialog'
import { Messages } from './Messages'
import { ProjectPage } from './ProjectForm'
import { Projects } from './Projects'
import { Publish } from './Publish'
import { confirmLeave, flash, Link, navigate, useLocation, useRouterEvents } from './router'
import { WakingNote } from './ui'
import './admin.css'

const LOGIN_ERRORS: Record<string, string> = {
  invalid_state: 'The sign-in took too long or was started in another tab. Try again from here.',
  cancelled: 'Sign-in was cancelled on GitHub. Nothing changed.',
  error: 'GitHub or the API had a problem finishing the sign-in. Try again in a moment.',
  not_allowed: 'That GitHub account doesn’t have access. Switch to the site owner’s account on GitHub, then try again.',
}

const RETURN_KEY = 'admin-return'

function useDocumentSetup() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.append(meta)
    document.documentElement.lang = 'en'
    document.title = 'Dashboard'
    return () => meta.remove()
  }, [])
}

export function Admin() {
  const session = sessionStore.use()
  useDocumentSetup()
  useRouterEvents()

  useEffect(() => {
    void checkSession()
  }, [])

  const signedIn = session.kind === 'signedIn'
  return (
    <div className="admin">
      <a className="a-skip" href="#main">
        Skip to content
      </a>
      <header className="band">
        <span className="band-mark" aria-hidden="true">
          AJ
        </span>
        <div className="band-id">
          <span className="band-title">Dashboard</span>
          <a className="band-sub" href="/">
            adnanjasarevic.com
          </a>
        </div>
        <div className="band-tools">
          <ThemeSwitch label={(to) => `Switch to the ${to} theme`} />
          {signedIn && <Account login={session.session.login} />}
        </div>
      </header>
      {signedIn ? <Workspace expired={session.expired} /> : <SignIn />}
      <ConfirmDialog />
    </div>
  )
}

function Account({ login }: { login: string }) {
  const [busy, setBusy] = useState(false)

  async function signOut() {
    if (busy || !(await confirmLeave())) return
    setBusy(true)
    try {
      await request('POST', '/auth/logout')
      clearData()
      flash.set(null)
      sessionStore.set({ kind: 'signedOut' })
    } catch (err) {
      flash.set({ text: `You’re still signed in. ${errorMessage(err)}`, tone: 'error' })
      setBusy(false)
    }
  }

  return (
    <div className="a-account">
      <span translate="no">{login}</span>
      <button type="button" className="band-lang" disabled={busy} onClick={signOut}>
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  )
}

function SignIn() {
  const session = sessionStore.use()
  const [loginError] = useState(() => new URLSearchParams(location.search).get('login_error'))

  useEffect(() => {
    if (loginError === null) return
    const url = new URL(location.href)
    url.searchParams.delete('login_error')
    history.replaceState(history.state, '', url)
  }, [loginError])

  let body: ReactNode
  if (session.kind === 'checking') {
    body = (
      <p role="status">
        <WakingNote active idle="Checking whether you’re signed in…" />
      </p>
    )
  } else if (session.kind === 'unreachable') {
    body = (
      <>
        <p role="alert" className="a-error">
          {session.message}
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            sessionStore.set({ kind: 'checking' })
            void checkSession()
          }}
        >
          Try again
        </button>
      </>
    )
  } else {
    body = (
      <>
        {loginError !== null && (
          <p role="alert" className="a-error">
            {LOGIN_ERRORS[loginError] ?? LOGIN_ERRORS.error}
          </p>
        )}
        <p>Messages, projects and CV content are managed here. Only the site’s owner can sign in.</p>
        <a
          className="btn a-signin"
          href={LOGIN_URL}
          onClick={() => sessionStorage.setItem(RETURN_KEY, location.pathname + location.search)}
        >
          Sign in with GitHub
        </a>
      </>
    )
  }

  return (
    <main id="main" className="sheet a-login" tabIndex={-1}>
      <div className="contact-panel">
        <h1 className="contact-panel-head">Sign in</h1>
        <div className="contact-panel-body">{body}</div>
      </div>
    </main>
  )
}

const NAV = [
  { path: '/admin/messages', label: 'Messages' },
  { path: '/admin/projects', label: 'Projects' },
  { path: '/admin/cv', label: 'CV' },
  { path: '/admin/publish', label: 'Publish site' },
]

function Workspace({ expired }: { expired: boolean }) {
  const pathname = useLocation().split('?')[0]
  const inbox = messages.useLoaded()
  const unread = inbox.data?.filter((m) => !m.readAt).length ?? 0

  useEffect(() => {
    const target = sessionStorage.getItem(RETURN_KEY)
    sessionStorage.removeItem(RETURN_KEY)
    if (pathname === '/admin') {
      void navigate(target?.startsWith('/admin/') ? target : '/admin/messages', { replace: true })
    }
  }, [pathname])

  return (
    <>
      <div className="a-top">
        <nav className="band-nav" aria-label="Dashboard">
          <ol>
            {NAV.map(({ path, label }, i) => {
              const current = pathname === path || pathname.startsWith(path + '/')
              return (
                <li key={path}>
                  <Link href={path} className={current ? 'nav-current' : undefined} aria-current={current ? 'page' : undefined}>
                    <span className="nav-num">{i + 1}</span> {label}
                    {i === 0 && unread > 0 && (
                      <span className="a-unread">
                        {unread}
                        <span className="a-hidden"> unread</span>
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ol>
        </nav>
        {expired && <ExpiredNotice />}
        <FlashLine />
      </div>
      <main id="main" className="sheet a-main" tabIndex={-1}>
        <Page pathname={pathname} />
      </main>
    </>
  )
}

function ExpiredNotice() {
  useEffect(() => {
    const recheck = () => {
      if (document.visibilityState === 'visible') void checkSession()
    }
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('focus', recheck)
    return () => {
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('focus', recheck)
    }
  }, [])

  return (
    <div className="a-notice a-notice-error" role="alert">
      <p>Your sign-in has expired. Anything you’ve typed is still here: sign in in a new tab, then come back and save.</p>
      <a href={LOGIN_URL} target="_blank" rel="noopener">
        Sign in with GitHub
      </a>
      <button type="button" className="a-link" onClick={() => void checkSession()}>
        I’ve signed in
      </button>
    </div>
  )
}

function FlashLine() {
  const message = flash.use()
  useEffect(() => {
    if (message?.tone !== 'ok') return
    const timer = setTimeout(() => flash.set(null), 6000)
    return () => clearTimeout(timer)
  }, [message])

  return (
    <div role="status">
      {message && (
        <div className={`a-notice a-notice-${message.tone}`}>
          <p>{message.text}</p>
          <button type="button" className="a-link" onClick={() => flash.set(null)}>
            Dismiss
          </button>
        </div>
      )}
    </div>
  )
}

function Page({ pathname }: { pathname: string }) {
  const [, , section, sub, item] = pathname.split('/')
  if (!section) return null
  if (section === 'messages' && !sub) return <Messages />
  if (section === 'projects' && !item) return sub ? <ProjectPage key={sub} id={sub} /> : <Projects />
  if (section === 'publish' && !sub) return <Publish />
  if (section === 'cv') {
    if (!sub) return <CvPage />
    if (sub === 'profile' && !item) return <ProfilePage />
    if ((sub === 'experience' || sub === 'education' || sub === 'skills') && item) {
      return <EntryPage key={pathname} section={sub} id={item} />
    }
  }
  return (
    <p className="a-note a-missing">
      There’s no dashboard page at this address. <Link href="/admin/messages">Go to messages</Link>
    </p>
  )
}
