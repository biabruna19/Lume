import { CalendarDays, ListChecks, ListOrdered, Plus, Wallet } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { Sheet } from '@/components/ui/sheet'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { openEvent } from '@/features/agenda/event-editor-store'
import { useEvents } from '@/features/agenda/events-store'
import { RecurringForm } from '@/features/finance/plans-section'
import { recurringStore, useRecurring } from '@/features/finance/recurring-store'
import { autoRoutine, type AutoItem } from '@/features/planner/auto-routine'
import { dayOf } from '@/features/planner/days'
import { PlannerNav } from '@/features/planner/planner-nav'
import { RoutineCard, RoutineEditorSheet, type RoutineTarget } from '@/features/planner/routine-ui'
import { describeDays, isRoutineDay, routineLogs, useRoutineLogs, useRoutines, type Routine } from '@/features/planner/routines'
import { openTaskEditor } from '@/features/planner/task-editor-store'
import { listColorValue } from '@/features/planner/task-style'
import { useTasks } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

/**
 * Rotinas: as de hoje para marcar; as outras com seus dias. O que já se repete na Agenda,
 * em Finanças (contas e entradas fixas) e no Planner entra junto, sozinho (auto-routine.ts).
 */
export function RoutinesPage() {
  const all = useRoutines()
  useRoutineLogs()
  const [today] = useState(() => dayOf(new Date()))
  const [now] = useState(() => new Date())
  const [edit, setEdit] = useState<RoutineTarget>(null)
  const [fixedId, setFixedId] = useState<string | null>(null)
  const auto = autoRoutine({ events: useEvents(), fixed: useRecurring(), tasks: useTasks(), today })
  const todays = all.filter((r) => isRoutineDay(r, today))
  const others = all.filter((r) => !isRoutineDay(r, today))
  const autoToday = auto.filter((it) => it.today)
  const autoOthers = auto.filter((it) => !it.today)
  const openAuto = (it: AutoItem) => (it.source === 'event' ? openEvent(it.refId) : it.source === 'task' ? openTaskEditor(it.refId) : setFixedId(it.refId))
  const fixed = fixedId ? recurringStore.get(fixedId) : undefined
  return (
    <div className="space-y-5 lg:max-w-3xl">
      <div className="space-y-2">
        <PageHeader title="Planner" />
        <PlannerNav />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-lume-body text-fg-2">Sua rotina: o que você monta e o que já se repete no app.</p>
        <button type="button" onClick={() => setEdit('new')} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-accent px-4 text-lume-body font-medium text-on-accent">
          <Plus className="size-4" aria-hidden /> Rotina
        </button>
      </div>
      {!all.length && !auto.length ? <EmptyState icon={ListOrdered} title="Nenhuma rotina ainda" description='Ex.: "Manhã, 6h30: alongar, café, revisar o dia". O que se repete na Agenda e as contas fixas também entram aqui sozinhos.' /> : null}
      {todays.length || autoToday.length ? (
        <section className="space-y-2.5">
          <SectionTitle>Hoje</SectionTitle>
          {todays.map((r) => <RoutineCard key={r.id} routine={r} done={routineLogs.done(r.id, today)} day={today} onEdit={setEdit} defaultOpen />)}
          {autoToday.length ? <ul className="space-y-2">{autoToday.map((it) => <li key={it.key}><AutoRow item={it} onOpen={openAuto} /></li>)}</ul> : null}
        </section>
      ) : null}
      {others.length || autoOthers.length ? (
        <section className="space-y-2.5">
          <SectionTitle>Outros dias</SectionTitle>
          <ul className="space-y-2">
            {others.map((r) => <li key={r.id}><RoutineSummary routine={r} onOpen={setEdit} /></li>)}
            {autoOthers.map((it) => <li key={it.key}><AutoRow item={it} onOpen={openAuto} /></li>)}
          </ul>
        </section>
      ) : null}
      <RoutineEditorSheet target={edit} onClose={() => setEdit(null)} />
      <Sheet open={!!fixed} onClose={() => setFixedId(null)} title="Conta fixa">
        {fixed ? <RecurringForm today={now} item={fixed} onDone={() => setFixedId(null)} /> : null}
      </Sheet>
    </div>
  )
}

const autoIcon = { event: CalendarDays, fixed: Wallet, task: ListChecks } as const

/** Item que se repete em outro lugar do app; tocar abre a edição do original. */
function AutoRow({ item, onOpen }: { item: AutoItem; onOpen: (it: AutoItem) => void }) {
  const Icon = autoIcon[item.source]
  return (
    <LumeSurface radius="md">
      <button type="button" onClick={() => onOpen(item)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-2"><Icon className="size-[1.1rem]" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lume-card font-medium">{item.title}</span>
          <span className="block truncate text-lume-aux text-fg-3">{item.label} · {item.when}{item.amountCents ? ` · ${formatCents(item.amountCents)}` : ''}</span>
        </span>
      </button>
    </LumeSurface>
  )
}

function RoutineSummary({ routine, onOpen }: { routine: Routine; onOpen: (r: Routine) => void }) {
  return (
    <LumeSurface radius="md">
      <button type="button" onClick={() => onOpen(routine)} className={`flex w-full items-center gap-3 px-4 py-3 text-left ${routine.archivedAt ? 'opacity-60' : ''}`}>
        <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: listColorValue[routine.color] }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lume-card font-medium">{routine.name}</span>
          <span className="block text-lume-aux text-fg-3">
            {routine.archivedAt ? 'Pausada' : describeDays(routine.days)}{routine.time ? ` · ${routine.time}` : ''} · {routine.steps.length} {routine.steps.length === 1 ? 'passo' : 'passos'}
          </span>
        </span>
      </button>
    </LumeSurface>
  )
}
