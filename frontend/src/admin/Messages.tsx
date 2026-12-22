import { useId, useRef, useState } from 'react'
import { request } from './client'
import { messages } from './data'
import { formatDateTime } from './dates'
import { ask } from './dialog'
import { flash, Link, useLocation } from './router'
import type { Message } from './types'
import { Loading, LoadError, PageHead, useAction } from './ui'

// Visitors choose their address, so characters like ? and & must not add headers to the draft.
const mailto = (email: string) =>
  `mailto:${encodeURIComponent(email).replace('%40', '@')}?subject=${encodeURIComponent('Your message on adnanjasarevic.com')}`
const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

export function Messages() {
  const { data, error } = messages.useLoaded()
  const { busy, waiting, run } = useAction()
  const unreadOnly = new URLSearchParams(useLocation().split('?')[1]).get('filter') === 'unread'
  const headRef = useRef<HTMLDivElement>(null)
  const unread = data?.filter((m) => !m.readAt).length ?? 0
  const shown = unreadOnly ? data?.filter((m) => !m.readAt) : data

  // The row with the pressed button can disappear; keep keyboard focus on the page.
  const keepFocus = () =>
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) headRef.current?.focus()
    })

  const setRead = (message: Message, read: boolean) =>
    run(`read-${message.id}`, async () => {
      await request('PATCH', `/admin/messages/${message.id}`, { read })
      messages.update((list) =>
        list.map((m) => (m.id === message.id ? { ...m, readAt: read ? new Date().toISOString() : null } : m)),
      )
      keepFocus()
    })

  async function remove(message: Message) {
    const yes = await ask({
      title: `Delete the message from ${message.name}?`,
      text: 'It’s deleted for good and can’t be brought back.',
      confirm: 'Delete message',
    })
    if (!yes) return
    await run(`delete-${message.id}`, async () => {
      await request('DELETE', `/admin/messages/${message.id}`)
      messages.update((list) => list.filter((m) => m.id !== message.id))
      flash.set({ text: `Message from ${message.name} deleted.`, tone: 'ok' })
      keepFocus()
    })
  }

  return (
    <>
      <PageHead num="1" title="Messages">
        <nav className="a-filter" aria-label="Filter messages">
          <Link href="/admin/messages" aria-current={unreadOnly ? undefined : 'true'}>
            All{data && ` (${data.length})`}
          </Link>
          <Link href="/admin/messages?filter=unread" aria-current={unreadOnly ? 'true' : undefined}>
            Unread{data && ` (${unread})`}
          </Link>
        </nav>
      </PageHead>
      {waiting > 0 && <p className="a-note">Still saving. The API is probably waking up.</p>}
      {error && <LoadError error={error} retry={messages.load} />}
      {!shown && !error && <Loading what="messages" />}
      <div ref={headRef} tabIndex={-1} className="a-focus" aria-label="Message list" role="region">
        {shown?.length === 0 && (
          <p className="empty-row">
            {unreadOnly ? 'No unread messages.' : 'No messages yet. What visitors send through the contact form appears here.'}
          </p>
        )}
        {shown && shown.length > 0 && (
          <ul className="a-rows">
            {shown.map((message) => (
              <MessageRow
                key={message.id}
                message={message}
                busy={busy}
                onRead={(read) => void setRead(message, read)}
                onDelete={() => void remove(message)}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

type MessageRowProps = {
  message: Message
  busy: string | null
  onRead: (read: boolean) => void
  onDelete: () => void
}

function MessageRow({ message, busy, onRead, onDelete }: MessageRowProps) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const isRead = message.readAt !== null
  const long = message.message.length > 600 || message.message.split('\n').length > 8
  return (
    <li className={isRead ? 'a-msg' : 'a-msg is-unread'} aria-busy={busy?.endsWith(`-${message.id}`) || undefined}>
      <div className="a-msg-meta">
        <h2 id={id}>{message.name}</h2>
        <p className={isRead ? undefined : 'a-new'}>{isRead ? 'Read' : 'Unread'}</p>
        <time dateTime={message.createdAt}>{formatDateTime(message.createdAt)}</time>
        {message.email && <a href={mailto(message.email)}>{message.email}</a>}
        {message.phone && <a href={tel(message.phone)}>{message.phone}</a>}
      </div>
      <div className="a-msg-body">
        <p className={long && !open ? 'a-msg-text is-cut' : 'a-msg-text'}>{message.message}</p>
        {long && (
          <button type="button" className="a-link" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Show less' : 'Show the whole message'}
          </button>
        )}
        <div className="a-row-actions" role="group" aria-labelledby={id}>
          <button type="button" className="a-link" aria-disabled={busy !== null} onClick={() => onRead(!isRead)}>
            {isRead ? 'Mark as unread' : 'Mark as read'}
          </button>
          <button type="button" className="a-link a-link-danger" aria-disabled={busy !== null} onClick={onDelete}>
            Delete
          </button>
        </div>
      </div>
    </li>
  )
}
