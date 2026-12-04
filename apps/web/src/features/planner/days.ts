/**
 * Dias de calendário como texto "AAAA-MM-DD" (sem hora nem fuso): uma tarefa
 * "para sexta" é para sexta em qualquer fuso, e comparar é comparar texto.
 */
export type Day = string

const pad = (n: number) => String(n).padStart(2, '0')

export const isDay = (v: unknown): v is Day => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && toDate(v).getDate() === Number(v.slice(8))

export function dayOf(d: Date): Day {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Meio-dia local: somar dias nunca cai no dia errado por horário de verão. */
export function toDate(day: Day) {
  return new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 12)
}

export function addDays(day: Day, n: number): Day {
  const d = toDate(day)
  d.setDate(d.getDate() + n)
  return dayOf(d)
}

export const daysInMonth = (year: number, month0: number) => new Date(year, month0 + 1, 0).getDate()

/** Mesmo dia `n` meses depois; dia 31 vira o último dia em meses curtos. */
export function addMonthsClamped(day: Day, n: number, wantedDay = Number(day.slice(8))): Day {
  const d = toDate(day)
  const first = new Date(d.getFullYear(), d.getMonth() + n, 1, 12)
  first.setDate(Math.min(wantedDay, daysInMonth(first.getFullYear(), first.getMonth())))
  return dayOf(first)
}

export const weekday = (day: Day) => toDate(day).getDay()

/** Domingo da semana (a semana do LUME vai de domingo a sábado, como o calendário). */
export const weekStart = (day: Day) => addDays(day, -weekday(day))

export const daysBetween = (a: Day, b: Day) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000)

/** Todos os dias de `from` até `to` (inclusive). */
export function dayRange(from: Day, to: Day): Day[] {
  const out: Day[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}
