import type { Habit, HabitLog } from '@/features/planner/habits'
import type { Note } from '@/features/planner/notes-store'
import type { Routine, RoutineLog } from '@/features/planner/routines'
import type { ListColor, Priority, Task, TaskList } from '@/features/planner/tasks-store'

import type { CloudApi, CloudHabit, CloudHabitLog, CloudNote, CloudRoutine, CloudRoutineLog, CloudTask, CloudTaskList } from './cloud-api'

/** Parte dos stores do Planner que a sincronização usa (facilita os testes). */
type Collection<T> = {
  pending(): T[]
  pendingDeletes(): string[]
  markDeletesSent(ids: string[]): void
  replaceFromServer(rows: Omit<T, 'synced'>[], sent?: T[]): void
}
export type PlannerStores = { tasks: Collection<Task>; lists: Collection<TaskList> }

const toCloudTask = (t: Task): CloudTask => ({
  id: t.id,
  list_id: t.listId,
  project_id: t.projectId,
  goal_id: t.goalId,
  title: t.title,
  notes: t.notes,
  priority: t.priority,
  due_on: t.dueOn,
  due_time: t.dueTime,
  recurrence_rule: t.recurrence,
  subtasks: t.subtasks,
  completed_at: t.completedAt,
  next_task_id: t.nextId,
  position: t.position,
  created_at: t.createdAt,
  updated_at: t.updatedAt,
})

const fromCloudTask = (r: CloudTask): Omit<Task, 'synced'> => ({
  id: r.id,
  listId: r.list_id,
  projectId: r.project_id ?? null,
  goalId: r.goal_id ?? null,
  title: r.title,
  notes: r.notes ?? '',
  priority: r.priority as Priority,
  dueOn: r.due_on,
  // o banco devolve "07:00:00"
  dueTime: r.due_time ? r.due_time.slice(0, 5) : null,
  recurrence: r.recurrence_rule,
  subtasks: Array.isArray(r.subtasks) ? (r.subtasks as Task['subtasks']) : [],
  completedAt: r.completed_at ? new Date(r.completed_at).toISOString() : null,
  nextId: r.next_task_id,
  position: Number(r.position),
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
})

/**
 * Planner: envia listas (antes, porque as tarefas apontam para elas), tarefas e
 * exclusões; depois baixa tudo do banco, que passa a ser a referência.
 * O que mudou aqui durante o envio continua na fila (não é sobrescrito).
 */
export async function syncPlanner(api: CloudApi, { tasks, lists }: PlannerStores) {
  const sentLists = lists.pending()
  const sentTasks = tasks.pending()
  await api.upsertTaskLists(
    sentLists.map((l): CloudTaskList => ({ id: l.id, name: l.name, color: l.color, position: l.position, created_at: l.createdAt })),
  )
  await api.upsertTasks(sentTasks.map(toCloudTask))

  const taskDeletes = tasks.pendingDeletes()
  await api.deleteTasks(taskDeletes)
  tasks.markDeletesSent(taskDeletes)
  const listDeletes = lists.pendingDeletes()
  await api.deleteTaskLists(listDeletes)
  lists.markDeletesSent(listDeletes)

  const [serverLists, serverTasks] = await Promise.all([api.listTaskLists(), api.listTasks()])
  lists.replaceFromServer(
    serverLists.map((l) => ({ id: l.id, name: l.name, color: l.color as ListColor, position: l.position, createdAt: new Date(l.created_at).toISOString() })),
    sentLists,
  )
  tasks.replaceFromServer(serverTasks.map(fromCloudTask), sentTasks)
}

// ── 2ª parte: hábitos, rotinas e notas ──

export type PlannerExtraStores = {
  habits: Collection<Habit>
  habitLogs: Pick<Collection<HabitLog>, 'pending' | 'replaceFromServer'>
  routines: Collection<Routine>
  routineLogs: Pick<Collection<RoutineLog>, 'pending' | 'replaceFromServer'>
  notes: Collection<Note>
}

const iso = (v: string) => new Date(v).toISOString()

