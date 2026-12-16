'use client'

import { useEffect, useId, useRef } from 'react'
import { TriangleAlert } from 'lucide-react'

interface Props {
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Confirmação destrutiva com <dialog> nativo (foco preso, Esc e backdrop).
 * Renderize só quando estiver aberto; ao fechar, o foco volta para quem abriu.
 */
export function ConfirmDialog({ title, description, confirmLabel, cancelLabel = 'Cancelar', onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const opener = document.activeElement as HTMLElement | null
    if (!dialog.open) dialog.showModal?.()
    return () => {
      if (dialog.open) dialog.close?.()
      opener?.focus?.()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => { e.preventDefault(); onCancel() }}
      onClick={(e) => { if (e.target === ref.current) onCancel() }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-lg border border-border-strong bg-surface-raised p-5 text-text-primary shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-start gap-3">
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger-text" />
        <div className="space-y-1.5">
          <h2 id={titleId} className="text-base font-semibold">{title}</h2>
          <p id={descId} className="text-sm text-text-muted">{description}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="h-11 w-full rounded-md border border-border-strong bg-surface text-sm text-text-secondary hover:bg-zinc-800 sm:h-9 sm:w-auto sm:px-4"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="focus-ring-danger h-11 w-full rounded-md bg-danger text-sm font-medium text-white hover:bg-red-500 sm:h-9 sm:w-auto sm:px-4"
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
