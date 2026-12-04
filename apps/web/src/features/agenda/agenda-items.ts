import type { CreditCard, PaymentMethod } from '@/features/finance/accounts-store'
import { cardStatements } from '@/features/finance/card-cycle'
import type { Transaction } from '@/features/finance/transactions-store'
import type { Goal, Project } from '@/features/goals/goals-store'
import { addDays, daysBetween, dayRange, toDate, type Day } from '@/features/planner/days'
import { isDone } from '@/features/planner/views'
import type { ListColor, Task } from '@/features/planner/tasks-store'

import { occurrenceStarts, type CalendarEvent, type EventKind } from './events-store'

/**
 * A Agenda une, sem copiar cadastros:
 *   - compromissos (calendar_events), já com as repetições expandidas;
 *   - tarefas com data e horário (Planner);
 *   - vencimentos das faturas dos cartões (calculados do ciclo do cartão);
 *   - prazos das metas e início/entrega dos projetos (não pausados).
 * Nada disso é gravado de novo: a lista é montada a cada vez.
 */
export type AgendaSource = 'event' | 'task' | 'statement' | 'goal' | 'project'

export type AgendaItem = {
  /** Único no dia (a mesma série aparece em vários dias). */
  key: string
  source: AgendaSource
  /** Id do compromisso, da tarefa, do cartão, da meta ou do projeto. */
  refId: string
  day: Day
  /** null = dia inteiro. */
  time: string | null
  endTime: string | null
  title: string
  kind: EventKind | 'task' | 'statement' | 'goal' | 'project_start' | 'project_end'
  color: ListColor
  location?: string
  amountCents?: number | null
  /** Tarefa concluída · conta/fatura paga. */
  done: boolean
  /** Conta ou fatura não paga depois do vencimento. */
  overdue: boolean
  /** Evento de vários dias: "Dia 2 de 5". */
  part?: { n: number; of: number }
  /** Ocorrência (dia de início) da série, para marcar como paga. */
  occurrence?: Day
  /** Faz parte de uma série que repete. */
  repeats?: boolean
  /** Fatura: mês do fechamento (AAAA-MM). */
  statement?: string
}

export const kindColor: Record<AgendaItem['kind'], ListColor> = {
  appointment: 'violeta',
  meeting: 'azul',
  trip: 'verde',
  medical: 'rosa',
  important_date: 'amarelo',
  reminder: 'azul',
  bill: 'laranja',
  other: 'violeta',
  task: 'violeta',
  statement: 'laranja',
  goal: 'verde',
  project_start: 'azul',
  project_end: 'azul',
}

export type AgendaSources = {
  events: CalendarEvent[]
  tasks: Task[]
  methods: PaymentMethod[]
  txs: Transaction[]
  goals?: Goal[]
  projects?: Project[]
}

const isCard = (m: PaymentMethod): m is CreditCard => m.kind === 'card'

