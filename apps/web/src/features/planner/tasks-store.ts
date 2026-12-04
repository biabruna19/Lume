import { useSyncExternalStore } from 'react'

import { dayOf, isDay, type Day } from './days'
import { localCollection, newId } from './local-collection'
import { firstOccurrence, nextOccurrence, parseRRule } from './recurrence'

/**
 * Tarefas e listas do Planner. Ficam neste aparelho (funciona sem internet) e,
 * com conta, sobem para `tasks` e `task_lists` (ver sync-engine).
 *
 * Tarefa recorrente: ao concluir, nasce a próxima ocorrência como uma tarefa nova
 * (a concluída fica no histórico). Desmarcar desfaz isso se a próxima não foi mexida.
 */
export type Priority = 0 | 1 | 2 | 3
export type Subtask = { id: string; title: string; done: boolean }

export type Task = {
  id: string
  title: string
  notes: string
  listId: string | null
  /** Projeto e meta a que a tarefa pertence (Etapa 8). */
  projectId: string | null
  goalId: string | null
  priority: Priority
  dueOn: Day | null
  /** "HH:MM" (só com data). */
  dueTime: string | null
  /** Regra RRULE (ver recurrence.ts); exige data. */
  recurrence: string | null
  subtasks: Subtask[]
  completedAt: string | null
  /** Ocorrência criada ao concluir esta (recorrentes). */
  nextId: string | null
  position: number
  createdAt: string
  updatedAt: string
  synced?: boolean
}

export const LIST_COLORS = ['violeta', 'rosa', 'azul', 'verde', 'amarelo', 'laranja'] as const
export type ListColor = (typeof LIST_COLORS)[number]
export type TaskList = { id: string; name: string; color: ListColor; position: number; createdAt: string; synced?: boolean }

export const LIMITS = { title: 200, notes: 4000, subtasks: 50, listName: 40, lists: 50 }

const isTime = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))

function validTask(t: Task): boolean {
  return (
    typeof t.id === 'string' &&
    typeof t.title === 'string' && t.title.trim().length > 0 && t.title.length <= LIMITS.title &&
    typeof t.notes === 'string' && t.notes.length <= LIMITS.notes &&
    (t.listId === null || typeof t.listId === 'string') &&
    (t.projectId === null || typeof t.projectId === 'string') &&
    (t.goalId === null || typeof t.goalId === 'string') &&
    [0, 1, 2, 3].includes(t.priority) &&
    (t.dueOn === null || isDay(t.dueOn)) &&
    (t.dueTime === null || (isTime(t.dueTime) && t.dueOn !== null)) &&
    (t.recurrence === null || (parseRRule(t.recurrence) !== null && t.dueOn !== null)) &&
    Array.isArray(t.subtasks) && t.subtasks.length <= LIMITS.subtasks &&
    t.subtasks.every((s) => s && typeof s.id === 'string' && typeof s.title === 'string' && s.title.trim().length > 0 && s.title.length <= LIMITS.title && typeof s.done === 'boolean') &&
    (t.completedAt === null || isIso(t.completedAt)) &&
    (t.nextId === null || typeof t.nextId === 'string') &&
    Number.isInteger(t.position) && isIso(t.createdAt) && isIso(t.updatedAt)
  )
}

function sanitizeTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) return []
  // tarefas salvas antes da Etapa 8 não têm projeto nem meta
  return raw
    .map((t) => (t && typeof t === 'object' ? { projectId: null, goalId: null, ...t } : t))
    .filter((t): t is Task => !!t && typeof t === 'object' && validTask(t as Task))
}
function sanitizeLists(raw: unknown): TaskList[] {
  return Array.isArray(raw)
    ? raw.filter(
        (l): l is TaskList =>
          !!l && typeof l.id === 'string' && typeof l.name === 'string' && l.name.trim().length > 0 && l.name.length <= LIMITS.listName &&
          LIST_COLORS.includes(l.color) && Number.isInteger(l.position) && isIso(l.createdAt),
      )
    : []
}

