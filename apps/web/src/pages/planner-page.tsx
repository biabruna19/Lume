import { AlertCircle, ChevronLeft, ChevronRight, CircleCheckBig, Inbox, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { MonthCalendar } from '@/features/agenda/month-calendar'
import { addDays, dayOf, toDate, type Day } from '@/features/planner/days'
import { indexLogs, useHabitLogs, useHabits } from '@/features/planner/habits'
import { ListSheet } from '@/features/planner/list-sheet'
import { PlannerNav } from '@/features/planner/planner-nav'
import { ProductivityCard } from '@/features/planner/productivity-card'
import { weekStats } from '@/features/planner/productivity'
import { TodayRoutinesAndHabits } from '@/features/planner/today-extras'
import { QuickTask } from '@/features/planner/quick-task'
import { openNewTask, openTaskEditor } from '@/features/planner/task-editor-store'
import { ListDot } from '@/features/planner/task-meta'
import { ReorderList } from '@/features/planner/reorder-list'
import { TaskItem } from '@/features/planner/task-row'
import { tasksStore, useTaskLists, useTasks, type Task, type TaskList } from '@/features/planner/tasks-store'
import { checklistOrder, filterByList, groupByDay, monthDays, overdue, progress, tasksOn, undated, weekDays, type Progress } from '@/features/planner/views'
import { monthNames, monthShort, weekdayNames } from '@/lib/dates'

const VIEWS = { hoje: 'Hoje', semana: 'Semana', mes: 'Mês' } as const
type View = keyof typeof VIEWS

/** Planner: checklists de hoje, da semana e do mês, com listas personalizadas. */
export function PlannerPage() {
  const [params, setParams] = useSearchParams()
  const view: View = (params.get('ver') as View) in VIEWS ? (params.get('ver') as View) : 'hoje'
  const listId = params.get('lista')
  const all = useTasks()
  const lists = useTaskLists()
  const activeList = lists.find((l) => l.id === listId) ?? null
  const tasks = filterByList(all, activeList?.id ?? null)
  const [today] = useState(() => dayOf(new Date()))
  const [selected, setSelected] = useState<Day>(today)
  const [weekAnchor, setWeekAnchor] = useState<Day>(today)
  const [listSheet, setListSheet] = useState<TaskList | 'new' | null>(null)

  const set = (key: string, value: string | null) =>
    setParams((p) => {
      const next = new URLSearchParams(p)
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    }, { replace: true })

  const defaultDue = view === 'hoje' ? today : view === 'mes' ? selected : undefined
  const open = (id: string) => openTaskEditor(id)

  return (
    <div className="space-y-5 lg:max-w-3xl">
      <div className="space-y-2">
        <PageHeader title="Planner" />
        <PlannerNav />
      </div>
      <QuickTask key={`${view}-${defaultDue}`} defaultDue={defaultDue} />

      <div role="tablist" aria-label="Visualização" className="grid grid-cols-3 gap-1 rounded-full border border-line bg-surface p-1">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => set('ver', v === 'hoje' ? null : v)}
            className={`min-h-10 rounded-full text-lume-body font-medium transition ${view === v ? 'bg-accent text-on-accent shadow-[var(--lume-shadow-glow)]' : 'text-fg-2 hover:text-fg'}`}>
            {VIEWS[v]}
          </button>
        ))}
      </div>

      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Listas">
        <ListChip active={!activeList} onClick={() => set('lista', null)}>Todas</ListChip>
        {lists.map((l) => (
          <ListChip key={l.id} active={activeList?.id === l.id} onClick={() => set('lista', activeList?.id === l.id ? null : l.id)}>
            <ListDot color={l.color} /> {l.name}
          </ListChip>
        ))}
        {activeList ? (
          <button type="button" onClick={() => setListSheet(activeList)} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-lume-aux font-medium text-accent-2 hover:text-fg">
            <Pencil className="size-3.5" aria-hidden /> Editar lista
          </button>
        ) : null}
        <button type="button" onClick={() => setListSheet('new')} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full border border-dashed border-line-strong px-3 text-lume-aux font-medium text-fg-2 hover:text-fg">
          <Plus className="size-3.5" aria-hidden /> Lista
        </button>
      </div>

      {view === 'hoje' ? <TodayView tasks={tasks} lists={lists} today={today} open={open} /> : null}
      {view === 'semana' ? <WeekView tasks={tasks} lists={lists} today={today} anchor={weekAnchor} setAnchor={setWeekAnchor} open={open} listId={activeList?.id ?? null} /> : null}
      {view === 'mes' ? <MonthView tasks={tasks} lists={lists} today={today} selected={selected} setSelected={setSelected} open={open} listId={activeList?.id ?? null} /> : null}

      <ListSheet target={listSheet} onClose={() => setListSheet(null)} onSaved={(id) => set('lista', id)} />
    </div>
  )
}

