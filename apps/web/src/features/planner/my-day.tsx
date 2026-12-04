import { AlertCircle, CircleCheckBig, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'

import { dayOf } from './days'
import { openNewTask, openTaskEditor } from './task-editor-store'
import { TaskItem } from './task-row'
import { useTaskLists, useTasks } from './tasks-store'
import { checklistOrder, overdue, progress, tasksOn } from './views'

const MAX = 5

/** "Meu Dia" no Início: o checklist de hoje (até 5) e o aviso de atrasadas. */
export function MyDay() {
  const tasks = useTasks()
  const lists = useTaskLists()
  const [today] = useState(() => dayOf(new Date()))
  const todays = checklistOrder(tasksOn(tasks, today, today))
  const late = overdue(tasks, today).length
  const p = progress(todays)
  const shown = todays.slice(0, MAX)

  return (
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
      ) : (
        <EmptyState icon={CircleCheckBig} title="Nada planejado para hoje" description="Suas tarefas do dia aparecem aqui." />
      )}
      <button type="button" onClick={() => openNewTask({ dueOn: today })} className="inline-flex min-h-9 items-center gap-1 rounded-full px-1 text-lume-aux font-medium text-accent-2 hover:text-fg">
        <Plus className="size-3.5" aria-hidden /> Nova tarefa para hoje
      </button>
    </div>
  )
}