/**
 * Com data primeiro; no dia, as com horário (em ordem) e depois as outras na ordem
 * escolhida (arrastando). Uma tarefa nova entra conforme a prioridade: alta no topo.
 */
export function compareTasks(a: Task, b: Task) {
  if (a.dueOn !== b.dueOn) return a.dueOn === null ? 1 : b.dueOn === null ? -1 : a.dueOn < b.dueOn ? -1 : 1
  if (a.dueTime !== b.dueTime) return a.dueTime === null ? 1 : b.dueTime === null ? -1 : a.dueTime < b.dueTime ? -1 : 1
  return a.position - b.position || a.createdAt.localeCompare(b.createdAt)
}

/** Posição inicial: mais nova no fim, mas acima das de prioridade menor. */
const initialPosition = (priority: Priority, now = Date.now()) => now - priority * 10_000_000_000_000

const tasks = localCollection<Task>('lume.tasks.v1', sanitizeTasks, compareTasks)
const lists = localCollection<TaskList>('lume.task-lists.v1', sanitizeLists, (a, b) => a.position - b.position || a.name.localeCompare(b.name, 'pt-BR'))

export type TaskInput = Partial<Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'synced' | 'completedAt' | 'nextId'>> & { title: string }

function normalize(t: Task, today: Day): Task {
  const out = { ...t, title: t.title.trim().slice(0, LIMITS.title), notes: t.notes.slice(0, LIMITS.notes) }
  out.subtasks = out.subtasks.map((s) => ({ ...s, title: s.title.trim().slice(0, LIMITS.title) })).filter((s) => s.title).slice(0, LIMITS.subtasks)
  const rule = parseRRule(out.recurrence)
  if (!rule) out.recurrence = null
  // repetir exige data: começa na primeira data que vale para a regra
  if (rule && !out.dueOn) out.dueOn = firstOccurrence(rule, today)
  if (!out.dueOn) out.dueTime = null
  if (out.listId && !lists.get(out.listId)) out.listId = null
  if (!validTask(out)) throw new TypeError('Tarefa inválida')
  return out
}

const nowIso = () => new Date().toISOString()

