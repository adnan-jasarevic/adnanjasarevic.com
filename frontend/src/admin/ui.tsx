import { useEffect, useRef, useState, type ReactNode } from 'react'
import { errorMessage } from './client'
import { flash } from './router'

/** Seconds since `active` became true, counted from the third second on. */
export function useWaiting(active: boolean) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (!active) return
    const start = Date.now()
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - start) / 1000)), 1000)
    return () => {
      clearInterval(timer)
      setSeconds(0)
    }
  }, [active])
  return active && seconds >= 3 ? seconds : 0
}

export function WakingNote({ active, idle }: { active: boolean; idle?: string }) {
  const seconds = useWaiting(active)
  if (!seconds) return idle
  return (
    <>
      <span>The API is probably waking up, which takes about a minute. </span>
      <span className="a-num" aria-hidden="true">
        {seconds} s
      </span>
    </>
  )
}

export function Loading({ what }: { what: string }) {
  return (
    <div className="ghost a-ghost">
      <p className="ghost-note" role="status">
        <WakingNote active idle={`Loading ${what}…`} />
      </p>
      <div className="ghost-row" />
      <div className="ghost-row" />
      <div className="ghost-row" />
      <div className="ghost-row" />
    </div>
  )
}

export function LoadError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="a-load-error" role="alert">
      <p>{error}</p>
      <button type="button" className="btn btn-quiet a-btn" onClick={retry}>
        Try again
      </button>
    </div>
  )
}

export function PageHead({ num, title, children }: { num: string; title: string; children?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = `${title} · Dashboard`
  }, [title])
  // The browser announces nothing on a client-side page change, so move focus to the new heading.
  useEffect(() => {
    window.scrollTo(0, 0)
    ref.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div className="a-head">
      <h1 ref={ref} tabIndex={-1}>
        <span className="section-num">{num}</span> {title}
      </h1>
      {children}
    </div>
  )
}

/** Runs one change at a time and reports failures in the notice line. */
export function useAction() {
  const running = useRef(false)
  const [busy, setBusy] = useState<string | null>(null)
  const waiting = useWaiting(busy !== null)

  async function run(key: string, action: () => Promise<void>) {
    if (running.current) return
    running.current = true
    setBusy(key)
    flash.set(null)
    try {
      await action()
    } catch (err) {
      flash.set({ text: errorMessage(err), tone: 'error' })
    } finally {
      running.current = false
      setBusy(null)
    }
  }

  return { busy, waiting, run }
}
