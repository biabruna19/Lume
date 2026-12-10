import { agendaByDay } from '@/features/agenda/agenda-items'
import { budgetsByCategory, budgetStatus, spentByCategory } from '@/features/finance/plans-store'
import { spendingByCategory } from '@/features/finance/selectors'
import { addDays, daysBetween, dayOf, dayRange, toDate, weekday, weekStart } from '@/features/planner/days'
import { shortDay } from '@/features/planner/parse-task'
import { weekStats } from '@/features/planner/productivity'
import { monthKey, monthName } from '@/features/report/monthly-report'
import { formatCents } from '@/lib/money'

import { amountText, billItems, cardUsage, daysWord, hm, loanText, monthSpentCents, shoppingDue, namesText, openGoalsWithDeadline, openLoansWithDue, pendingHabits, urlFor, type NotifySources } from './notify-items'
import type { NotificationSettings } from './settings'

export type AlertLevel = 'danger' | 'warning' | 'info'
export type Alert = { key: string; kind: string; level: AlertLevel; title: string; body: string; url: string }

const LEVEL: Record<AlertLevel, number> = { danger: 0, warning: 1, info: 2 }

/**
 * Central de avisos (sino): o que precisa de atenção agora, calculado dos dados.
 * Respeita as preferências (tipo desligado = não aparece). As chaves são estáveis
 * enquanto a situação dura, para marcar o que já foi visto.
 */
