import { occurrenceStarts, type CalendarEvent } from '@/features/agenda/events-store'
import type { Recurring } from '@/features/finance/recurring-store'

import { addDays, type Day } from './days'
import { describeRecurrence, parseRRule } from './recurrence'
import type { Task } from './tasks-store'

/**
 * "Se repete sozinho" na Rotina: tudo que já tem repetição em outro lugar do app
 * aparece aqui automaticamente, sem copiar cadastros:
 *   - compromissos que repetem (Agenda): "Inglês toda segunda 19h", "Conta de luz todo dia 10";
 *   - contas fixas e entradas fixas (Finanças): salário, vale-transporte, aluguel, assinaturas;
 *   - tarefas que repetem (Planner).
 * Editar o item muda o original, então a rotina acompanha sozinha.
 */
export type AutoSource = 'event' | 'fixed' | 'task'
export type AutoItem = {
  key: string
  source: AutoSource
  refId: string
  title: string
  /** "Todo mês, dia 5 · 19:00" */
  when: string
  /** O que é, em uma palavra: "Compromisso", "Conta fixa", "Entrada fixa", "Tarefa". */
  label: string
  amountCents: number | null
  /** Horário ("HH:MM") ou null. */
  time: string | null
  /** Acontece hoje. */
  today: boolean
}

const withTime = (s: string, time: string | null) => (time ? `${s} · ${time}` : s)
const monthOf = (day: Day) => day.slice(0, 7)
function dueOn(month: string, d: number): Day {
  const last = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate()
  return `${month}-${String(Math.min(d, last)).padStart(2, '0')}`
}

export function autoRoutine({ events, fixed, tasks, today }: { events: CalendarEvent[]; fixed: Recurring[]; tasks: Task[]; today: Day }): AutoItem[] {
  const out: AutoItem[] = []
  const horizon = addDays(today, 400)

  for (const e of events) {
    const rule = parseRRule(e.recurrence)
    if (!rule || !occurrenceStarts(e, today, horizon).length) continue // sem repetição ou já terminou
    out.push({
      key: `e:${e.id}`, source: 'event', refId: e.id, title: e.title,
      when: withTime(describeRecurrence(rule, e.startsOn), e.startTime),
      label: e.kind === 'bill' ? 'Conta' : 'Compromisso',
      amountCents: e.amountCents, time: e.startTime, today: occurrenceStarts(e, today, today).length > 0,
    })
  }

  for (const r of fixed) {
    if (r.endsOn && r.endsOn < today) continue
    const due = dueOn(monthOf(today), r.day)
    out.push({
      key: `f:${r.id}`, source: 'fixed', refId: r.id, title: r.description,
      when: `Todo mês, dia ${r.day}`,
      label: r.type === 'income' ? 'Entrada fixa' : 'Conta fixa',
      amountCents: r.amountCents, time: null, today: due === today && r.startsOn <= today,
    })
  }

  for (const t of tasks) {
    const rule = parseRRule(t.recurrence)
    if (!rule || !t.dueOn) continue
    out.push({
      key: `t:${t.id}`, source: 'task', refId: t.id, title: t.title,
      when: withTime(describeRecurrence(rule, t.dueOn), t.dueTime),
      label: 'Tarefa', amountCents: null, time: t.dueTime, today: t.dueOn === today && t.completedAt === null,
    })
  }

  return out.sort((a, b) => Number(b.today) - Number(a.today) || a.title.localeCompare(b.title, 'pt-BR'))
}

