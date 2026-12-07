import type { CSSProperties, ReactNode } from 'react'
import { AlertCircle, Repeat } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'


import { dayOf } from './days'
import { habitIsDoneOn, indexLogs, isDue, useHabitLogs, useHabits } from './habits'
import { openTaskEditor } from './task-editor-store'
import { TaskItem } from './task-row'
import { useTaskLists, useTasks } from './tasks-store'
import { checklistOrder, overdue, progress, tasksOn } from './views'

const MAX = 5

/** "Meu Dia" no Início: o checklist de hoje (até 5) e o aviso de atrasadas. */
export function MyDay({ title, style }: { title: ReactNode; style?: CSSProperties }) {
  const tasks = useTasks()
  const lists = useTaskLists()
  const [today] = useState(() => dayOf(new Date()))
  const todays = checklistOrder(tasksOn(tasks, today, today))
  const late = overdue(tasks, today).length
  const p = progress(todays)
  const shown = todays.slice(0, MAX)
  const habits = useHabits().filter((h) => !h.archivedAt && isDue(h, today))
  const idx = indexLogs(useHabitLogs())
  const habitsDone = habits.filter((h) => habitIsDoneOn(idx, h, today)).length

  // no Início só aparece o que existe: sem tarefas de hoje, atrasadas ou hábitos, some
  if (!todays.length && !late && !habits.length) return null
  return (
    <section className="animate-rise space-y-3" style={style}>
      {title}
    <div className="space-y-2">
      {late ? (
        <Link to="/planner" className="flex items-center gap-1.5 px-1 text-lume-aux text-fg-2 hover:text-fg">
          <AlertCircle className="size-4 text-[var(--lume-coral)]" aria-hidden />
          {late} {late === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'}
        </Link>
      ) : null}
      {shown.length ? (
        <>
          <p className="px-1 text-lume-aux text-fg-2"><b className="font-semibold text-fg">{p.done} de {p.total}</b> concluídas hoje</p>
          <ul className="space-y-2">
            {shown.map((t) => (
              <li key={t.id}><TaskItem task={t} lists={lists} today={today} onOpen={openTaskEditor} /></li>
            ))}
          </ul>
          {todays.length > MAX ? <Link to="/planner" className="block px-1 text-lume-aux font-medium text-accent-2">+ {todays.length - MAX} no Planner</Link> : null}
        </>
      ) : null}
      {habits.length ? (
        <Link to="/planner" className="flex items-center gap-1.5 px-1 text-lume-aux text-fg-2 hover:text-fg">
          <Repeat className="size-4 text-accent-2" aria-hidden />
          Hábitos de hoje: <b className="font-semibold text-fg">{habitsDone} de {habits.length}</b>
        </Link>
      ) : null}
    </div>
    </section>
  )
}
