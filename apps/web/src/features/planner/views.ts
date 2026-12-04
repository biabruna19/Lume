import { addDays, dayOf, dayRange, weekStart, type Day } from './days'
import type { Task } from './tasks-store'

/** Checklists do Planner: hoje, semana e mês, com atrasadas e progresso. */
export const isDone = (t: Task) => t.completedAt !== null

/** Dia em que foi concluída (no fuso deste aparelho). */
export const doneDay = (t: Task) => (t.completedAt ? dayOf(new Date(t.completedAt)) : null)

/** Pendentes com data anterior a hoje. */
export const overdue = (tasks: Task[], today: Day) => tasks.filter((t) => !isDone(t) && t.dueOn !== null && t.dueOn < today)

export const undated = (tasks: Task[]) => tasks.filter((t) => t.dueOn === null)

/**
 * Tarefas de um dia. No dia de hoje entram também as atrasadas concluídas hoje,
 * para não "sumirem" do checklist ao marcar.
 */
export function tasksOn(tasks: Task[], day: Day, today?: Day) {
  return tasks.filter((t) => t.dueOn === day || (day === today && isDone(t) && t.dueOn !== null && t.dueOn < day && doneDay(t) === day))
}

/** Pendentes primeiro, concluídas no fim (na ordem em que foram feitas). */
export const checklistOrder = (tasks: Task[]) => [...tasks.filter((t) => !isDone(t)), ...tasks.filter(isDone).sort((a, b) => a.completedAt!.localeCompare(b.completedAt!))]

export type Progress = { done: number; total: number; pct: number }
export function progress(tasks: Task[]): Progress {
  const done = tasks.filter(isDone).length
  return { done, total: tasks.length, pct: tasks.length ? Math.round((done / tasks.length) * 100) : 0 }
}

export type DayGroup = { day: Day; tasks: Task[] }

export function weekDays(anchor: Day): Day[] {
  const start = weekStart(anchor)
  return dayRange(start, addDays(start, 6))
}

export function monthDays(anchor: Day): Day[] {
  const first = `${anchor.slice(0, 8)}01`
  const last = addDays(`${dayOf(new Date(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)), 1, 12))}`, -1)
  return dayRange(first, last)
}

/** Agrupa por dia (só dias com tarefas, se `skipEmpty`). */
export function groupByDay(tasks: Task[], days: Day[], { skipEmpty = false, today }: { skipEmpty?: boolean; today?: Day } = {}): DayGroup[] {
  return days.map((day) => ({ day, tasks: checklistOrder(tasksOn(tasks, day, today)) })).filter((g) => !skipEmpty || g.tasks.length)
}

export const filterByList = (tasks: Task[], listId: string | null) => (listId ? tasks.filter((t) => t.listId === listId) : tasks)
