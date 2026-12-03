import { Bell, BellOff, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

/**
 * Sino do cabeçalho (como na prancha). Ainda não há fontes de alerta — contas,
 * tarefas e compromissos chegam nas próximas etapas —, então o painel mostra o
 * estado real: nenhuma notificação.
 */
export function NotificationsButton() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Notificações"
        aria-haspopup="dialog"
        className="-mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg transition hover:bg-surface-2 active:scale-90">
        <Bell className="size-[1.35rem]" strokeWidth={1.7} aria-hidden />
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === ref.current && setOpen(false)}
        aria-labelledby="notif-title"
        className="m-auto w-[min(92vw,24rem)] rounded-[var(--lume-radius-lg)] border border-line bg-surface p-5 text-fg backdrop:bg-black/65">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="notif-title" className="text-lume-section font-semibold">Notificações</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label="Fechar"
            className="inline-flex size-10 items-center justify-center rounded-full bg-surface-2 text-fg-2">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <span className="inline-flex size-14 items-center justify-center rounded-[var(--lume-radius-md)] border border-line bg-surface-2 text-accent-2">
            <BellOff className="size-7" strokeWidth={1.8} aria-hidden />
          </span>
          <p className="text-lume-card font-medium">Nenhuma notificação</p>
          <p className="text-lume-body text-fg-2">Alertas de contas, tarefas e compromissos aparecem aqui.</p>
        </div>
      </dialog>
    </>
  )
}