type ViewProps = { tasks: Task[]; lists: TaskList[]; today: Day; open: (id: string) => void }

function TodayView({ tasks, lists, today, open }: ViewProps) {
  const late = overdue(tasks, today)
  const todays = checklistOrder(tasksOn(tasks, today, today))
  const inbox = checklistOrder(undated(tasks)).filter((t) => !t.completedAt)
  return (
    <div className="space-y-6">
      {late.length ? (
        <section className="space-y-2.5" aria-labelledby="atrasadas">
          <div className="flex items-center justify-between gap-3">
            <h2 id="atrasadas" className="inline-flex items-center gap-1.5 text-lume-section font-semibold">
              <AlertCircle className="size-5 text-[var(--lume-coral)]" aria-hidden /> Atrasadas <span className="font-normal text-fg-3">({late.length})</span>
            </h2>
            <button type="button" onClick={() => tasksStore.reschedule(late.map((t) => t.id), today)} className="inline-flex min-h-9 items-center rounded-full px-3 text-lume-aux font-medium text-accent-2 hover:text-fg">
              Mover para hoje
            </button>
          </div>
          <TaskStack tasks={late} lists={lists} today={today} open={open} showDate />
        </section>
      ) : null}

      <section className="space-y-2.5">
        <SectionTitle>Hoje <span className="font-normal text-fg-3">· {weekdayNames[toDate(today).getDay()].replace('-feira', '')}, {Number(today.slice(8))} de {monthShort[Number(today.slice(5, 7)) - 1].toLowerCase()}</span></SectionTitle>
        {todays.length ? (
          <>
            <ProgressBar p={progress(todays)} label="de hoje" />
            <TaskStack tasks={todays} lists={lists} today={today} open={open} reorder />
          </>
        ) : (
          <EmptyState icon={CircleCheckBig} title="Nada planejado para hoje" description='Escreva acima, por exemplo "Mercado 18h" ou "Ler 20 páginas".' />
        )}
      </section>

      <TodayRoutinesAndHabits today={today} />

      {inbox.length ? (
        <section className="space-y-2.5">
          <SectionTitle>
            <span className="inline-flex items-center gap-1.5"><Inbox className="size-5 text-fg-3" aria-hidden /> Sem data <span className="font-normal text-fg-3">({inbox.length})</span></span>
          </SectionTitle>
          <TaskStack tasks={inbox} lists={lists} today={today} open={open} reorder />
        </section>
      ) : null}
    </div>
  )
}

const rangeLabel = (from: Day, to: Day) => {
  const f = (d: Day) => `${Number(d.slice(8))} ${monthShort[Number(d.slice(5, 7)) - 1].toLowerCase()}`
  return `${f(from)} – ${f(to)}`
}

