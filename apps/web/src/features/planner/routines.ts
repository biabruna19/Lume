import { useSyncExternalStore } from 'react'

import { isDay, weekday, type Day } from './days'
import { localCollection, newId } from './local-collection'
import { LIST_COLORS, type ListColor } from './tasks-store'

/**
 * Rotinas: sequência de passos com horário e dias da semana ("Manhã, 6h30:
 * alongar, café, revisar o dia"). A cada dia, marca-se o que foi feito.
 * O registro do dia guarda os passos feitos e nunca é apagado (só esvaziado).
 */
export type RoutineStep = { id: string; title: string }
export type Routine = {
  id: string
  name: string
  /** "HH:MM" ou null (sem horário). */
  time: string | null
  /** Dias da semana (0 = domingo). */
  days: number[]
  steps: RoutineStep[]
  color: ListColor
  position: number
  createdAt: string
  archivedAt: string | null
  synced?: boolean
}
export type RoutineLog = { id: string; routineId: string; day: Day; done: string[]; synced?: boolean }

export const ROUTINE_LIMITS = { name: 60, steps: 30, step: 120, routines: 30 }

const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isTime = (v: unknown) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)

function sanitizeRoutines(raw: unknown): Routine[] {
  return Array.isArray(raw)
    ? raw.filter(
        (r): r is Routine =>
          !!r && typeof r.id === 'string' && typeof r.name === 'string' && r.name.trim().length > 0 && r.name.length <= ROUTINE_LIMITS.name &&
          (r.time === null || isTime(r.time)) &&
          Array.isArray(r.days) && r.days.length > 0 && r.days.every((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) &&
          Array.isArray(r.steps) && r.steps.length > 0 && r.steps.length <= ROUTINE_LIMITS.steps &&
          r.steps.every((s: RoutineStep) => s && typeof s.id === 'string' && typeof s.title === 'string' && s.title.trim().length > 0 && s.title.length <= ROUTINE_LIMITS.step) &&
          LIST_COLORS.includes(r.color) && Number.isInteger(r.position) && isIso(r.createdAt) && (r.archivedAt === null || isIso(r.archivedAt)),
      )
    : []
}
function sanitizeLogs(raw: unknown): RoutineLog[] {
  return Array.isArray(raw)
    ? raw.filter(
        (l): l is RoutineLog =>
          !!l && typeof l.routineId === 'string' && isDay(l.day) && l.id === `${l.routineId}:${l.day}` &&
          Array.isArray(l.done) && l.done.length <= ROUTINE_LIMITS.steps && l.done.every((x: unknown) => typeof x === 'string'),
      )
    : []
}

/** Com horário primeiro (em ordem), depois as sem horário. */
const byTime = (a: Routine, b: Routine) =>
  a.time === b.time ? a.position - b.position : a.time === null ? 1 : b.time === null ? -1 : a.time < b.time ? -1 : 1

const routines = localCollection<Routine>('lume.routines.v1', sanitizeRoutines, byTime)
const logs = localCollection<RoutineLog>('lume.routine-logs.v1', sanitizeLogs, (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))

export type RoutineInput = { name: string; time: string | null; days: number[]; steps: { id?: string; title: string }[]; color: ListColor }

function build(base: Routine, input: Partial<RoutineInput>): Routine {
  const r: Routine = { ...base }
  if (input.name !== undefined) r.name = input.name.trim().replace(/\s+/g, ' ').slice(0, ROUTINE_LIMITS.name)
  if (input.time !== undefined) r.time = input.time || null
  if (input.days) r.days = [...new Set(input.days)].sort()
  if (input.color) r.color = input.color
  if (input.steps)
    r.steps = input.steps
      .map((s) => ({ id: s.id ?? newId(), title: s.title.trim().slice(0, ROUTINE_LIMITS.step) }))
      .filter((s) => s.title)
      .slice(0, ROUTINE_LIMITS.steps)
  if (!sanitizeRoutines([r]).length) throw new TypeError(!r.steps.length ? 'Adicione pelo menos um passo.' : !r.days.length ? 'Escolha pelo menos um dia.' : 'Rotina inválida')
  return r
}

export const routinesStore = {
  list: routines.list,
  get: routines.get,
  add(input: RoutineInput, now = new Date()): Routine {
    if (routines.list().length >= ROUTINE_LIMITS.routines) throw new TypeError('Limite de rotinas atingido')
    const r = build({ id: newId(), name: '', time: null, days: [], steps: [], color: 'violeta', position: (routines.list().length ?? 0) + 1, createdAt: now.toISOString(), archivedAt: null }, input)
    routines.patch([r])
    return r
  },
  update(id: string, input: Partial<RoutineInput>) {
    const r = routines.get(id)
    if (r) routines.patch([build(r, input)])
  },
  setArchived(id: string, archived: boolean) {
    const r = routines.get(id)
    if (r) routines.patch([{ ...r, archivedAt: archived ? new Date().toISOString() : null }])
  },
  remove(id: string) {
    routines.remove([id])
    logs.write(logs.list().filter((l) => l.routineId !== id))
  },
  pending: routines.pending,
  pendingDeletes: routines.pendingDeletes,
  markDeletesSent: routines.markDeletesSent,
  replaceFromServer: routines.replaceFromServer,
  subscribe: routines.subscribe,
  clear() {
    routines.clear()
    logs.clear()
  },
  reset() {
    routines.reset()
    logs.reset()
  },
}

const logKey = (routineId: string, day: Day) => `${routineId}:${day}`

export const routineLogs = {
  list: logs.list,
  done: (routineId: string, day: Day) => logs.get(logKey(routineId, day))?.done ?? [],
  toggle(routineId: string, stepId: string, day: Day) {
    const cur = routineLogs.done(routineId, day)
    const next = cur.includes(stepId) ? cur.filter((x) => x !== stepId) : [...cur, stepId]
    logs.patch([{ id: logKey(routineId, day), routineId, day, done: next }])
  },
  pending: logs.pending,
  replaceFromServer: logs.replaceFromServer,
  subscribe: logs.subscribe,
}

export const isRoutineDay = (r: Routine, day: Day) => !r.archivedAt && r.days.includes(weekday(day))

/** Passos feitos que ainda existem na rotina (um passo apagado não conta). */
export function routineProgress(r: Routine, done: string[]) {
  const n = r.steps.filter((s) => done.includes(s.id)).length
  return { done: n, total: r.steps.length, complete: n === r.steps.length }
}

export const useRoutines = () => useSyncExternalStore(routines.subscribe, routines.list, routines.list)
export const useRoutineLogs = () => useSyncExternalStore(logs.subscribe, logs.list, logs.list)

const SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
/** "Dias úteis" · "seg, qua, sex". */
export function describeDays(days: number[]) {
  if (days.length === 7) return 'Todo dia'
  if (days.join() === '1,2,3,4,5') return 'Dias úteis'
  if (days.join() === '0,6') return 'Fins de semana'
  return days.map((d) => SHORT[d]).join(', ')
}

