import type { ListColor, Priority, Task, TaskList } from '@/features/planner/tasks-store'

import type { CloudApi, CloudTask, CloudTaskList } from './cloud-api'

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
