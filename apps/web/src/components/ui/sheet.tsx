import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

/**
 * Folha que sobe de baixo (celular) ou janela central (telas maiores).
 * Usa <dialog> nativo: foco preso, Esc fecha e o fundo fica inerte.
 */
export function Sheet({ open, onClose, title, leading, children }: { open: boolean; onClose: () => void; title: ReactNode; leading?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      aria-labelledby={titleId}
      className="m-0 mt-auto max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-fg backdrop:bg-black/65 backdrop:animate-fade-in sm:m-auto sm:max-w-md">
      <div className="animate-sheet-in max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-[1.75rem] border border-line bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 sm:rounded-[1.75rem]">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {leading}
            <h2 id={titleId} className="text-lume-section font-semibold">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-10 place-items-center rounded-full bg-surface-2 text-fg-2">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {open ? children : null}
      </div>
    </dialog>
  )
}
