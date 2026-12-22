import { useEffect } from 'react'
import { ApiError, errorMessage, request, sessionStore } from './client'
import { createStore } from './store'
import type { CV, Message, Project } from './types'

type Resource<T> = { data?: T; error?: string; loading: boolean }

function createResource<T>(path: string) {
  const store = createStore<Resource<T>>({ loading: false })
  let version = 0
  let inFlight: Promise<void> | null = null

  async function run() {
    const startedAt = version
    store.set({ ...store.get(), loading: true, error: undefined })
    try {
      const data = await request<T>('GET', path)
      // An edit made while this was loading is newer than what was loaded.
      store.set(version === startedAt ? { data, loading: false } : { ...store.get(), loading: false })
    } catch (err) {
      const error =
        err instanceof ApiError && err.kind === 'unauthorized' ? 'Sign in again to load this.' : errorMessage(err)
      store.set({ ...store.get(), loading: false, error })
    }
  }

  function load() {
    inFlight ??= run().finally(() => {
      inFlight = null
    })
    return inFlight
  }

  return {
    load,
    update(fn: (data: T) => T) {
      version++
      const { data } = store.get()
      if (data !== undefined) store.set({ ...store.get(), data: fn(data) })
    },
    clear() {
      version++
      store.set({ loading: false })
    },
    get: store.get,
    /** Shows what is already loaded and refreshes it in the background. */
    useLoaded() {
      const state = store.use()
      const session = sessionStore.use()
      const signedIn = session.kind === 'signedIn' && !session.expired
      useEffect(() => {
        if (signedIn) void load()
      }, [signedIn])
      return state
    },
    use: store.use,
  }
}

export const messages = createResource<Message[]>('/admin/messages')
export const projects = createResource<Project[]>('/admin/projects')
export const cv = createResource<CV>('/cv')

export function clearData() {
  messages.clear()
  projects.clear()
  cv.clear()
}

export const byOrder = (a: Project, b: Project) =>
  a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt)

export function putProject(project: Project) {
  projects.update((list) => [...list.filter((p) => p.id !== project.id), project].sort(byOrder))
}

/** Whether the API stores Bosnian text. Undefined until some record shows it. */
export function storesBosnian(record: object | null | undefined): boolean | undefined {
  return record ? Object.keys(record).some((key) => key.endsWith('Bs')) : undefined
}