function WeekView({ tasks, lists, today, anchor, setAnchor, open, listId }: ViewProps & { anchor: Day; setAnchor: (d: Day) => void; listId: string | null }) {
  const days = weekDays(anchor)
  const habits = useHabits()
  const idx = indexLogs(useHabitLogs())
  const groups = groupByDay(tasks, days, { today })
  const isCurrent = days.includes(today)
  const late = isCurrent ? overdue(tasks, today).length : 0
  return (
    <div className="space-y-4">
      <Nav label={rangeLabel(days[0], days[6])} sub={isCurrent ? 'Esta semana' : undefined} onPrev={() => setAnchor(addDays(anchor, -7))} onNext={() => setAnchor(addDays(anchor, 7))}
        onToday={isCurrent ? undefined : () => setAnchor(today)} prevLabel="Semana anterior" nextLabel="Próxima semana" />
      <ProgressBar p={progress(groups.flatMap((g) => g.tasks))} label="da semana" />
      {late ? <LateNote count={late} /> : null}
      <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
        {groups.map(({ day, tasks: list }) => (
          <section key={day} className="space-y-2" aria-label={dayTitle(day, today)}>
            <div className="flex items-center justify-between gap-2">
              <h3 className={`text-lume-card font-semibold ${day === today ? 'text-accent-2' : day < today ? 'text-fg-2' : ''}`}>{dayTitle(day, today)}</h3>
              <button type="button" onClick={() => openNewTask({ dueOn: day, listId })} aria-label={`Nova tarefa para ${dayTitle(day, today)}`}
                className="grid size-9 place-items-center rounded-full text-fg-3 hover:bg-surface-2 hover:text-fg">
                <Plus className="size-4" aria-hidden />
              </button>
            </div>
            {list.length ? <TaskStack tasks={list} lists={lists} today={today} open={open} reorder /> : <p className="rounded-[var(--lume-radius-md)] border border-dashed border-line px-4 py-2.5 text-lume-aux text-fg-3">Nada planejado</p>}
          </section>
        ))}
      </div>
      {days[0] <= today ? <ProductivityCard stats={weekStats(tasks, habits, idx, days, today)} today={today} /> : null}
    </div>
  )
}

function MonthView({ tasks, lists, today, selected, setSelected, open, listId }: ViewProps & { selected: Day; setSelected: (d: Day) => void; listId: string | null }) {
  const [month, setMonth] = useState(() => new Date(toDate(selected).getFullYear(), toDate(selected).getMonth(), 1))
  const days = monthDays(dayOf(month))
  const monthTasks = days.flatMap((d) => tasksOn(tasks, d, today))
  const counts = new Map(days.map((d) => [d, tasksOn(tasks, d, today).filter((t) => !t.completedAt).length]))
  const dayTasks = checklistOrder(tasksOn(tasks, selected, today))
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <LumeSurface radius="lg" className="p-4">
          <MonthCalendar month={month} selected={toDate(selected)} today={toDate(today)} onChangeMonth={setMonth}
            onSelectDay={(d) => { setSelected(dayOf(d)); if (d.getMonth() !== month.getMonth()) setMonth(new Date(d.getFullYear(), d.getMonth(), 1)) }}
            marks={(d) => counts.get(dayOf(d)) ?? 0} />
        </LumeSurface>
        <ProgressBar p={progress(monthTasks)} label={`de ${monthNames[month.getMonth()].toLowerCase()}`} />
      </div>
      <section className="min-w-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lume-section font-semibold">{dayTitle(selected, today)}</h2>
          <button type="button" onClick={() => openNewTask({ dueOn: selected, listId })} className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-lume-aux font-medium text-accent-2 hover:text-fg">
            <Plus className="size-3.5" aria-hidden /> Tarefa
          </button>
        </div>
        {dayTasks.length ? (
          <TaskStack tasks={dayTasks} lists={lists} today={today} open={open} reorder />
        ) : (
          <EmptyState icon={CircleCheckBig} title="Nenhuma tarefa neste dia" description="Toque em um dia do calendário para ver ou planejar." />
        )}
      </section>
    </div>
  )
}

