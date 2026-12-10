import { useSyncExternalStore } from 'react'

import { addDays, dayOf, daysBetween, isDay, weekStart, weekday, type Day } from './days'
import { localCollection, newId } from './local-collection'
import { LIST_COLORS, type ListColor } from './tasks-store'

/**
 * Hábitos (beber água, ler, treinar…): frequência, meta do dia e registro diário.
 *
 * Frequência (`schedule`), guardada como texto curto:
 *   "daily"           todo dia
 *   "days:1,3,5"      dias da semana (0 = domingo)
 *   "weekly:3"        3 vezes por semana, em qualquer dia
 * Meta: quanto por dia conta como feito (1 = só marcar; 8 = "8 copos").
 * Registro: um valor por hábito e dia (0 = não fez). Nunca é apagado, só zerado,
 * então dois aparelhos não brigam por uma exclusão.
 */
export type Schedule = { kind: 'daily' } | { kind: 'days'; days: number[] } | { kind: 'weekly'; times: number }

export const HABIT_ICONS = ['water', 'book', 'study', 'workout', 'sleep', 'meditate', 'walk', 'food', 'pill', 'heart'] as const
export type HabitIcon = (typeof HABIT_ICONS)[number]

export type Habit = {
  id: string
  name: string
  icon: HabitIcon
  color: ListColor
  schedule: string
  /** Quanto por dia conta como feito (1–100). */
  target: number
  /** Unidade da meta ("copos", "páginas"); vazio = só marcar. */
  unit: string
  position: number
  createdAt: string
  archivedAt: string | null
  synced?: boolean
}

export type HabitLog = { id: string; habitId: string; day: Day; value: number; synced?: boolean }

export const HABIT_LIMITS = { name: 60, unit: 20, target: 100, habits: 50 }

export function parseSchedule(s: string): Schedule | null {
  if (s === 'daily') return { kind: 'daily' }
  let m = /^days:([0-6](?:,[0-6]){0,6})$/.exec(s)
  if (m) {
    const days = [...new Set(m[1].split(',').map(Number))].sort()
    return days.length === 7 ? { kind: 'daily' } : { kind: 'days', days }
  }
  m = /^weekly:([1-7])$/.exec(s)
  return m ? { kind: 'weekly', times: Number(m[1]) } : null
}

export function scheduleToText(s: Schedule): string {
  if (s.kind === 'daily' || (s.kind === 'days' && s.days.length === 7)) return 'daily'
  if (s.kind === 'days') return `days:${[...new Set(s.days)].sort().join(',')}`
  return `weekly:${s.times}`
}

const shortDays = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export function describeSchedule(s: Schedule): string {
  if (s.kind === 'daily') return 'Todo dia'
  if (s.kind === 'weekly') return s.times === 1 ? '1 vez por semana' : `${s.times} vezes por semana`
  if (s.days.join() === '1,2,3,4,5') return 'Dias úteis'
  if (s.days.join() === '0,6') return 'Fins de semana'
  return s.days.map((d) => shortDays[d]).join(', ')
}

const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))

function sanitizeHabits(raw: unknown): Habit[] {
  return Array.isArray(raw)
    ? raw.filter(
        (h): h is Habit =>
          !!h && typeof h.id === 'string' && typeof h.name === 'string' && h.name.trim().length > 0 && h.name.length <= HABIT_LIMITS.name &&
          HABIT_ICONS.includes(h.icon) && LIST_COLORS.includes(h.color) && typeof h.schedule === 'string' && parseSchedule(h.schedule) !== null &&
          Number.isInteger(h.target) && h.target >= 1 && h.target <= HABIT_LIMITS.target &&
          typeof h.unit === 'string' && h.unit.length <= HABIT_LIMITS.unit && Number.isInteger(h.position) && isIso(h.createdAt) &&
          (h.archivedAt === null || isIso(h.archivedAt)),
      )
    : []
}
function sanitizeLogs(raw: unknown): HabitLog[] {
  return Array.isArray(raw)
    ? raw.filter(
        (l): l is HabitLog =>
          !!l && typeof l.habitId === 'string' && isDay(l.day) && l.id === `${l.habitId}:${l.day}` &&
          Number.isInteger(l.value) && l.value >= 0 && l.value <= 1000,
      )
    : []
}

