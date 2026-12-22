import { useEffect, type ComponentProps, type MouseEvent } from 'react'
import { ask } from './dialog'
import { createStore } from './store'

const unsaved = new Set<symbol>()
let position = (history.state as { position?: number } | null)?.position ?? 0
let restoring = false

const here = () => location.pathname.replace(/\/+$/, '') + location.search
const locationStore = createStore(here())

type Flash = { text: string; tone: 'ok' | 'error' }
export const flash = createStore<Flash | null>(null)

export const useLocation = () => locationStore.use()

export async function confirmLeave() {
  if (unsaved.size === 0) return true
  const leave = await ask({
    title: 'Leave without saving?',
    text: 'This form has changes that haven’t been saved.',
    confirm: 'Discard changes',
    cancel: 'Keep editing',
  })
  if (leave) unsaved.clear()
  return leave
}

type NavigateOptions = { replace?: boolean; saved?: string }

/** With `saved` set, the form is done: no unsaved-changes question, and the text is shown on the next page. */
export async function navigate(to: string, { replace = false, saved }: NavigateOptions = {}) {
  if (to === here()) return
  if (saved !== undefined) unsaved.clear()
  else if (!(await confirmLeave())) return
  if (replace) history.replaceState({ position }, '', to)
  else history.pushState({ position: ++position }, '', to)
  arrive(saved)
}

function arrive(message?: string) {
  flash.set(message ? { text: message, tone: 'ok' } : null)
  locationStore.set(here())
}

async function onPopState(event: PopStateEvent) {
  if (restoring) {
    restoring = false
    return
  }
  const target = (event.state as { position?: number } | null)?.position ?? 0
  const delta = target - position
  if (unsaved.size > 0 && delta !== 0) {
    restoring = true
    history.go(-delta)
    if (await confirmLeave()) history.go(delta)
    return
  }
  position = target
  arrive()
}

function onBeforeUnload(event: BeforeUnloadEvent) {
  if (unsaved.size > 0) event.preventDefault()
}

export function useRouterEvents() {
  useEffect(() => {
    history.replaceState({ position }, '')
    window.addEventListener('popstate', onPopState)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [])
}

export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const key = Symbol('form')
    unsaved.add(key)
    return () => {
      unsaved.delete(key)
    }
  }, [dirty])
}

export function Link({ href, ...props }: ComponentProps<'a'> & { href: string }) {
  function onClick(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    void navigate(href)
  }
  return <a href={href} onClick={onClick} {...props} />
}