/**
 * Envia hábitos, rotinas e notas (antes dos registros do dia, que apontam para eles),
 * depois os registros e as exclusões; baixa tudo. Registros de um hábito ou rotina
 * excluído ficam no banco, mas não voltam para o aparelho.
 */
export async function syncPlannerExtras(api: CloudApi, s: PlannerExtraStores) {
  const sent = { habits: s.habits.pending(), routines: s.routines.pending(), notes: s.notes.pending(), habitLogs: s.habitLogs.pending(), routineLogs: s.routineLogs.pending() }
  await api.upsertPlanner('habits', sent.habits.map((h): CloudHabit => ({
    id: h.id, name: h.name, icon: h.icon, color: h.color, schedule: h.schedule, target: h.target, unit: h.unit, position: h.position, archived_at: h.archivedAt, created_at: h.createdAt,
  })))
  await api.upsertPlanner('routines', sent.routines.map((r): CloudRoutine => ({
    id: r.id, name: r.name, start_time: r.time, days: r.days, steps: r.steps, color: r.color, position: r.position, archived_at: r.archivedAt, created_at: r.createdAt,
  })))
  await api.upsertPlanner('notes', sent.notes.map((n): CloudNote => ({
    id: n.id, title: n.title, body: n.body, pinned: n.pinned, color: n.color, created_at: n.createdAt, updated_at: n.updatedAt,
  })))
  await api.upsertPlanner('habit_logs', sent.habitLogs.map((l): CloudHabitLog => ({ habit_id: l.habitId, log_date: l.day, value: l.value })))
  await api.upsertPlanner('routine_logs', sent.routineLogs.map((l): CloudRoutineLog => ({ routine_id: l.routineId, log_date: l.day, done: l.done })))

  for (const [table, store] of [['habits', s.habits], ['routines', s.routines], ['notes', s.notes]] as const) {
    const ids = store.pendingDeletes()
    await api.deletePlanner(table, ids)
    store.markDeletesSent(ids)
  }

  const [habits, habitLogs, routines, routineLogs, notes] = await Promise.all([
    api.listPlanner('habits'), api.listPlanner('habit_logs'), api.listPlanner('routines'), api.listPlanner('routine_logs'), api.listPlanner('notes'),
  ])
  const habitIds = new Set(habits.map((h) => h.id))
  const routineIds = new Set(routines.map((r) => r.id))
  s.habits.replaceFromServer(
    habits.map((h) => ({ id: h.id, name: h.name, icon: h.icon as Habit['icon'], color: h.color as ListColor, schedule: h.schedule, target: h.target, unit: h.unit ?? '', position: h.position, archivedAt: h.archived_at && iso(h.archived_at), createdAt: iso(h.created_at) })),
    sent.habits,
  )
  s.habitLogs.replaceFromServer(
    habitLogs.filter((l) => habitIds.has(l.habit_id)).map((l) => ({ id: `${l.habit_id}:${l.log_date}`, habitId: l.habit_id, day: l.log_date, value: l.value })),
    sent.habitLogs,
  )
  s.routines.replaceFromServer(
    routines.map((r) => ({
      id: r.id, name: r.name, time: r.start_time ? r.start_time.slice(0, 5) : null, days: r.days, steps: Array.isArray(r.steps) ? (r.steps as Routine['steps']) : [],
      color: r.color as ListColor, position: r.position, archivedAt: r.archived_at && iso(r.archived_at), createdAt: iso(r.created_at),
    })),
    sent.routines,
  )
  s.routineLogs.replaceFromServer(
    routineLogs.filter((l) => routineIds.has(l.routine_id)).map((l) => ({ id: `${l.routine_id}:${l.log_date}`, routineId: l.routine_id, day: l.log_date, done: Array.isArray(l.done) ? (l.done as string[]) : [] })),
    sent.routineLogs,
  )
  s.notes.replaceFromServer(
    notes.map((n) => ({ id: n.id, title: n.title, body: n.body, pinned: n.pinned, color: n.color as ListColor | null, createdAt: iso(n.created_at), updatedAt: iso(n.updated_at) })),
    sent.notes,
  )
}
