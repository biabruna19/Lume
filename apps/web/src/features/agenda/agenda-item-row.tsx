import { Check, MapPin, Repeat } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { shortDay } from '@/features/planner/parse-task'
import { openTaskEditor } from '@/features/planner/task-editor-store'
import { listColorValue } from '@/features/planner/task-style'
import { tasksStore } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

import type { AgendaItem } from './agenda-items'
import { openEvent } from './event-editor-store'
import { kindIcon } from './event-style'
import { eventsStore, kindLabel } from './events-store'

const extraLabel: Record<string, string> = { task: 'Tarefa', statement: 'Fatura do cartão', goal: 'Prazo da meta', project_start: 'Início do projeto', project_end: 'Entrega do projeto' }
const label = (it: AgendaItem) => extraLabel[it.kind] ?? kindLabel[it.kind as keyof typeof kindLabel]

/** Itens que abrem uma página (fatura, meta, projeto) em vez de um editor. */
const linkTo = (it: AgendaItem) =>
  it.source === 'statement' ? `/financas/cartao/${it.refId}` : it.source === 'goal' ? `/metas/${it.refId}` : it.source === 'project' ? `/metas/projetos/${it.refId}` : null

/**
 * Um item da Agenda (compromisso, tarefa com horário ou fatura).
 * Tocar abre o lugar onde ele é editado; o círculo à direita conclui a tarefa
 * ou marca a conta como paga.
 */
export function AgendaItemRow({ item, today, showDay = false }: { item: AgendaItem; today: string; showDay?: boolean }) {
  const Icon = kindIcon[item.kind]
  const color = listColorValue[item.color]
  // Compromisso = cartão cheio. Tarefa = cartão tracejado, com o círculo para concluir.
  const isTask = item.source === 'task'
  const time = item.time ? (
    <>
      <span className="text-lume-body font-medium tabular-nums text-fg">{item.time}</span>
      {item.endTime ? <span className="text-lume-aux tabular-nums text-fg-3">{item.endTime}</span> : null}
    </>
  ) : item.part && item.part.n === item.part.of && item.endTime ? (
    <><span className="text-lume-aux text-fg-3">até</span><span className="text-lume-body font-medium tabular-nums">{item.endTime}</span></>
  ) : (
    <span className="text-lume-aux leading-tight text-fg-3">Dia todo</span>
  )

  const meta = [
    showDay ? <span key="d">{shortDay(item.day, today)}</span> : null,
    isTask ? <span key="k" className="rounded-full border border-line-strong px-1.5 leading-5 text-fg-2">Tarefa</span> : <span key="k">{label(item)}</span>,
    item.amountCents != null && item.amountCents > 0 ? <span key="v" className="tabular-nums">{formatCents(item.amountCents)}</span> : null,
    item.part ? <span key="p">Dia {item.part.n} de {item.part.of}</span> : null,
    item.location ? <span key="l" className="inline-flex min-w-0 items-center gap-0.5"><MapPin className="size-3 shrink-0" aria-hidden /><span className="truncate">{item.location}</span></span> : null,
    item.repeats ? <span key="r" className="inline-flex items-center"><Repeat className="size-3" aria-hidden /><span className="sr-only">Repete</span></span> : null,
    item.overdue ? <span key="o" className="font-medium text-warning">Vencida</span> : null,
    item.done && item.source !== 'task' ? <span key="ok" className="font-medium text-success">{item.source === 'goal' ? 'Concluída' : item.source === 'project' ? 'Concluído' : 'Paga'}</span> : null,
  ].filter(Boolean)

  const body = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-[0.7rem]" style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color }}>
        <Icon className="size-[1.1rem]" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-lume-card font-medium ${item.done ? 'text-fg-2 line-through decoration-fg-3' : ''}`}>{item.title}</span>
        <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-lume-aux text-fg-3">{meta}</span>
      </span>
    </>
  )

  const Box = isTask ? TaskBox : LumeSurface
  return (
    <Box radius="md" className="flex items-stretch gap-3 py-2.5 pl-3 pr-2">
      <span className="flex w-11 shrink-0 flex-col justify-center text-center">{time}</span>
      <span className="w-[3px] shrink-0 rounded-full" style={{ background: color }} aria-hidden />
      {linkTo(item) ? (
        <Link to={linkTo(item)!} className="flex min-w-0 flex-1 items-center gap-3 text-left">{body}</Link>
      ) : (
        <button type="button" onClick={() => (item.source === 'task' ? openTaskEditor(item.refId) : openEvent(item.refId))}
          className="flex min-w-0 flex-1 items-center gap-3 text-left">
          {body}
        </button>
      )}
      {item.source === 'task' || item.kind === 'bill' ? (
        <button type="button" role="checkbox" aria-checked={item.done}
          aria-label={item.source === 'task' ? `Concluir ${item.title}` : `${item.title}: marcar como paga`}
          onClick={() => (item.source === 'task' ? tasksStore.toggleDone(item.refId) : eventsStore.togglePaid(item.refId, item.occurrence!))}
          className="grid size-11 shrink-0 place-items-center self-center">
          <span className={`grid size-[1.375rem] place-items-center rounded-full border-[1.5px] transition active:scale-90 ${item.done ? 'lume-grad-button border-transparent' : 'border-accent-2/70'}`}>
            {item.done ? <Check className="size-3.5 text-white" strokeWidth={3} aria-hidden /> : null}
          </span>
        </button>
      ) : null}
    </Box>
  )
}

function TaskBox({ className, children }: { radius: 'md'; className: string; children: ReactNode }) {
  return <div className={`rounded-[var(--lume-radius-md)] border border-dashed border-line-strong ${className}`}>{children}</div>
}
