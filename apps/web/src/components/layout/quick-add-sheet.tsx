import { ArrowDownCircle, ArrowUpCircle, CalendarPlus, ChevronLeft, FolderPlus, ListPlus, StickyNote, Target, type LucideIcon } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'

import { IconBadge } from '@/components/ui/icon-badge'
import { Sheet } from '@/components/ui/sheet'
import type { EntryType } from '@/features/finance/parse-entry'
import { QuickEntry } from '@/features/finance/quick-entry'
import { openNewEvent } from '@/features/agenda/event-editor-store'
import { openNewGoal, openNewProject } from '@/features/goals/goal-editor-store'
import { openNote } from '@/features/planner/note-editor-store'

// tarefa e compromisso: baixados quando escolhidos (o app inicial fica menor)
const QuickTask = lazy(() => import('@/features/planner/quick-task').then((m) => ({ default: m.QuickTask })))
const QuickEvent = lazy(() => import('@/features/agenda/quick-event').then((m) => ({ default: m.QuickEvent })))

type Mode = EntryType | 'task' | 'note' | 'event' | 'goal' | 'project'
type Action = { label: string; description: string; icon: LucideIcon; mode?: Mode; stage?: string }

/**
 * Ação rápida (botão "+"). Despesa, entrada, tarefa e compromisso são escritos em
 * linguagem natural; meta, projeto e nota abrem o formulário direto.
 */
const actions: Action[] = [
  { label: 'Registrar despesa', description: 'Ex.: "Mc Donalds - 80 reais"', icon: ArrowDownCircle, mode: 'expense' },
  { label: 'Registrar entrada', description: 'Ex.: "Recebi 1800 salário"', icon: ArrowUpCircle, mode: 'income' },
  { label: 'Criar tarefa', description: 'Ex.: "Ligar para o banco amanhã 15h"', icon: ListPlus, mode: 'task' },
  { label: 'Criar compromisso', description: 'Ex.: "Dentista sexta 15h"', icon: CalendarPlus, mode: 'event' },
  { label: 'Criar meta', description: 'Objetivo pessoal ou financeiro', icon: Target, mode: 'goal' },
  { label: 'Criar projeto', description: 'Tarefas e etapas agrupadas', icon: FolderPlus, mode: 'project' },
  { label: 'Adicionar nota', description: 'Um lembrete rápido em texto', icon: StickyNote, mode: 'note' },
]

export function QuickAddSheet({ open, initialMode, onClose }: { open: boolean; initialMode?: EntryType; onClose: () => void }) {
  const [mode, setMode] = useState<Mode | undefined>(initialMode)
  const [lastOpen, setLastOpen] = useState(open)
  // ao abrir, começa no modo pedido (ou na lista de ações)
  if (open !== lastOpen) {
    setLastOpen(open)
    if (open) setMode(initialMode)
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={mode === 'expense' ? 'Registrar despesa' : mode === 'income' ? 'Registrar entrada' : mode === 'task' ? 'Criar tarefa' : mode === 'event' ? 'Criar compromisso' : 'Ação rápida'}
      leading={
        mode ? (
          <button type="button" onClick={() => setMode(undefined)} aria-label="Voltar às ações" className="-ml-2 grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2">
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        ) : null
      }>
        {mode ? (
          <div className="pb-2">
            {mode === 'task' ? <Suspense fallback={null}><QuickTask defaultDue="hoje" autoFocus label="Tarefa" /></Suspense> : mode === 'event' ? <EventQuick onClose={onClose} /> : mode === 'note' || mode === 'goal' || mode === 'project' ? null : <QuickEntry key={mode} defaultType={mode} autoFocus />}
          </div>
        ) : (
          <ul className="space-y-2 pb-2">
            {actions.map(({ label, description, icon, mode: m, stage }) => (
              <li key={label}>
                <button
                  type="button"
                  disabled={!m}
                  onClick={() => {
                    // estes abrem o próprio formulário
                    const direct = { note: () => openNote('new'), goal: () => openNewGoal(), project: () => openNewProject() } as Partial<Record<Mode, () => void>>
                    const open = m && direct[m]
                    if (open) {
                      onClose()
                      open()
                    } else if (m) setMode(m)
                  }}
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
    </Sheet>
  )
}

/** Compromisso pela ação rápida: escrever, ou abrir o formulário completo. */
function EventQuick({ onClose }: { onClose: () => void }) {
  return (
    <div className="space-y-3">
      <Suspense fallback={null}><QuickEvent autoFocus label="Compromisso" /></Suspense>
      <button type="button" onClick={() => { onClose(); openNewEvent() }} className="flex min-h-10 items-center text-lume-body font-medium text-accent-2 hover:text-fg">
        Preencher os campos
      </button>
    </div>
  )
}
