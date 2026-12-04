import { weekday, type Day } from './days'
import { parseRRule, type Recurrence } from './recurrence'

/** Opções do campo "Repetir" (tarefas e compromissos). */
export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'yearly' | 'custom'

export function repeatOf(rule: string | null): Repeat {
  const r = parseRRule(rule)
  if (!r) return 'none'
  if (r.interval !== 1) return 'custom'
  if (r.freq === 'daily') return 'daily'
  if (r.freq === 'weekly') return r.byDay?.join() === '1,2,3,4,5' ? 'weekdays' : !r.byDay || r.byDay.length === 1 ? 'weekly' : 'custom'
  return r.freq
}

export function ruleFor(repeat: Repeat, day: Day): Recurrence | null {
  switch (repeat) {
    case 'daily':
      return { freq: 'daily', interval: 1 }
    case 'weekdays':
      return { freq: 'weekly', interval: 1, byDay: [1, 2, 3, 4, 5] }
    case 'weekly':
      return { freq: 'weekly', interval: 1, byDay: [weekday(day)] }
    case 'monthly':
      return { freq: 'monthly', interval: 1, byMonthDay: Number(day.slice(8)) }
    case 'yearly':
      return { freq: 'yearly', interval: 1, byMonthDay: Number(day.slice(8)) }
    default:
      return null
  }
}
