import { useEffect, useRef } from 'react'
import { createStore } from './store'

type Question = { title: string; text: string; confirm: string; cancel?: string }
type Open = Question & { resolve: (yes: boolean) => void }

const open = createStore<Open | null>(null)

export function ask(question: Question) {
  open.get()?.resolve(false)
  return new Promise<boolean>((resolve) => open.set({ ...question, resolve }))
}

export function ConfirmDialog() {
  const question = open.use()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (question && dialog && !dialog.open) dialog.showModal()
  }, [question])

  function answer(yes: boolean) {
    ref.current?.close()
    question?.resolve(yes)
    open.set(null)
  }

  return (
    <dialog
      ref={ref}
      className="a-dialog"
      aria-labelledby="dialog-title"
      aria-describedby="dialog-text"
      onCancel={(event) => {
        event.preventDefault()
        answer(false)
      }}
    >
      {question && (
        <>
          <h2 id="dialog-title">{question.title}</h2>
          <p id="dialog-text">{question.text}</p>
          <div className="a-actions">
            <button type="button" className="btn btn-quiet" onClick={() => answer(false)}>
              {question.cancel ?? 'Cancel'}
            </button>
            <button type="button" className="btn a-btn-danger" onClick={() => answer(true)}>
              {question.confirm}
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}
