import { agendaByDay } from '@/features/agenda/agenda-items'
import { addDays, dayOf, weekday, type Day } from '@/features/planner/days'
import { monthKey, monthName } from '@/features/report/monthly-report'
import { formatCents } from '@/lib/money'

import { amountText, at, billItems, cardUsage, daysWord, loanText, monthSpentCents, namesText, nextDays, openGoalsWithDeadline, openLoansWithDue, pendingHabits, urlFor, type NotifySources } from './notify-items'
import type { NotificationSettings } from './settings'

/**
 * Agenda de avisos para o celular (Web Push). O app calcula o que deve ser avisado
 * nos próximos dias e guarda na tabela `notifications`; um job no servidor só envia
 * o que chegou na hora. Mudou algo (pagou a conta, concluiu a tarefa)? A agenda é
 * refeita e o aviso que não vale mais é apagado antes de sair.
 */
export type ScheduledNotification = { key: string; kind: NotificationKind; title: string; body: string; url: string; at: Date }
export type NotificationKind = 'bill' | 'event' | 'task' | 'habit' | 'goal' | 'spending' | 'weekly' | 'monthly'

export const SCHEDULE_DAYS = 14
const MAX = 200
const OVERDUE: Record<NotificationSettings['bills']['overdue'], number[]> = { daily: [1, 2, 3, 4, 5, 6, 7], every3: [1, 4, 7], once: [1], off: [] }
const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)

