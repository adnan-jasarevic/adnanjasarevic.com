import { useState } from 'react'
import { ApiError, errorMessage, request } from './client'
import { PageHead, WakingNote } from './ui'

type State = { kind: 'idle' | 'sending' | 'started' } | { kind: 'failed'; text: string }

function explain(err: unknown) {
  if (err instanceof ApiError) {
    if (err.kind === 'unauthorized') return 'You’re signed out, so nothing was published. Sign in, then try again.'
    if (err.kind === 'unsupported') return 'The running API version can’t publish yet. Update the API, then try again.'
    if (err.status === 503) return 'Publishing isn’t set up. Add DEPLOY_HOOK_URL to the API’s environment variables, then try again.'
    if (err.status === 502) return 'The hosting service didn’t accept the request, so nothing was published. Try again in a few minutes.'
  }
  return errorMessage(err)
}

export function Publish() {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const sending = state.kind === 'sending'

  async function publish() {
    if (sending) return
    setState({ kind: 'sending' })
    try {
      await request('POST', '/admin/deploy')
      setState({ kind: 'started' })
    } catch (err) {
      setState({ kind: 'failed', text: explain(err) })
    }
  }

  return (
    <>
      <PageHead num="4" title="Publish site" />
      <div className="a-publish">
        <p>Saved changes are already public. Visitors’ browsers fetch the latest projects and CV each time they open the site.</p>
        <p>
          The site also carries a built-in copy, which shows at once while the API wakes up. Publishing rebuilds the site so
          that copy matches what you’ve saved. Do it once, after you’ve finished editing.
        </p>
        <p>
          If you’ve unpublished or deleted something, publish straight away. Until then, visitors can still see it in the
          built-in copy.
        </p>
        <button type="button" className="btn" aria-disabled={sending} aria-busy={sending || undefined} onClick={() => void publish()}>
          {sending ? 'Starting…' : 'Publish site'}
        </button>
        <p role="status" className={state.kind === 'failed' ? 'a-error' : state.kind === 'started' ? 'a-ok' : undefined}>
          {state.kind === 'sending' && <WakingNote active />}
          {state.kind === 'started' && 'Publishing started. The new copy goes live when the build finishes, usually within a few minutes.'}
          {state.kind === 'failed' && state.text}
        </p>
      </div>
    </>
  )
}
