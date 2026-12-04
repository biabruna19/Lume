import { toCents } from '@/features/finance/parse-entry'
import { dayOf, type Day } from '@/features/planner/days'
import { parseTask } from '@/features/planner/parse-task'
import { toRRule } from '@/features/planner/recurrence'

import type { EventKind } from './events-store'

/**
 * Compromisso escrito como se fala:
 *   "Dentista sexta 15h"                → Consulta, sexta, 15:00
 *   "Reunião amanhã 9h às 10h30"        → Reunião, amanhã, 09:00–10:30
 *   "Aniversário da mãe 12/03"          → Data importante, todo ano
 *   "Conta de luz todo dia 10 R$ 180"   → Vencimento, todo mês, R$ 180,00
 * Usa o mesmo leitor de datas das tarefas. Determinístico: nada é inventado.
 */
export type ParsedEvent = {
  title: string
  kind: EventKind
  startsOn: Day
  startTime: string | null
  endTime: string | null
  recurrence: string | null
  amountCents: number | null
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const pad = (n: number) => String(n).padStart(2, '0')

const KINDS: [EventKind, RegExp][] = [
  ['bill', /\b(pagar|vencimento|vence|boleto|conta\s+de|aluguel|condominio|iptu|ipva|mensalidade|parcela)\b/],
  ['medical', /\b(dentista|medic[oa]|consulta|exame|terapia|psicolog[oa]|fisio(terapia)?|vacina|dermato(logista)?|cardio(logista)?|ginecologista|oftalmo(logista)?|pediatra|nutricionista)\b/],
  ['meeting', /\b(reuniao|call|entrevista|alinhamento|daily|1:1)\b/],
  ['trip', /\b(viagem|viajar|voo|hotel|ferias)\b/],
  ['important_date', /\b(aniversario|niver|bodas|formatura|casamento|aniversario\s+de\s+casamento)\b/],
  ['reminder', /\b(lembrar|lembrete)\b/],
]

export function inferKind(title: string): EventKind {
  const t = fold(title)
  return KINDS.find(([, re]) => re.test(t))?.[0] ?? 'appointment'
}

export function parseEvent(text: string, opts: { today?: Date; defaultDay?: Day } = {}): ParsedEvent | null {
  const today = dayOf(opts.today ?? new Date())
  let work = text

  // valor: "R$ 180", "180 reais", "R$ 1.234,56"
  let amountCents: number | null = null
  const money = /(?:r\$\s*(\d[\d.]*(?:,\d{1,2})?)|\b(\d[\d.]*(?:,\d{1,2})?)\s*(?:reais|real)\b)/i.exec(work)
  if (money) {
    amountCents = toCents(money[1] ?? money[2])
    work = work.slice(0, money.index) + ' ' + work.slice(money.index + money[0].length)
  }

  // fim: "9h às 10h30", "14h-15h", "das 9 às 11"
  let endTime: string | null = null
  const range = /\b(?:das\s+)?([01]?\d|2[0-3])(?:h([0-5]\d)?|:([0-5]\d))?\s*(?:-|–|a|às|as|até|ate)\s*([01]?\d|2[0-3])(?:h([0-5]\d)?|:([0-5]\d))?(?=\s|$|[,.;!])/i.exec(work)
  // só vale como intervalo se pelo menos um lado tiver "h" ou ":" (evita "2 a 3 pessoas")
  if (range && (/\d\s*[h:]/i.test(range[0]) || /^das\s/i.test(range[0]))) {
    const start = `${pad(Number(range[1]))}:${range[2] ?? range[3] ?? '00'}`
    const end = `${pad(Number(range[4]))}:${range[5] ?? range[6] ?? '00'}`
    work = work.slice(0, range.index) + ` ${start.replace(':', 'h')} ` + work.slice(range.index + range[0].length)
    if (end > start) endTime = end
  }

  const t = parseTask(work, { today: opts.today })
  if (!t) return null
  const kind = inferKind(t.title)
  let recurrence = t.recurrence
  const startsOn = t.dueOn ?? opts.defaultDay ?? today
  // datas importantes repetem todo ano (a menos que o texto diga outra coisa)
  if (kind === 'important_date' && !recurrence && t.dueOn) recurrence = toRRule({ freq: 'yearly', interval: 1, byMonthDay: Number(startsOn.slice(8)) })
  return {
    title: t.title,
    kind,
    startsOn,
    startTime: t.dueTime,
    endTime: t.dueTime ? endTime : null,
    recurrence,
    amountCents: kind === 'bill' ? amountCents : null,
  }
}
