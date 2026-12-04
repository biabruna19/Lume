import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { SectionTitle } from '@/components/ui/page-header'

import type { Day } from './days'
import { HabitEditorSheet, type HabitTarget } from './habit-editor'
import { HabitDetailSheet, HabitRow } from './habit-row'
import { habitIsDoneOn, indexLogs, isDue, useHabitLogs, useHabits, type Habit } from './habits'
import { RoutineCard, RoutineEditorSheet, type RoutineTarget } from './routine-ui'
import { isRoutineDay, routineLogs, useRoutineLogs, useRoutines } from './routines'

/** Aba Hoje: rotinas e hábitos do dia (só aparecem se existirem). */
export function TodayRoutinesAndHabits({ today }: { today: Day }) {
  const routines = useRoutines().filter((r) => isRoutineDay(r, today))
  useRoutineLogs()
  const habits = useHabits().filter((h) => !h.archivedAt && isDue(h, today))
  const idx = indexLogs(useHabitLogs())
  const [detail, setDetail] = useState<Habit | null>(null)
  const [editHabit, setEditHabit] = useState<HabitTarget>(null)
  const [editRoutine, setEditRoutine] = useState<RoutineTarget>(null)
  const doneHabits = habits.filter((h) => habitIsDoneOn(idx, h, today)).length

  return (
    <>
      {routines.length ? (
        <section className="space-y-2.5">
          <SectionTitle action={<Link to="/planner/rotinas" className="text-lume-aux font-medium text-accent-2">Rotinas</Link>}>Rotinas de hoje</SectionTitle>
          <div className="space-y-2">
            {routines.map((r) => (
              <RoutineCard key={r.id} routine={r} done={routineLogs.done(r.id, today)} day={today} onEdit={setEditRoutine} />
            ))}
          </div>
        </section>
      ) : null}
      {habits.length ? (
        <section className="space-y-2.5">
          <SectionTitle action={<Link to="/planner/habitos" className="text-lume-aux font-medium text-accent-2">Hábitos</Link>}>
            Hábitos de hoje <span className="font-normal text-fg-3">· {doneHabits} de {habits.length}</span>
          </SectionTitle>
          <ul className="space-y-2">
            {habits.map((h) => <li key={h.id}><HabitRow habit={h} idx={idx} today={today} onOpen={setDetail} /></li>)}
          </ul>
        </section>
      ) : (
        <Link to="/planner/habitos" className="inline-flex min-h-9 items-center gap-1 text-lume-aux font-medium text-accent-2 hover:text-fg">
          <Plus className="size-3.5" aria-hidden /> Acompanhar um hábito (beber água, ler, treinar…)
        </Link>
      )}
      <HabitDetailSheet habit={detail ? (habits.find((h) => h.id === detail.id) ?? detail) : null} idx={idx} today={today} onClose={() => setDetail(null)} onEdit={(h) => { setDetail(null); setEditHabit(h) }} />
      <HabitEditorSheet target={editHabit} onClose={() => setEditHabit(null)} />
      <RoutineEditorSheet target={editRoutine} onClose={() => setEditRoutine(null)} />
    </>
  )
}
