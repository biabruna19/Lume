import { Check, ListChecks, Repeat, StickyNote } from 'lucide-react'
import type { ReactNode } from 'react'

import { LumeSurface } from '@/components/visual/LumeSurface'

import type { Day } from './days'
import { shortDay } from './parse-task'
import { ListDot, PriorityFlag } from './task-meta'
import { tasksStore, type Priority, type Task, type TaskList } from './tasks-store'

/** Linha de tarefa (prancha "Meu Dia"): caixa de seleção arredondada, título e detalhes. */
export function TaskRow({ title, meta, done, onToggle, onOpen, priority = 0, handle }: { title: string; meta: ReactNode; done: boolean; onToggle: () => void; onOpen?: () => void; priority?: Priority; handle?: ReactNode }) {
  const body = (
    <>
      <p className={`truncate text-lume-card font-medium ${done ? 'text-fg-2 line-through decoration-fg-3' : ''}`}>{title}</p>
      {meta ? <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-lume-aux text-fg-3">{meta}</p> : null}
    </>
  )
  return (
    <LumeSurface radius="md" className={`flex items-center gap-3.5 py-3 pr-4 ${handle ? 'pl-2' : 'pl-4'}`}>
      {handle}
      <button type="button" role="checkbox" aria-checked={done} aria-label={title} onClick={onToggle}
        className={`grid size-[1.375rem] shrink-0 place-items-center rounded-[0.45rem] border-[1.5px] transition active:scale-90 ${done ? 'lume-grad-button border-transparent' : 'border-accent-2/70'}`}>
        {done ? <Check className="size-3.5 text-white" strokeWidth={3} aria-hidden /> : null}
      </button>
      {onOpen ? (
        <button type="button" onClick={onOpen} aria-label={`Abrir ${title}`} className="min-w-0 flex-1 text-left">
          {body}
        </button>
      ) : (
        <div className="min-w-0 flex-1">{body}</div>
      )}
      {!done ? <PriorityFlag priority={priority} /> : null}
    </LumeSurface>
  )
}

/** Tarefa real do Planner: mostra só os detalhes que existem. */
export function TaskItem({ task, lists, today, showDate = false, onOpen, handle }: { task: Task; lists: TaskList[]; today: Day; showDate?: boolean; onOpen: (id: string) => void; handle?: ReactNode }) {
  const list = lists.find((l) => l.id === task.listId)
  const subDone = task.subtasks.filter((s) => s.done).length
  const late = !task.completedAt && task.dueOn !== null && task.dueOn < today
  const meta = [
    showDate && task.dueOn ? <span key="d" className={late ? 'font-medium text-[var(--lume-coral)]' : ''}>{shortDay(task.dueOn, today)}</span> : null,
    task.dueTime ? <span key="t" className="tabular-nums">{task.dueTime}</span> : null,
    list ? <span key="l" className="inline-flex min-w-0 items-center gap-1"><ListDot color={list.color} /><span className="truncate">{list.name}</span></span> : null,
    task.subtasks.length ? <span key="s" className="inline-flex items-center gap-0.5"><ListChecks className="size-3" aria-hidden />{subDone}/{task.subtasks.length}<span className="sr-only"> subtarefas</span></span> : null,
    task.recurrence ? <span key="r" className="inline-flex items-center"><Repeat className="size-3" aria-hidden /><span className="sr-only">Repete</span></span> : null,
    task.notes ? <span key="n" className="inline-flex items-center"><StickyNote className="size-3" aria-hidden /><span className="sr-only">Tem observações</span></span> : null,
  ].filter(Boolean)
  return (
    <TaskRow title={task.title} meta={meta.length ? meta : null} done={!!task.completedAt} priority={task.priority}
      onToggle={() => tasksStore.toggleDone(task.id)} onOpen={() => onOpen(task.id)} handle={handle} />
  )
}
