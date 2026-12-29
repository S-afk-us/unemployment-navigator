import { useEffect, useRef } from 'react'

export interface Confirmation {
  title: string
  body: string
  confirmLabel: string
  onConfirm: () => void
}

/**
 * Asks before something that can't be undone. The browser's own dialog element keeps the keyboard
 * inside, closes on Escape, and puts focus back afterwards.
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onConfirm,
  onClose,
}: Confirmation & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  // Closing the box first puts focus back where it was, before anything else moves it.
  const finish = (confirmed: boolean) => {
    ref.current?.close()
    onClose()
    if (confirmed) onConfirm()
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onCancel={(e) => {
        e.preventDefault()
        finish(false)
      }}
      // Browsers can also close the box without asking, such as on a second press of Escape.
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-elevated backdrop:bg-navy-900/60"
    >
      <h2 id="confirm-title" className="text-xl font-bold text-navy-900">
        {title}
      </h2>
      <p id="confirm-body" className="mt-2 text-base leading-relaxed text-slate-700">
        {body}
      </p>
      {/* The safe choice comes first, so it is the one that starts with focus. */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => finish(false)}
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Keep my answers
        </button>
        <button
          type="button"
          onClick={() => finish(true)}
          className="min-h-11 rounded-xl bg-rose-700 px-4 py-2.5 text-base font-semibold text-white transition hover:bg-rose-800"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
