import { CalendarDays, ListChecks, ListOrdered, Plus, Wallet } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { Sheet } from '@/components/ui/sheet'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { openEvent } from '@/features/agenda/event-editor-store'
import { useEvents } from '@/features/agenda/events-store'
import { RecurringForm } from '@/features/finance/plans-section'
import { recurringStore, useRecurring } from '@/features/finance/recurring-store'
import { autoRoutine, type AutoItem } from '@/features/planner/auto-routine'
import { dayOf, toDate } from '@/features/planner/days'
import { PlannerNav } from '@/features/planner/planner-nav'
import { RoutineCard, RoutineEditorSheet, type RoutineTarget } from '@/features/planner/routine-ui'
import { isRoutineDay, routineLogs, routineProgress, useRoutineLogs, useRoutines, type Routine } from '@/features/planner/routines'
import { openTaskEditor } from '@/features/planner/task-editor-store'
import { listColorValue } from '@/features/planner/task-style'
import { useTasks } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WEEK_LONG = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Com horário primeiro, em ordem; sem horário no fim. */
const byTime = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1)

/**
 * Rotinas: o resumo do dia, a linha do tempo de hoje e o resto da semana. O que já se repete
 * na Agenda, em Finanças (contas e entradas fixas) e no Planner entra junto, sozinho (auto-routine.ts).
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

  // linha do tempo de hoje: rotinas e repetições juntas, por horário
  const timeline: { key: string; time: string | null; node: ReactNode }[] = [
    ...todays.map((r) => ({ key: r.id, time: r.time, node: <RoutineCard routine={r} done={routineLogs.done(r.id, today)} day={today} onEdit={setEdit} defaultOpen /> })),
    ...autoToday.map((it) => ({ key: it.key, time: it.time, node: <AutoRow item={it} onOpen={openAuto} /> })),
  ].sort((a, b) => byTime(a.time, b.time))

  const steps = todays.reduce((acc, r) => {
    const p = routineProgress(r, routineLogs.done(r.id, today))
    return { done: acc.done + p.done, total: acc.total + p.total }
  }, { done: 0, total: 0 })
  const d = toDate(today)

  return (
    <div className="space-y-5 lg:max-w-3xl">
      <div className="space-y-2">
        <PageHeader title="Planner" />
        <PlannerNav />
      </div>

      <LumeSurface radius="lg" className="flex items-center gap-4 p-4">
        <ProgressRing done={steps.done} total={steps.total} />
        <div className="min-w-0 flex-1">
          <p className="text-lume-card font-semibold">{WEEK_LONG[d.getDay()][0].toUpperCase() + WEEK_LONG[d.getDay()].slice(1)}, {d.getDate()} de {MONTHS[d.getMonth()]}</p>
          <p className="text-lume-aux text-fg-3">
            {steps.total ? `${steps.done} de ${steps.total} passos feitos` : 'Nenhuma rotina para hoje'}
            {autoToday.length ? ` · ${autoToday.length} ${autoToday.length === 1 ? 'repetição' : 'repetições'} hoje` : ''}
          </p>
        </div>
        <button type="button" onClick={() => setEdit('new')} aria-label="Nova rotina"
          className="lume-grad-button grid size-11 shrink-0 place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow)] transition active:scale-95">
          <Plus className="size-5" aria-hidden />
        </button>
      </LumeSurface>

      {!all.length && !auto.length ? <EmptyState icon={ListOrdered} title="Nenhuma rotina ainda" description='Ex.: "Manhã, 6h30: alongar, café, revisar o dia". O que se repete na Agenda e as contas fixas também entram aqui sozinhos.' /> : null}

      {timeline.length ? (
        <section className="space-y-3">
          <SectionTitle>Hoje</SectionTitle>
          <ol className="relative space-y-3 before:absolute before:bottom-3 before:left-[1.4rem] before:top-3 before:w-px before:bg-line">
            {timeline.map((t) => (
              <li key={t.key} className="relative grid grid-cols-[2.8rem_1fr] items-start gap-2">
                <span className="relative z-10 mt-3 justify-self-center rounded-full bg-bg px-1 text-lume-aux font-medium tabular-nums text-fg-2">{t.time ?? '·'}</span>
                <div className="min-w-0">{t.node}</div>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {others.length || autoOthers.length ? (
        <section className="space-y-3">
          <SectionTitle>Na semana</SectionTitle>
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

function ProgressRing({ done, total }: { done: number; total: number }) {
  const pct = total ? done / total : 0
  const r = 22
  const c = 2 * Math.PI * r
  return (
    <span className="relative grid size-14 shrink-0 place-items-center" role="img" aria-label={total ? `${Math.round(pct * 100)}% da rotina de hoje` : 'Sem rotina hoje'}>
      <svg viewBox="0 0 52 52" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="26" cy="26" r={r} fill="none" stroke="var(--line)" strokeWidth="5" />
        <circle cx="26" cy="26" r={r} fill="none" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <span className="text-lume-aux font-semibold tabular-nums">{total ? `${Math.round(pct * 100)}%` : '—'}</span>
    </span>
  )
}

/** Dias da semana em que a rotina acontece (D S T Q Q S S). */
function WeekDots({ days }: { days: number[] }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {WEEK.map((l, i) => (
        <span key={i} className={`grid size-5 place-items-center rounded-full text-[0.65rem] font-semibold ${days.includes(i) ? 'bg-accent-soft text-accent-2' : 'text-fg-3'}`}>{l}</span>
      ))}
    </span>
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
        <span className="min-w-0 flex-1 space-y-1">
          <span className="block truncate text-lume-card font-medium">{routine.name}</span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lume-aux text-fg-3">
            {routine.archivedAt ? <span>Pausada</span> : <WeekDots days={routine.days} />}
            <span>{routine.time ? `${routine.time} · ` : ''}{routine.steps.length} {routine.steps.length === 1 ? 'passo' : 'passos'}</span>
          </span>
        </span>
      </button>
    </LumeSurface>
  )
}
