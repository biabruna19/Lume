import { Plus, Repeat } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { dayOf } from '@/features/planner/days'
import { HabitEditorSheet, type HabitTarget } from '@/features/planner/habit-editor'
import { habitIcon } from '@/features/planner/habit-icons'
import { HabitDetailSheet, HabitRow, WeekDots } from '@/features/planner/habit-row'
import { completionRate, describeSchedule, HABIT_TEMPLATES, habitsStore, indexLogs, isDue, parseSchedule, useHabitLogs, useHabits, type Habit } from '@/features/planner/habits'
import { PlannerNav } from '@/features/planner/planner-nav'
import { ReorderList } from '@/features/planner/reorder-list'

/** Hábitos: de hoje, os demais da semana e os pausados, com sequência e histórico. */
export function HabitsPage() {
  const all = useHabits()
  const idx = indexLogs(useHabitLogs())
  const [today] = useState(() => dayOf(new Date()))
  const [detailId, setDetailId] = useState<string | null>(null)
  const [edit, setEdit] = useState<HabitTarget>(null)
  const active = all.filter((h) => !h.archivedAt)
  const paused = all.filter((h) => h.archivedAt)
  const detail = all.find((h) => h.id === detailId) ?? null
  const open = (h: Habit) => setDetailId(h.id)
  // modelos que ainda não viraram hábito (até 3 depois do primeiro hábito)
  const ideas = HABIT_TEMPLATES.filter((t) => !all.some((h) => h.name.toLowerCase() === t.name.toLowerCase())).slice(0, active.length ? 3 : 5)

  return (
    <div className="space-y-5 lg:max-w-3xl">
      <div className="space-y-2">
        <PageHeader title="Planner" />
        <PlannerNav />
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-lume-body text-fg-2">Marque o que fez. A sequência e o histórico se montam sozinhos.</p>
        <button type="button" onClick={() => setEdit({})} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-accent px-4 text-lume-body font-medium text-on-accent">
          <Plus className="size-4" aria-hidden /> Hábito
        </button>
      </div>

      {active.length ? (
        <section className="space-y-2.5" aria-label="Hábitos ativos">
          <ReorderList items={active} label={(h) => h.name} onMove={(id, to) => habitsStore.move(id, to)}
            render={(h, handle) => (
              <div className="flex items-stretch gap-1">
                <div className="flex items-center">{handle}</div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  {isDue(h, today) ? (
                    <HabitRow habit={h} idx={idx} today={today} onOpen={open} />
                  ) : (
                    <NotToday habit={h} onOpen={open} />
                  )}
                  <div className="flex items-center justify-between gap-2 px-1">
                    <WeekDots habit={h} idx={idx} today={today} />
                    <span className="whitespace-nowrap text-lume-aux text-fg-3" title={describeSchedule(parseSchedule(h.schedule)!)}>{completionRate(idx, h, today).pct}% em 30 dias</span>
                  </div>
                </div>
              </div>
            )} />
        </section>
      ) : (
        <EmptyState icon={Repeat} title="Nenhum hábito ainda" description="Comece por um modelo ou crie o seu. Você ajusta frequência e meta." />
      )}

      {ideas.length ? (
        <section className="space-y-2.5">
          {active.length ? <SectionTitle>Ideias para começar</SectionTitle> : null}
          <div className="grid gap-2 sm:grid-cols-2">
            {ideas.map(({ hint, ...t }) => {
              const Icon = habitIcon[t.icon].icon
              return (
                <button key={t.name} type="button" onClick={() => setEdit({ ...t, template: true })}
                  className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-dashed border-line-strong px-4 py-3 text-left hover:bg-surface-2">
                  <Icon className="size-5 text-accent-2" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-lume-card font-medium">{t.name}</span>
                    <span className="block text-lume-aux text-fg-3">{hint}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ) : null}

      {paused.length ? (
        <section className="space-y-2.5">
          <SectionTitle>Pausados</SectionTitle>
          <ul className="space-y-2">
            {paused.map((h) => <li key={h.id}><NotToday habit={h} onOpen={open} label="Pausado" /></li>)}
          </ul>
        </section>
      ) : null}

      <HabitDetailSheet habit={detail} idx={idx} today={today} onClose={() => setDetailId(null)} onEdit={(h) => { setDetailId(null); setEdit(h) }} />
      <HabitEditorSheet target={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

function NotToday({ habit, onOpen, label = 'Não é para hoje' }: { habit: Habit; onOpen: (h: Habit) => void; label?: string }) {
  const Icon = habitIcon[habit.icon].icon
  return (
    <LumeSurface radius="md" className="opacity-70">
      <button type="button" onClick={() => onOpen(habit)} className="flex w-full items-center gap-3 px-3.5 py-3 text-left" aria-label={`Abrir ${habit.name}`}>
        <span className="grid size-10 shrink-0 place-items-center rounded-[0.8rem] bg-surface-2 text-fg-2"><Icon className="size-5" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lume-card font-medium">{habit.name}</span>
          <span className="block text-lume-aux text-fg-3">{label}</span>
        </span>
      </button>
    </LumeSurface>
  )
}
