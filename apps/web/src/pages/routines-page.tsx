import { CalendarDays, ListChecks, ListOrdered, Plus, Repeat, Wallet } from 'lucide-react'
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

/** Rotinas: as de hoje para marcar; as outras com seus dias. */
export function RoutinesPage() {
  const all = useRoutines()
  useRoutineLogs()
  const [today] = useState(() => dayOf(new Date()))
  const [edit, setEdit] = useState<RoutineTarget>(null)
  const todays = all.filter((r) => isRoutineDay(r, today))
  const others = all.filter((r) => !isRoutineDay(r, today))
  return (
    <div className="space-y-5 lg:max-w-3xl">
      <div className="space-y-2">
        <PageHeader title="Planner" />
        <PlannerNav />
      </div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-lume-body text-fg-2">Sequências com horário e dias, como a rotina da manhã.</p>
        <button type="button" onClick={() => setEdit('new')} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-accent px-4 text-lume-body font-medium text-on-accent">
          <Plus className="size-4" aria-hidden /> Rotina
        </button>
      </div>
      {!all.length ? <EmptyState icon={ListOrdered} title="Nenhuma rotina ainda" description='Ex.: "Manhã, 6h30: alongar, café, revisar o dia". Ela aparece na aba Hoje nos dias escolhidos.' /> : null}
      {todays.length ? (
        <section className="space-y-2.5">
          <SectionTitle>Hoje</SectionTitle>
          {todays.map((r) => <RoutineCard key={r.id} routine={r} done={routineLogs.done(r.id, today)} day={today} onEdit={setEdit} defaultOpen />)}
        </section>
      ) : null}
      {others.length ? (
        <section className="space-y-2.5">
          <SectionTitle>Outros dias e pausadas</SectionTitle>
          <ul className="space-y-2">{others.map((r) => <li key={r.id}><RoutineSummary routine={r} onOpen={setEdit} /></li>)}</ul>
        </section>
      ) : null}
      <AutoRoutineSection today={today} />
      <RoutineEditorSheet target={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

const autoIcon = { event: CalendarDays, fixed: Wallet, task: ListChecks } as const

/** O que já se repete na Agenda, em Finanças e no Planner entra aqui sozinho. Tocar abre a edição do original. */
function AutoRoutineSection({ today }: { today: string }) {
  const events = useEvents()
  const fixed = useRecurring()
  const tasks = useTasks()
  const [fixedId, setFixedId] = useState<string | null>(null)
  const [now] = useState(() => new Date())
  const items = autoRoutine({ events, fixed, tasks, today })
  const open = (it: AutoItem) => (it.source === 'event' ? openEvent(it.refId) : it.source === 'task' ? openTaskEditor(it.refId) : setFixedId(it.refId))
  const editing = fixedId ? recurringStore.get(fixedId) : undefined
  return (
    <section className="space-y-2.5" aria-labelledby="auto-rotina">
      <SectionTitle><span id="auto-rotina">Se repete sozinho</span></SectionTitle>
      <p className="text-lume-body text-fg-2">Compromissos, contas fixas e tarefas que se repetem entram aqui sozinhos. Toque para alterar.</p>
      {items.length ? (
        <LumeSurface radius="md" className="divide-y divide-line">
          {items.map((it) => {
            const Icon = autoIcon[it.source]
            return (
              <button key={it.key} type="button" onClick={() => open(it)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-2">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-2"><Icon className="size-[1.1rem]" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-lume-card font-medium">{it.title}</span>
                    {it.today ? <span className="shrink-0 rounded-full bg-accent px-2 text-lume-aux font-medium leading-5 text-on-accent">Hoje</span> : null}
                  </span>
                  <span className="block truncate text-lume-aux text-fg-3">{it.label} · {it.when}{it.amountCents ? ` · ${formatCents(it.amountCents)}` : ''}</span>
                </span>
              </button>
            )
          })}
        </LumeSurface>
      ) : (
        <EmptyState icon={Repeat} title="Nada se repete ainda" description='Ex.: na Agenda, "salário todo dia 5"; em Finanças, uma conta fixa como o aluguel.' />
      )}
      <Sheet open={!!editing} onClose={() => setFixedId(null)} title="Conta fixa">
        {editing ? <RecurringForm today={now} item={editing} onDone={() => setFixedId(null)} /> : null}
      </Sheet>
    </section>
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
