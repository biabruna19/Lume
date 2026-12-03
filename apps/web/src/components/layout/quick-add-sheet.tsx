import {
  ArrowDownCircle,
  ArrowUpCircle,
  CalendarPlus,
  FolderPlus,
  ListPlus,
  StickyNote,
  Target,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef } from 'react'

import { IconBadge } from '@/components/ui/icon-badge'

type Action = { label: string; description: string; icon: LucideIcon; stage: string }

/**
 * Ação rápida (botão "+"). As ações da especificação ficam listadas, mas
 * desabilitadas e com a etapa em que passam a funcionar: nada é simulado.
 */
const actions: Action[] = [
  { label: 'Registrar despesa', description: 'Ex.: "Mc Donalds - 80 reais"', icon: ArrowDownCircle, stage: 'Etapa 4' },
  { label: 'Registrar entrada', description: 'Ex.: "Recebi 1800 salário"', icon: ArrowUpCircle, stage: 'Etapa 4' },
  { label: 'Criar tarefa', description: 'Para hoje ou depois', icon: ListPlus, stage: 'Etapa 6' },
  { label: 'Criar compromisso', description: 'Evento com data e hora', icon: CalendarPlus, stage: 'Etapa 7' },
  { label: 'Criar meta', description: 'Objetivo pessoal ou financeiro', icon: Target, stage: 'Etapa 8' },
  { label: 'Criar projeto', description: 'Tarefas e etapas agrupadas', icon: FolderPlus, stage: 'Etapa 8' },
  { label: 'Adicionar nota', description: 'Um lembrete rápido em texto', icon: StickyNote, stage: 'Etapa 6' },
]

export function QuickAddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  // <dialog> nativo: foco preso, Esc fecha e o fundo fica inerte (acessível de graça).
  useEffect(() => {
    const d = dialogRef.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && onClose()}
      aria-labelledby="quick-add-title"
      className="m-0 mt-auto max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-fg backdrop:bg-black/60 backdrop:animate-fade-in sm:m-auto sm:max-w-md">
      <div className="animate-sheet-in max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-[1.75rem] border border-line bg-surface px-5 pb-safe pt-3 sm:rounded-[1.75rem]">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
        <div className="mb-3 flex items-center justify-between">
          <h2 id="quick-add-title" className="font-display text-xl font-semibold">
            Ação rápida
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="inline-flex size-10 items-center justify-center rounded-full bg-surface-2 text-fg-2">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <ul className="space-y-1.5 pb-5">
          {actions.map(({ label, description, icon, stage }) => (
            <li key={label}>
              <button
                type="button"
                disabled
                aria-label={`${label}. Disponível na ${stage}.`}
                className="flex w-full items-center gap-3 rounded-2xl border border-line px-3 py-2.5 text-left opacity-60">
                <IconBadge icon={icon} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{label}</span>
                  <span className="block truncate text-sm text-fg-2">{description}</span>
                </span>
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">{stage}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  )
}
