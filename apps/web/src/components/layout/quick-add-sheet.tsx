import { ArrowDownCircle, ArrowUpCircle, CalendarPlus, ChevronLeft, FolderPlus, ListPlus, StickyNote, Target, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { IconBadge } from '@/components/ui/icon-badge'
import type { EntryType } from '@/features/finance/parse-entry'
import { QuickEntry } from '@/features/finance/quick-entry'

type Action = { label: string; description: string; icon: LucideIcon; mode?: EntryType; stage?: string }

/**
 * Ação rápida (botão "+"). Despesa e entrada já funcionam (lançamento em
 * linguagem natural); as demais ficam desabilitadas indicando a etapa em que
 * chegam — nada é simulado.
 */
const actions: Action[] = [
  { label: 'Registrar despesa', description: 'Ex.: "Mc Donalds - 80 reais"', icon: ArrowDownCircle, mode: 'expense' },
  { label: 'Registrar entrada', description: 'Ex.: "Recebi 1800 salário"', icon: ArrowUpCircle, mode: 'income' },
  { label: 'Criar tarefa', description: 'Para hoje ou depois', icon: ListPlus, stage: 'Etapa 6' },
  { label: 'Criar compromisso', description: 'Evento com data e hora', icon: CalendarPlus, stage: 'Etapa 7' },
  { label: 'Criar meta', description: 'Objetivo pessoal ou financeiro', icon: Target, stage: 'Etapa 8' },
  { label: 'Criar projeto', description: 'Tarefas e etapas agrupadas', icon: FolderPlus, stage: 'Etapa 8' },
  { label: 'Adicionar nota', description: 'Um lembrete rápido em texto', icon: StickyNote, stage: 'Etapa 6' },
]

export function QuickAddSheet({ open, initialMode, onClose }: { open: boolean; initialMode?: EntryType; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<EntryType | undefined>(initialMode)
  const [lastOpen, setLastOpen] = useState(open)
  // ao abrir, começa no modo pedido (ou na lista de ações)
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) setMode(initialMode)
  }

  // <dialog> nativo: foco preso, Esc fecha e o fundo fica inerte.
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
      className="m-0 mt-auto max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-fg backdrop:bg-black/65 backdrop:animate-fade-in sm:m-auto sm:max-w-md">
      <div className="animate-sheet-in max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-[1.75rem] border border-line bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 sm:rounded-[1.75rem]">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong sm:hidden" aria-hidden />
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {mode ? (
              <button type="button" onClick={() => setMode(undefined)} aria-label="Voltar às ações" className="-ml-2 grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2">
                <ChevronLeft className="size-5" aria-hidden />
              </button>
            ) : null}
            <h2 id="quick-add-title" className="text-lume-section font-semibold">
              {mode === 'expense' ? 'Registrar despesa' : mode === 'income' ? 'Registrar entrada' : 'Ação rápida'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-10 place-items-center rounded-full bg-surface-2 text-fg-2">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {mode ? (
          <div className="pb-2">
            <QuickEntry key={mode} defaultType={mode} autoFocus />
            <p className="mt-3 text-lume-aux text-fg-3">Salvo neste aparelho. Com a conta (Etapa 2), seus lançamentos passam a sincronizar.</p>
          </div>
        ) : (
          <ul className="space-y-2 pb-2">
            {actions.map(({ label, description, icon, mode: m, stage }) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={!m}
                  onClick={() => m && setMode(m)}
                  aria-label={m ? label : `${label}. Disponível na ${stage}.`}
                  className="flex w-full items-center gap-3 rounded-[var(--lume-radius-md)] border border-line px-3 py-2.5 text-left transition enabled:hover:border-line-strong enabled:hover:bg-surface-2 disabled:opacity-55">
                  <IconBadge icon={icon} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-lume-card font-medium">{label}</span>
                    <span className="block truncate text-lume-body text-fg-2">{description}</span>
                  </span>
                  {stage ? <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[0.6875rem] font-semibold text-accent-2">{stage}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  )
}
