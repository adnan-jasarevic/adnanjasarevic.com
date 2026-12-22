import { API_URL } from '../api'
import type { Session } from './types'
import { createStore } from './store'

// A cold start on the free tier takes about a minute.
const TIMEOUT = 90_000

export type ErrorKind = 'network' | 'timeout' | 'unauthorized' | 'unsupported' | 'http'

export class ApiError extends Error {
  readonly kind: ErrorKind
  readonly status: number
  readonly fields: Record<string, string>

  constructor(kind: ErrorKind, message: string, status = 0, fields: Record<string, string> = {}) {
    super(message)
    this.kind = kind
    this.status = status
    this.fields = fields
  }
}

export type SessionState =
  | { kind: 'checking' }
  | { kind: 'unreachable'; message: string }
  | { kind: 'signedOut' }
  | { kind: 'signedIn'; session: Session; expired: boolean }

export const sessionStore = createStore<SessionState>({ kind: 'checking' })

function markExpired() {
  const s = sessionStore.get()
  if (s.kind === 'signedIn' && !s.expired) sessionStore.set({ ...s, expired: true })
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export async function request<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const raw = body instanceof Blob
  let res: Response
  let text: string
  try {
    res = await fetch(API_URL + path, {
      method,
      credentials: 'include',
      cache: 'no-store',
      headers: body === undefined ? undefined : { 'Content-Type': raw ? body.type : 'application/json' },
      body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT),
    })
    text = await res.text()
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new ApiError(
        'timeout',
        method === 'GET'
          ? 'The API didn’t answer within 90 seconds. Try again.'
          : 'The API didn’t answer within 90 seconds. The change may still have gone through, so check before you repeat it.',
      )
    }
    throw new ApiError('network', 'The API can’t be reached. Check your connection and try again.')
  }

  let data: unknown
  try {
    data = text ? JSON.parse(text) : undefined
  } catch {
    data = undefined
  }

  if (res.ok) {
    if (text && data === undefined) throw new ApiError('http', 'The API sent an unreadable answer. Try again.', res.status)
    return data as T
  }

  const { error, fields } = (data ?? {}) as { error?: string; fields?: Record<string, string> }
  if (res.status === 401) {
    markExpired()
    throw new ApiError('unauthorized', 'You’re signed out, so this wasn’t saved. Sign in, then try again.', 401)
  }
  // The API answers its own 404s in JSON; plain text means the route doesn't exist.
  if (res.status === 405 || (res.status === 404 && !error)) {
    throw new ApiError('unsupported', 'The running API version doesn’t have this feature yet.', res.status)
  }
  throw new ApiError(
    'http',
    error ? `The API answered: ${error}.` : `The API answered with an error (${res.status}).`,
    res.status,
    fields,
  )
}

export const errorMessage = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Something went wrong in the dashboard. Reload the page and try again.'

export async function checkSession() {
  try {
    const session = await request<Session>('GET', '/auth/me')
    sessionStore.set({ kind: 'signedIn', session, expired: false })
  } catch (err) {
    // An open dashboard keeps its state; only the first check decides which screen to show.
    if (sessionStore.get().kind === 'signedIn') return
    if (err instanceof ApiError && err.kind === 'unauthorized') sessionStore.set({ kind: 'signedOut' })
    else sessionStore.set({ kind: 'unreachable', message: errorMessage(err) })
  }
}

export const LOGIN_URL = API_URL + '/auth/github/login'
