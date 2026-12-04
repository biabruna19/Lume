import { addDays, addMonthsClamped, daysBetween, toDate, weekStart, weekday, type Day } from './days'

/**
 * Repetição de tarefas. Guardada como um pedaço do padrão RRULE (RFC 5545), o
 * mesmo usado por agendas, para servir depois à Agenda e a calendários externos:
 *   FREQ=DAILY|WEEKLY|MONTHLY|YEARLY; INTERVAL=n; BYDAY=MO,WE (semanal);
 *   BYMONTHDAY=31 (mensal: lembra o dia pedido mesmo depois de um mês curto).
 */
export type Freq = 'daily' | 'weekly' | 'monthly' | 'yearly'
export type Recurrence = { freq: Freq; interval: number; byDay?: number[]; byMonthDay?: number }

const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const
const FREQS: Record<string, Freq> = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }

export function toRRule(r: Recurrence): string {
  const parts = [`FREQ=${r.freq.toUpperCase()}`]
  if (r.interval > 1) parts.push(`INTERVAL=${r.interval}`)
  if (r.freq === 'weekly' && r.byDay?.length) parts.push(`BYDAY=${[...r.byDay].sort().map((d) => CODES[d]).join(',')}`)
  if ((r.freq === 'monthly' || r.freq === 'yearly') && r.byMonthDay) parts.push(`BYMONTHDAY=${r.byMonthDay}`)
  return parts.join(';')
}

/** Lê só o que o LUME escreve; qualquer outra coisa é "não repete". */
export function parseRRule(rule: string | null | undefined): Recurrence | null {
  if (!rule || rule.length > 200) return null
  const kv = new Map(rule.split(';').map((p) => p.split('=') as [string, string]))
  const freq = FREQS[kv.get('FREQ') ?? '']
  if (!freq) return null
  const interval = kv.has('INTERVAL') ? Number(kv.get('INTERVAL')) : 1
  if (!Number.isInteger(interval) || interval < 1 || interval > 99) return null
  const r: Recurrence = { freq, interval }
  if (kv.has('BYDAY')) {
    const days = kv.get('BYDAY')!.split(',').map((c) => CODES.indexOf(c as (typeof CODES)[number]))
    if (freq !== 'weekly' || days.some((d) => d < 0)) return null
    r.byDay = [...new Set(days)].sort()
  }
  if (kv.has('BYMONTHDAY')) {
    const d = Number(kv.get('BYMONTHDAY'))
    if ((freq !== 'monthly' && freq !== 'yearly') || !Number.isInteger(d) || d < 1 || d > 31) return null
    r.byMonthDay = d
  }
  return r
}

/** Próxima data depois de `from` (a data da ocorrência que acabou de ser feita). */
export function nextOccurrence(r: Recurrence, from: Day): Day {
  switch (r.freq) {
    case 'daily':
      return addDays(from, r.interval)
    case 'weekly': {
      const days = r.byDay?.length ? r.byDay : [weekday(from)]
      const base = weekStart(from)
      for (let d = addDays(from, 1); ; d = addDays(d, 1)) {
        const week = Math.floor(daysBetween(base, weekStart(d)) / 7)
        if (week % r.interval === 0 && days.includes(weekday(d))) return d
      }
    }
    case 'monthly':
      return addMonthsClamped(from, r.interval, r.byMonthDay)
    case 'yearly':
      return addMonthsClamped(from, 12 * r.interval, r.byMonthDay)
  }
}

/** Primeira data que vale para a regra a partir de `start` (inclusive). */
export function firstOccurrence(r: Recurrence, start: Day): Day {
  if (r.freq === 'weekly' && r.byDay?.length && !r.byDay.includes(weekday(start))) return nextOccurrence({ ...r, interval: 1 }, start)
  return start
}

const shortDays = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const longDays = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Sábado e domingo são masculinos: "Todo sábado", "Toda segunda". */
export const everyDay = (d: number) => `${d === 0 || d === 6 ? 'Todo' : 'Toda'} ${longDays[d]}`

/** "Toda semana (seg, qua)" · "A cada 2 dias" · "Todo mês, dia 31". */
export function describeRecurrence(r: Recurrence, anchor?: Day | null): string {
  const n = r.interval
  if (r.freq === 'daily') return n === 1 ? 'Todo dia' : `A cada ${n} dias`
  if (r.freq === 'weekly') {
    const days = r.byDay ?? (anchor ? [weekday(anchor)] : [])
    if (n === 1 && days.join() === '1,2,3,4,5') return 'Dias úteis'
    if (n === 1 && days.length === 7) return 'Todo dia'
    const base = n === 1 ? 'Toda semana' : `A cada ${n} semanas`
    if (days.length === 1) return n === 1 ? everyDay(days[0]) : `${base} (${longDays[days[0]]})`
    return days.length ? `${base} (${days.map((d) => shortDays[d]).join(', ')})` : base
  }
  const dayNum = r.byMonthDay ?? (anchor ? Number(anchor.slice(8)) : null)
  if (r.freq === 'monthly') return `${n === 1 ? 'Todo mês' : `A cada ${n} meses`}${dayNum ? `, dia ${dayNum}` : ''}`
  const when = anchor ? `, ${String(toDate(anchor).getDate()).padStart(2, '0')}/${anchor.slice(5, 7)}` : ''
  return `${n === 1 ? 'Todo ano' : `A cada ${n} anos`}${when}`
}