const habits = localCollection<Habit>('lume.habits.v1', sanitizeHabits, (a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
const logs = localCollection<HabitLog>('lume.habit-logs.v1', sanitizeLogs, (a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))

export type HabitInput = { name: string; icon: HabitIcon; color: ListColor; schedule: Schedule; target: number; unit: string }

function build(base: Habit, input: Partial<HabitInput>): Habit {
  const h: Habit = { ...base }
  if (input.name !== undefined) h.name = input.name.trim().replace(/\s+/g, ' ').slice(0, HABIT_LIMITS.name)
  if (input.icon) h.icon = input.icon
  if (input.color) h.color = input.color
  if (input.schedule) h.schedule = scheduleToText(input.schedule)
  if (input.target !== undefined) h.target = Math.round(input.target)
  if (input.unit !== undefined) h.unit = input.unit.trim().slice(0, HABIT_LIMITS.unit)
  if (!sanitizeHabits([h]).length) throw new TypeError('Hábito inválido')
  return h
}

export const logId = (habitId: string, day: Day) => `${habitId}:${day}`

export const habitsStore = {
  list: habits.list,
  get: habits.get,
  add(input: HabitInput, now = new Date()): Habit {
    if (habits.list().length >= HABIT_LIMITS.habits) throw new TypeError('Limite de hábitos atingido')
    const h = build(
      { id: newId(), name: '', icon: 'heart', color: 'violeta', schedule: 'daily', target: 1, unit: '', position: (habits.list().at(-1)?.position ?? 0) + 1, createdAt: now.toISOString(), archivedAt: null },
      input,
    )
    habits.patch([h])
    return h
  },
  update(id: string, input: Partial<HabitInput>) {
    const h = habits.get(id)
    if (h) habits.patch([build(h, input)])
  },
  /** Pausar mantém o histórico e tira o hábito do dia a dia. */
  setArchived(id: string, archived: boolean) {
    const h = habits.get(id)
    if (h) habits.patch([{ ...h, archivedAt: archived ? new Date().toISOString() : null }])
  },
  /** Excluir apaga o hábito e o histórico (o banco apaga os registros junto). */
  remove(id: string) {
    habits.remove([id])
    logs.write(logs.list().filter((l) => l.habitId !== id))
  },
  move(id: string, toIndex: number) {
    const list = habits.list().filter((h) => !h.archivedAt)
    const from = list.findIndex((h) => h.id === id)
    if (from < 0) return
    const next = [...list]
    const [h] = next.splice(from, 1)
    next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, h)
    habits.patch(next.flatMap((x, i) => (x.position === i + 1 ? [] : [{ ...x, position: i + 1 }])))
  },
  pending: habits.pending,
  pendingDeletes: habits.pendingDeletes,
  markDeletesSent: habits.markDeletesSent,
  replaceFromServer: habits.replaceFromServer,
  subscribe: habits.subscribe,
  clear() {
    habits.clear()
    logs.clear()
  },
  reset() {
    habits.reset()
    logs.reset()
  },
}

export const habitLogs = {
  list: logs.list,
  value: (habitId: string, day: Day) => logs.get(logId(habitId, day))?.value ?? 0,
  set(habitId: string, day: Day, value: number) {
    const v = Math.max(0, Math.min(1000, Math.round(value)))
    if (habitLogs.value(habitId, day) === v) return
    logs.patch([{ id: logId(habitId, day), habitId, day, value: v }])
  },
  /** Marcar/desmarcar (meta 1) ou somar um (meta > 1, volta a zero depois da meta). */
  tap(h: Habit, day: Day) {
    const v = habitLogs.value(h.id, day)
    habitLogs.set(h.id, day, h.target === 1 ? (v ? 0 : 1) : v >= h.target ? 0 : v + 1)
  },
  pending: logs.pending,
  replaceFromServer: logs.replaceFromServer,
  subscribe: logs.subscribe,
}

export const useHabits = () => useSyncExternalStore(habits.subscribe, habits.list, habits.list)
export const useHabitLogs = () => useSyncExternalStore(logs.subscribe, logs.list, logs.list)

// ── acompanhamento ──

export type LogIndex = Map<string, number>
export const indexLogs = (list: HabitLog[]): LogIndex => new Map(list.map((l) => [l.id, l.value]))
const done = (idx: LogIndex, h: Habit, day: Day) => (idx.get(logId(h.id, day)) ?? 0) >= h.target

/** O hábito é esperado neste dia? (os de "N vezes por semana" valem todo dia.) */
export function isDue(h: Habit, day: Day) {
  const s = parseSchedule(h.schedule)!
  return s.kind === 'days' ? s.days.includes(weekday(day)) : true
}

/**
 * Início do acompanhamento: o dia da criação ou, se a pessoa marcou dias
 * anteriores no histórico, o primeiro dia marcado.
 */
function createdDay(h: Habit, idx?: LogIndex) {
  let start = dayOf(new Date(h.createdAt))
  if (idx)
    for (const [k, v] of idx) {
      if (v > 0 && k.startsWith(`${h.id}:`)) {
        const d = k.slice(h.id.length + 1)
        if (d < start) start = d
      }
    }
  return start
}

/** Quantas vezes fez na semana (dom–sáb) do dia. */
export function weekCount(idx: LogIndex, h: Habit, day: Day) {
  const start = weekStart(day)
  let n = 0
  for (let i = 0; i < 7; i++) if (done(idx, h, addDays(start, i))) n++
  return n
}

/**
 * Sequência atual. Diário e dias fixos: dias esperados seguidos cumpridos (hoje
 * ainda não feito não quebra). "N por semana": semanas seguidas com a meta
 * (a semana atual só conta quando a meta é batida).
 */
export function streak(idx: LogIndex, h: Habit, today: Day): { count: number; unit: 'dia' | 'semana' } {
  const s = parseSchedule(h.schedule)!
  const start = createdDay(h, idx)
  if (s.kind === 'weekly') {
    let count = weekCount(idx, h, today) >= s.times ? 1 : 0
    for (let w = addDays(weekStart(today), -7); w >= weekStart(start); w = addDays(w, -7)) {
      if (weekCount(idx, h, w) >= s.times) count++
      else break
    }
    return { count, unit: 'semana' }
  }
  let count = 0
  for (let d = today; d >= start && count < 3660; d = addDays(d, -1)) {
    if (!isDue(h, d)) continue
    if (done(idx, h, d)) count++
    else if (d !== today) break
  }
  return { count, unit: 'dia' }
}

/** Início do acompanhamento do hábito. */
export const createdOn = createdDay

/** Taxa de cumprimento nos últimos `days` dias (desde a criação), em %. */
export function completionRate(idx: LogIndex, h: Habit, today: Day, days = 30): { pct: number; done: number; expected: number } {
  const s = parseSchedule(h.schedule)!
  const from = [addDays(today, -(days - 1)), createdDay(h, idx)].sort()[1]
  let doneN = 0
  let expected = 0
  for (let d = from; d <= today; d = addDays(d, 1)) {
    if (s.kind === 'weekly') {
      if (done(idx, h, d)) doneN++
    } else if (isDue(h, d)) {
      expected++
      if (done(idx, h, d)) doneN++
    }
  }
  // "N por semana": o esperado é proporcional aos dias do período
  if (s.kind === 'weekly') expected = Math.max(1, Math.round((s.times * (daysBetween(from, today) + 1)) / 7))
  return { pct: expected ? Math.min(100, Math.round((doneN / expected) * 100)) : 0, done: doneN, expected }
}

export const habitIsDoneOn = done

/** Modelos para começar rápido (só preenchem o formulário; nada é criado sozinho). */
export const HABIT_TEMPLATES: (Omit<HabitInput, 'color'> & { hint: string })[] = [
  { name: 'Beber água', icon: 'water', schedule: { kind: 'daily' }, target: 8, unit: 'copos', hint: '8 copos por dia' },
  { name: 'Ler', icon: 'book', schedule: { kind: 'daily' }, target: 20, unit: 'páginas', hint: '20 páginas por dia' },
  { name: 'Estudar', icon: 'study', schedule: { kind: 'days', days: [1, 2, 3, 4, 5] }, target: 1, unit: '', hint: 'Dias úteis' },
  { name: 'Treinar', icon: 'workout', schedule: { kind: 'weekly', times: 3 }, target: 1, unit: '', hint: '3 vezes por semana' },
  { name: 'Dormir até 23h', icon: 'sleep', schedule: { kind: 'daily' }, target: 1, unit: '', hint: 'Todo dia' },
  { name: 'Meditar', icon: 'meditate', schedule: { kind: 'daily' }, target: 10, unit: 'minutos', hint: '10 minutos por dia' },
]

/** "5 dias" · "1 semana". */
export function streakText(s: { count: number; unit: 'dia' | 'semana' }) {
  return `${s.count} ${s.unit === 'dia' ? (s.count === 1 ? 'dia' : 'dias') : s.count === 1 ? 'semana' : 'semanas'}`
}