/** Itens de cada dia entre `from` e `to` (inclusive), já ordenados. */
export function agendaByDay(src: AgendaSources, from: Day, to: Day, today: Day): Map<Day, AgendaItem[]> {
  const map = new Map<Day, AgendaItem[]>(dayRange(from, to).map((d) => [d, []]))
  const push = (it: AgendaItem) => map.get(it.day)?.push(it)

  for (const e of src.events) {
    const span = daysBetween(e.startsOn, e.endsOn)
    for (const start of occurrenceStarts(e, from, to)) {
      const paid = e.doneDates.includes(start)
      for (let i = 0; i <= span; i++) {
        const day = addDays(start, i)
        if (day < from || day > to) continue
        const first = i === 0
        const last = i === span
        push({
          key: `e:${e.id}:${day}`,
          source: 'event',
          refId: e.id,
          day,
          // vários dias: o horário de início vale no primeiro dia; o de fim, no último
          time: span ? (first ? e.startTime : null) : e.startTime,
          endTime: span ? (last ? e.endTime : null) : e.endTime,
          title: e.title,
          kind: e.kind,
          color: kindColor[e.kind],
          location: e.location || undefined,
          amountCents: e.kind === 'bill' ? e.amountCents : undefined,
          done: e.kind === 'bill' && paid,
          overdue: e.kind === 'bill' && !paid && start < today,
          part: span ? { n: i + 1, of: span + 1 } : undefined,
          occurrence: start,
          repeats: !!e.recurrence,
        })
      }
    }
  }

  for (const t of src.tasks) {
    if (!t.dueOn || !t.dueTime || t.dueOn < from || t.dueOn > to) continue
    push({ key: `t:${t.id}`, source: 'task', refId: t.id, day: t.dueOn, time: t.dueTime, endTime: null, title: t.title, kind: 'task', color: kindColor.task, done: isDone(t), overdue: false, repeats: !!t.recurrence })
  }

  const cards = src.methods.filter(isCard)
  if (cards.length) {
    const now = toDate(today)
    for (const card of cards) {
      for (const s of cardStatements(card, src.txs, now)) {
        if (s.dueOn < from || s.dueOn > to) continue
        // fatura sem compras nem pagamentos não é um compromisso
        if (!s.items.length && !s.payments.length) continue
        const paid = s.totalCents > 0 && s.remainingCents === 0
        push({
          key: `s:${card.id}:${s.key}`,
          source: 'statement',
          refId: card.id,
          day: s.dueOn,
          time: null,
          endTime: null,
          title: `Fatura ${card.name}`,
          kind: 'statement',
          color: kindColor.statement,
          amountCents: s.status === 'paga' ? s.totalCents : s.remainingCents,
          done: paid,
          overdue: s.status === 'vencida',
          statement: s.key,
        })
      }
    }
  }

  for (const g of src.goals ?? []) {
    if (!g.targetOn || g.archivedAt || g.targetOn < from || g.targetOn > to) continue
    push({ key: `g:${g.id}`, source: 'goal', refId: g.id, day: g.targetOn, time: null, endTime: null, title: g.name, kind: 'goal', color: g.color, done: !!g.completedAt, overdue: false })
  }

  for (const p of src.projects ?? []) {
    if (p.archivedAt) continue
    const marks: [Day | null, 'project_start' | 'project_end'][] = [[p.startsOn, 'project_start'], [p.endsOn, 'project_end']]
    for (const [day, kind] of marks) {
      if (!day || day < from || day > to) continue
      // início some quando o projeto acaba (só a entrega fica como registro)
      if (kind === 'project_start' && p.completedAt) continue
      push({ key: `p:${p.id}:${kind}`, source: 'project', refId: p.id, day, time: null, endTime: null, title: p.name, kind, color: p.color, done: !!p.completedAt, overdue: false })
    }
  }

  // dia inteiro primeiro; depois pelo horário
  for (const list of map.values()) list.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title, 'pt-BR'))
  return map
}

/** Próximos itens a partir de hoje (não concluídos), até `days` dias. Contas vencidas e não pagas vêm antes. */
export function upcoming(src: AgendaSources, today: Day, days = 7, nowTime?: string): AgendaItem[] {
  const map = agendaByDay(src, addDays(today, -60), addDays(today, days - 1), today)
  const out: AgendaItem[] = []
  for (const [day, list] of map) {
    for (const it of list) {
      if (it.done) continue
      if (day < today) {
        if (it.overdue && (it.part?.n ?? 1) === 1) out.push(it)
        continue
      }
      // vários dias: uma vez só (no início, ou hoje se já está acontecendo)
      if (it.part && it.part.n > 1 && day !== today) continue
      // hoje: o que já passou (com horário) sai da lista
      if (day === today && nowTime && it.time && (it.endTime ?? it.time) < nowTime && it.source !== 'statement') continue
      out.push(it)
    }
  }
  return out
}

/** Quantos itens não concluídos há no dia (para os pontos do calendário). */
export const pendingCount = (items: AgendaItem[] | undefined) => items?.filter((i) => !i.done).length ?? 0