export function buildAlerts(src: NotifySources, s: NotificationSettings, now: Date): Alert[] {
  const today = dayOf(now)
  const time = hm(now)
  const out: Alert[] = []

  if (s.bills.on) {
    for (const it of billItems(src, addDays(today, -60), addDays(today, s.bills.daysBefore), today)) {
      if (it.day < today) {
        if (it.overdue) out.push({ key: `overdue:${it.key}`, kind: 'bill', level: 'danger', title: 'Conta atrasada', body: `${it.title} · venceu ${shortDay(it.day, today).toLowerCase()}${amountText(it)}`, url: urlFor(it) })
        continue
      }
      const n = daysBetween(today, it.day)
      out.push({ key: `due:${it.key}`, kind: 'bill', level: n <= 1 ? 'warning' : 'info', title: `Vence ${daysWord(n)}`, body: `${it.title}${amountText(it)}`, url: urlFor(it) })
    }
  }

  // dívidas e empréstimos: no prazo combinado (mesma antecedência das contas)
  if (s.bills.on)
    for (const l of openLoansWithDue(src)) {
      const n = daysBetween(today, l.dueOn)
      if (n > s.bills.daysBefore) continue
      const title = n < 0 ? (l.direction === 'lent' ? 'Hora de cobrar' : 'Pagamento combinado passou') : `Combinado para ${daysWord(n)}`
      out.push({ key: `loan:${l.id}:${l.dueOn}`, kind: 'bill', level: n < 0 ? 'warning' : n <= 1 ? 'warning' : 'info', title, body: loanText(l), url: '/financas/dividas' })
    }

  // lista de compras: o que ficou para hoje
  if (s.tasks.on) {
    const buy = shoppingDue(src, today)
    if (buy.length) out.push({ key: `shopping:${today}`, kind: 'task', level: 'info', title: buy.length === 1 ? '1 compra para hoje' : `${buy.length} compras para hoje`, body: namesText(buy.map((i) => i.title)), url: '/planner/compras' })
  }

  const todayItems = agendaByDay(src, today, today, today).get(today) ?? []
  if (s.events.on)
    for (const it of todayItems)
      if (it.source === 'event' && it.kind !== 'bill' && (!it.time || (it.endTime ?? it.time) >= time))
        out.push({ key: `event:${it.key}`, kind: 'event', level: 'info', title: it.time ? `Hoje às ${it.time}` : 'Hoje', body: it.title, url: urlFor(it) })

  if (s.tasks.on) {
    for (const it of todayItems)
      if (it.source === 'task' && !it.done && it.time && it.time >= time)
        out.push({ key: `task:${it.key}`, kind: 'task', level: 'info', title: `Tarefa às ${it.time}`, body: it.title, url: '/planner' })
    const late = src.tasks.filter((t) => !t.completedAt && t.dueOn && t.dueOn < today)
    if (late.length)
      out.push({ key: `tasks-late:${today}`, kind: 'task', level: 'warning', title: late.length === 1 ? '1 tarefa atrasada' : `${late.length} tarefas atrasadas`, body: namesText(late.map((t) => t.title)), url: '/planner' })
  }

  if (s.habits.on && time >= s.habits.time) {
    const pending = pendingHabits(src, today)
    if (pending.length) out.push({ key: `habits:${today}`, kind: 'habit', level: 'info', title: 'Hábitos de hoje', body: `Ainda dá tempo: ${namesText(pending.map((h) => h.name))}`, url: '/planner/habitos' })
  }

  if (s.goals.on)
    for (const g of openGoalsWithDeadline(src)) {
      const n = daysBetween(today, g.targetOn!)
      if (n < 0) out.push({ key: `goal-late:${g.id}:${g.targetOn}`, kind: 'goal', level: 'warning', title: 'Prazo da meta passou', body: `${g.name} · que tal escolher um novo prazo?`, url: `/metas/${g.id}` })
      else if (n <= s.goals.daysBefore) out.push({ key: `goal:${g.id}:${g.targetOn}`, kind: 'goal', level: n <= 1 ? 'warning' : 'info', title: `Prazo da meta ${daysWord(n)}`, body: g.name, url: `/metas/${g.id}` })
    }

  if (s.spending.on) {
    const limit = s.spending.monthlyLimitCents
    if (limit) {
      const spent = monthSpentCents(src, now)
      const pct = Math.floor((spent * 100) / limit)
      if (pct >= 100) out.push({ key: `spend:${monthKey(now)}:100`, kind: 'spending', level: 'danger', title: 'Limite do mês ultrapassado', body: `Gastos de ${formatCents(spent)} para um limite de ${formatCents(limit)}.`, url: '/financas' })
      else if (pct >= 80) out.push({ key: `spend:${monthKey(now)}:80`, kind: 'spending', level: 'warning', title: `Você usou ${pct}% do limite do mês`, body: `Restam ${formatCents(limit - spent)} até ${formatCents(limit)}.`, url: '/financas' })
    }
    if (src.budgets?.length) {
      const spentBy = spentByCategory(src.txs, monthKey(now))
      for (const b of budgetsByCategory(src.budgets).values()) {
        const used = spentBy.get(b.category) ?? 0
        const st = budgetStatus(used, b.limitCents)
        if (st === 'over') out.push({ key: `budget:${b.category}:${monthKey(now)}:100`, kind: 'spending', level: 'danger', title: `${b.category}: orçamento estourado`, body: `${formatCents(used)} gastos para um limite de ${formatCents(b.limitCents)}.`, url: '/financas' })
        else if (st === 'near') out.push({ key: `budget:${b.category}:${monthKey(now)}:80`, kind: 'spending', level: 'warning', title: `${b.category}: perto do limite`, body: `Restam ${formatCents(b.limitCents - used)} de ${formatCents(b.limitCents)}.`, url: '/financas' })
      }
    }
    for (const u of cardUsage(src, now))
      if (u.pct >= s.spending.cardPct)
        out.push({ key: `card:${u.card.id}:${u.statement}`, kind: 'spending', level: u.pct >= 100 ? 'danger' : 'warning', title: `${u.card.name}: ${Math.min(u.pct, 999)}% do limite`, body: u.pct >= 100 ? 'O limite do cartão já foi todo usado.' : 'O limite do cartão está quase todo comprometido.', url: `/financas/cartao/${u.card.id}` })
  }

  if (s.weekly.on && weekday(today) === s.weekly.weekday && time >= s.weekly.time) {
    const start = weekStart(today)
    const w = weekStats(src.tasks, src.habits, src.habitIdx, dayRange(start, addDays(start, 6)), today)
    const spent = spendingByCategory(src.txs, { from: toDate(start), to: toDate(addDays(today, 1)) }).totalCents
    const parts = [`${w.done} ${w.done === 1 ? 'tarefa concluída' : 'tarefas concluídas'}`, w.habitsPct !== null ? `hábitos ${w.habitsPct}%` : null, `gastos ${formatCents(spent)}`].filter(Boolean)
    out.push({ key: `weekly:${today}`, kind: 'weekly', level: 'info', title: 'Resumo da semana', body: parts.join(' · '), url: '/planner?ver=semana' })
  }

  if (s.monthly.on && now.getDate() <= 7) {
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const m = monthKey(prev)
    if (src.txs.some((t) => monthKey(new Date(t.occurredAt)) === m))
      out.push({ key: `monthly:${m}`, kind: 'monthly', level: 'info', title: `Fechamento de ${monthName(m, false)}`, body: 'Entradas, saídas e onde foi seu dinheiro.', url: `/financas/fechamento?mes=${m}` })
  }

  return out.sort((a, b) => LEVEL[a.level] - LEVEL[b.level])
}
