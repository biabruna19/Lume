import { addDays, daysBetween, type Day } from './days'
import { completionRate, type Habit, type LogIndex } from './habits'
import type { Task } from './tasks-store'
import { doneDay } from './views'

/**
 * Acompanhamento de produtividade, só com o que foi registrado:
 * tarefas concluídas por dia, comparação com a semana anterior, quantas foram
 * feitas no prazo e quanto dos hábitos foi cumprido.
 */
export function completedByDay(tasks: Task[], days: Day[]) {
  const count = new Map(days.map((d) => [d, 0]))
  for (const t of tasks) {
    const d = doneDay(t)
    if (d && count.has(d)) count.set(d, count.get(d)! + 1)
  }
  return days.map((day) => ({ day, count: count.get(day)! }))
}

export type WeekStats = {
  days: { day: Day; count: number }[]
  done: number
  previous: number
  /** Concluídas com data: quantas até o dia marcado (null se nenhuma tinha data). */
  onTimePct: number | null
  /** Média dos hábitos ativos nos 7 dias (null sem hábitos). */
  habitsPct: number | null
}

export function weekStats(tasks: Task[], habits: Habit[], idx: LogIndex, weekDays: Day[], today: Day): WeekStats {
  const days = completedByDay(tasks, weekDays)
  const prevDays = weekDays.map((d) => addDays(d, -7))
  const previous = completedByDay(tasks, prevDays).reduce((s, d) => s + d.count, 0)
  const inWeek = new Set(weekDays)
  const doneWithDate = tasks.filter((t) => t.dueOn && inWeek.has(doneDay(t) ?? ''))
  const onTime = doneWithDate.filter((t) => doneDay(t)! <= t.dueOn!).length
  const end = weekDays[6] < today ? weekDays[6] : today
  const active = habits.filter((h) => !h.archivedAt)
  const rates = end >= weekDays[0] ? active.map((h) => completionRate(idx, h, end, Math.min(7, 1 + daysBetween(weekDays[0], end)))) : []
  const expected = rates.reduce((s, r) => s + r.expected, 0)
  return {
    days,
    done: days.reduce((s, d) => s + d.count, 0),
    previous,
    onTimePct: doneWithDate.length ? Math.round((onTime / doneWithDate.length) * 100) : null,
    habitsPct: expected ? Math.round((rates.reduce((s, r) => s + Math.min(r.done, r.expected), 0) / expected) * 100) : null,
  }
}