const dayTitle = (day: Day, today: Day) => {
  const d = toDate(day)
  const base = `${weekdayNames[d.getDay()].replace('-feira', '')}, ${d.getDate()} de ${monthShort[d.getMonth()].toLowerCase()}`
  return day === today ? `Hoje · ${base}` : day === addDays(today, 1) ? `Amanhã · ${base}` : base
}

/**
 * Lista de tarefas. Com `reorder`, as pendentes sem horário podem ser arrastadas
 * (as com horário seguem a hora; as concluídas ficam no fim).
 */
function TaskStack({ tasks, lists, today, open, showDate, reorder = false }: ViewProps & { showDate?: boolean; reorder?: boolean }) {
  const item = (t: Task, handle?: React.ReactNode) => <TaskItem task={t} lists={lists} today={today} onOpen={open} showDate={showDate} handle={handle} />
  const plain = (list: Task[]) =>
    list.length ? (
      <ul className="space-y-2">
        {list.map((t) => <li key={t.id}>{item(t)}</li>)}
      </ul>
    ) : null
  const movable = reorder ? tasks.filter((t) => !t.completedAt && !t.dueTime) : []
  if (movable.length < 2) return plain(tasks)
  const move = (id: string, to: number) => {
    const ids = movable.map((t) => t.id).filter((x) => x !== id)
    ids.splice(to, 0, id)
    tasksStore.reorder(ids)
  }
  return (
    <div className="space-y-2">
      {plain(tasks.filter((t) => !t.completedAt && t.dueTime))}
      <ReorderList items={movable} label={(t) => t.title} onMove={move} render={(t, handle) => item(t, handle)} />
      {plain(tasks.filter((t) => t.completedAt))}
    </div>
  )
}

/** Progresso do checklist: texto + barra (o número nunca depende só da cor). */
function ProgressBar({ p, label }: { p: Progress; label: string }) {
  if (!p.total) return null
  return (
    <div className="space-y-1.5">
      <p className="flex justify-between text-lume-aux text-fg-2">
        <span><b className="font-semibold text-fg">{p.done} de {p.total}</b> {p.total === 1 ? 'tarefa' : 'tarefas'} {label} {p.total === 1 ? 'concluída' : 'concluídas'}</span>
        <span className="tabular-nums">{p.pct}%</span>
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.done} aria-label={`Progresso ${label}`}>
        <div className="lume-grad-button h-full rounded-full transition-[width] duration-500" style={{ width: `${p.pct}%` }} />
      </div>
    </div>
  )
}

function LateNote({ count }: { count: number }) {
  return (
    <p className="flex items-center gap-1.5 text-lume-aux text-fg-2">
      <AlertCircle className="size-4 text-[var(--lume-coral)]" aria-hidden />
      {count} {count === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'} na aba Hoje.
    </p>
  )
}

function Nav({ label, sub, onPrev, onNext, onToday, prevLabel, nextLabel }: { label: string; sub?: string; onPrev: () => void; onNext: () => void; onToday?: () => void; prevLabel: string; nextLabel: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <button type="button" aria-label={prevLabel} onClick={onPrev} className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2 active:scale-90">
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <div className="text-center" aria-live="polite">
        <p className="text-lume-card font-semibold">{label}</p>
        {sub ? <p className="text-lume-aux text-fg-3">{sub}</p> : onToday ? <button type="button" onClick={onToday} className="text-lume-aux font-medium text-accent-2">Voltar para esta semana</button> : null}
      </div>
      <button type="button" aria-label={nextLabel} onClick={onNext} className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2 active:scale-90">
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  )
}

function ListChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-lume-aux font-medium transition ${active ? 'bg-fg text-bg' : 'border border-line bg-surface text-fg-2 hover:text-fg'}`}>
      {children}
    </button>
  )
}