export const tasksStore = {
  list: tasks.list,
  get: tasks.get,
  add(input: TaskInput, now = new Date()): Task {
    const stamp = now.toISOString()
    const t = normalize(
      {
        notes: '', listId: null, projectId: null, goalId: null, priority: 0, dueOn: null, dueTime: null, recurrence: null, subtasks: [],
        position: initialPosition(input.priority ?? 0, now.getTime()),
        ...input,
        id: newId(), completedAt: null, nextId: null, createdAt: stamp, updatedAt: stamp,
      },
      dayOf(now),
    )
    tasks.patch([t])
    return t
  },
  update(id: string, patch: Partial<Omit<Task, 'id' | 'createdAt' | 'synced'>>, now = new Date()) {
    const t = tasks.get(id)
    if (!t) return
    const next = { ...t, ...patch, updatedAt: now.toISOString() }
    // mudou a prioridade: reposiciona como se fosse nova
    if (patch.priority !== undefined && patch.priority !== t.priority && patch.position === undefined) next.position = initialPosition(patch.priority, now.getTime())
    tasks.patch([normalize(next, dayOf(now))])
  },
  /**
   * Reordenar arrastando: `ids` é a lista visível (mesmo dia, sem horário, pendentes)
   * já na ordem nova. Renumera só esse grupo, mantendo a faixa de posições dele.
   */
  reorder(ids: string[]) {
    const group = ids.map((id) => tasks.get(id)).filter((t): t is Task => !!t)
    if (group.length < 2) return
    const base = Math.min(...group.map((t) => t.position))
    tasks.patch(group.flatMap((t, i) => (t.position === base + i * 1000 ? [] : [{ ...t, position: base + i * 1000 }])))
  },
  /** Concluir / reabrir. Recorrente: concluir cria a próxima; reabrir a desfaz se ainda não foi mexida. */
  toggleDone(id: string, now = new Date()) {
    const t = tasks.get(id)
    if (!t) return
    const stamp = now.toISOString()
    if (!t.completedAt) {
      const rule = parseRRule(t.recurrence)
      if (rule && t.dueOn && !t.nextId) {
        // a próxima é sempre futura: concluir uma diária atrasada não gera outra atrasada
        const today = dayOf(now)
        let next = nextOccurrence(rule, t.dueOn)
        while (next <= today) next = nextOccurrence(rule, next)
        const n: Task = { ...t, id: newId(), dueOn: next, subtasks: t.subtasks.map((s) => ({ ...s, done: false })), completedAt: null, nextId: null, createdAt: stamp, updatedAt: stamp }
        tasks.patch([{ ...t, completedAt: stamp, nextId: n.id, updatedAt: stamp }, n])
      } else tasks.patch([{ ...t, completedAt: stamp, updatedAt: stamp }])
      return
    }
    const next = tasks.get(t.nextId)
    const untouched = next && !next.completedAt && next.createdAt === next.updatedAt
    tasks.patch([{ ...t, completedAt: null, nextId: untouched ? null : t.nextId, updatedAt: stamp }])
    if (untouched) tasks.remove([next.id])
  },
  toggleSubtask(id: string, subId: string) {
    const t = tasks.get(id)
    if (!t) return
    tasks.patch([{ ...t, subtasks: t.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)), updatedAt: nowIso() }])
  },
  /** Reagendar várias de uma vez (ex.: atrasadas → hoje). */
  reschedule(ids: string[], dueOn: Day | null) {
    const stamp = nowIso()
    tasks.patch(
      tasks.list().flatMap((t) => (ids.includes(t.id) ? [{ ...t, dueOn, dueTime: dueOn ? t.dueTime : null, recurrence: dueOn ? t.recurrence : null, updatedAt: stamp }] : [])),
    )
  },
  remove(id: string) {
    tasks.remove([id])
  },
  pending: tasks.pending,
  pendingDeletes: tasks.pendingDeletes,
  markDeletesSent: tasks.markDeletesSent,
  replaceFromServer: tasks.replaceFromServer,
  subscribe: tasks.subscribe,
  clear() {
    tasks.clear()
    lists.clear()
  },
  reset() {
    tasks.reset()
    lists.reset()
  },
}

const LIST_NAME = (n: string) => n.trim().replace(/\s+/g, ' ').slice(0, LIMITS.listName)

export const listsStore = {
  list: lists.list,
  get: lists.get,
  add(name: string, color: ListColor = 'violeta'): TaskList {
    const clean = LIST_NAME(name)
    if (!clean) throw new TypeError('Dê um nome à lista')
    if (lists.list().length >= LIMITS.lists) throw new TypeError('Limite de listas atingido')
    const l: TaskList = { id: newId(), name: clean, color, position: (lists.list().at(-1)?.position ?? 0) + 1, createdAt: nowIso() }
    lists.patch([l])
    return l
  },
  update(id: string, patch: { name?: string; color?: ListColor }) {
    const l = lists.get(id)
    if (!l) return
    const name = patch.name === undefined ? l.name : LIST_NAME(patch.name)
    if (!name) throw new TypeError('Dê um nome à lista')
    lists.patch([{ ...l, ...patch, name }])
  },
  /** Excluir a lista não apaga as tarefas: elas ficam sem lista. */
  remove(id: string) {
    const stamp = nowIso()
    tasks.patch(tasks.list().flatMap((t) => (t.listId === id ? [{ ...t, listId: null, updatedAt: stamp }] : [])))
    lists.remove([id])
  },
  pending: lists.pending,
  pendingDeletes: lists.pendingDeletes,
  markDeletesSent: lists.markDeletesSent,
  replaceFromServer: lists.replaceFromServer,
  subscribe: lists.subscribe,
}

export const useTasks = () => useSyncExternalStore(tasks.subscribe, tasks.list, tasks.list)
export const useTaskLists = () => useSyncExternalStore(lists.subscribe, lists.list, lists.list)