export function buildSchedule(src: NotifySources, s: NotificationSettings, now: Date, days = SCHEDULE_DAYS): ScheduledNotification[] {
  const today = dayOf(now)
  const last = addDays(today, days - 1)
  const end = at(addDays(last, 1), '00:00')
  const out: ScheduledNotification[] = []
  const add = (n: ScheduledNotification, immediate = false) => {
    if (immediate || (n.at > now && n.at < end)) out.push({ ...n, title: cut(n.title, 120), body: cut(n.body, 300) })
  }

  if (s.bills.on) {
    // contas vencidas há até 7 dias ainda podem ter lembrete de atraso
    for (const it of billItems(src, addDays(today, -7), addDays(last, s.bills.daysBefore), today)) {
      const base = { kind: 'bill' as const, url: urlFor(it) }
      if (s.bills.daysBefore > 0)
        add({ ...base, key: `bill:${it.key}:pre`, title: `Vence ${daysWord(s.bills.daysBefore)}`, body: `${it.title}${amountText(it)}`, at: at(addDays(it.day, -s.bills.daysBefore), s.bills.time) })
      add({ ...base, key: `bill:${it.key}:day`, title: 'Vence hoje', body: `${it.title}${amountText(it)}`, at: at(it.day, s.bills.time) })
      for (const o of OVERDUE[s.bills.overdue])
        add({ ...base, key: `bill:${it.key}:late${o}`, title: 'Conta atrasada', body: `${it.title} venceu há ${o} ${o === 1 ? 'dia' : 'dias'}${amountText(it)}`, at: at(addDays(it.day, o), s.bills.time) })
    }
  }

  if (s.bills.on)
    for (const l of openLoansWithDue(src)) {
      const base = { kind: 'bill' as const, url: '/financas/dividas', body: loanText(l) }
      if (s.bills.daysBefore > 0) add({ ...base, key: `loan:${l.id}:${l.dueOn}:pre`, title: `Combinado para ${daysWord(s.bills.daysBefore)}`, at: at(addDays(l.dueOn, -s.bills.daysBefore), s.bills.time) })
      add({ ...base, key: `loan:${l.id}:${l.dueOn}:day`, title: l.direction === 'lent' ? 'Dia de cobrar' : 'Dia de pagar', at: at(l.dueOn, s.bills.time) })
    }

  // lista de compras: um aviso por dia com o que comprar (no horário dos avisos de contas)
  if (s.tasks.on)
    for (let d = today; d <= last; d = addDays(d, 1)) {
      const buy = (src.shopping ?? []).filter((i) => !i.boughtAt && i.plan === 'date' && i.plannedOn === d)
      if (buy.length) add({ key: `shopping:${d}`, kind: 'task', title: buy.length === 1 ? 'Compra de hoje' : `${buy.length} compras para hoje`, body: namesText(buy.map((i) => i.title)), url: '/planner/compras', at: at(d, s.bills.time) })
    }

  if (s.events.on || s.tasks.on) {
    for (const list of agendaByDay(src, today, addDays(last, 1), today).values())
      for (const it of list) {
        if (s.events.on && it.source === 'event' && it.kind !== 'bill' && (it.part?.n ?? 1) === 1) {
          const when = it.time
            ? new Date(at(it.day, it.time).getTime() - s.events.minutesBefore * 60_000)
            : s.events.minutesBefore === 1440 ? at(addDays(it.day, -1), '20:00') : at(it.day, '08:00')
          const lead = it.time ? (s.events.minutesBefore === 1440 ? `Amanhã às ${it.time}` : s.events.minutesBefore ? `Em ${s.events.minutesBefore} min (${it.time})` : `Agora (${it.time})`) : s.events.minutesBefore === 1440 ? 'Amanhã' : 'Hoje'
          add({ key: `event:${it.key}:${when.toISOString()}`, kind: 'event', title: lead, body: it.title + (it.location ? ` · ${it.location}` : ''), url: urlFor(it), at: when })
        }
        if (s.tasks.on && it.source === 'task' && !it.done && it.time) {
          const when = new Date(at(it.day, it.time).getTime() - s.tasks.minutesBefore * 60_000)
          add({ key: `task:${it.refId}:${when.toISOString()}`, kind: 'task', title: s.tasks.minutesBefore ? `Tarefa às ${it.time}` : 'Hora da tarefa', body: it.title, url: '/planner', at: when })
        }
      }
  }

  if (s.habits.on)
    for (const d of nextDays(today, days)) {
      const names = pendingHabits(src, d).map((h) => h.name)
      if (names.length) add({ key: `habits:${d}`, kind: 'habit', title: d === today ? 'Hábitos de hoje' : 'Seus hábitos de hoje', body: `Ainda dá tempo: ${namesText(names)}`, url: '/planner/habitos', at: at(d, s.habits.time) })
    }

  if (s.goals.on)
    for (const g of openGoalsWithDeadline(src)) {
      const due = g.targetOn as Day
      add({ key: `goal:${g.id}:pre:${due}`, kind: 'goal', title: `Prazo da meta em ${s.goals.daysBefore} dias`, body: g.name, url: `/metas/${g.id}`, at: at(addDays(due, -s.goals.daysBefore), '09:00') })
      add({ key: `goal:${g.id}:day:${due}`, kind: 'goal', title: 'Prazo da meta é hoje', body: g.name, url: `/metas/${g.id}`, at: at(due, '09:00') })
    }

  if (s.spending.on) {
    // limites: avisa assim que passa do ponto (uma vez por mês / por fatura)
    const limit = s.spending.monthlyLimitCents
    if (limit) {
      const spent = monthSpentCents(src, now)
      const m = monthKey(now)
      if (spent >= limit) add({ key: `spend:${m}:100`, kind: 'spending', title: 'Limite do mês ultrapassado', body: `Gastos de ${formatCents(spent)} para um limite de ${formatCents(limit)}.`, url: '/financas', at: now }, true)
      else if (spent * 100 >= limit * 80) add({ key: `spend:${m}:80`, kind: 'spending', title: 'Perto do limite do mês', body: `Restam ${formatCents(limit - spent)} até ${formatCents(limit)}.`, url: '/financas', at: now }, true)
    }
    for (const u of cardUsage(src, now))
      if (u.pct >= s.spending.cardPct)
        add({ key: `card:${u.card.id}:${u.statement}:${s.spending.cardPct}`, kind: 'spending', title: `${u.card.name}: ${Math.min(u.pct, 999)}% do limite`, body: 'O limite do cartão está quase todo comprometido.', url: `/financas/cartao/${u.card.id}`, at: now }, true)
  }

  if (s.weekly.on)
    for (const d of nextDays(today, days))
      if (weekday(d) === s.weekly.weekday)
        add({ key: `weekly:${d}`, kind: 'weekly', title: 'Resumo da semana', body: 'Veja as tarefas concluídas, seus hábitos e os gastos da semana.', url: '/planner?ver=semana', at: at(d, s.weekly.time) })

  if (s.monthly.on && src.txs.length)
    for (const d of nextDays(today, days))
      if (d.endsWith('-01')) {
        const prev = monthKey(new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 2, 1))
        add({ key: `monthly:${prev}`, kind: 'monthly', title: `Fechamento de ${monthName(prev, false)}`, body: 'Entradas, saídas e onde foi seu dinheiro no mês.', url: `/financas/fechamento?mes=${prev}`, at: at(d, s.monthly.time) })
      }

  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX)
}
