import type { Budget } from '@/features/finance/plans-store'
import { isOpen, remainingCents, type Loan } from '@/features/finance/loan-math'
import type { ShoppingItem } from '@/features/shopping/shopping-store'
import { agendaByDay, type AgendaItem, type AgendaSources } from '@/features/agenda/agenda-items'
import type { CreditCard } from '@/features/finance/accounts-store'
import { cardSummary } from '@/features/finance/card-cycle'
import { monthPeriod, spendingByCategory } from '@/features/finance/selectors'
import { goalProgress, isActive } from '@/features/goals/goal-math'
import type { Contribution, Goal } from '@/features/goals/goals-store'
import { addDays, dayOf, type Day } from '@/features/planner/days'
import { habitIsDoneOn, isDue, parseSchedule, weekCount, type Habit, type LogIndex } from '@/features/planner/habits'
import { formatCents } from '@/lib/money'

/**
 * Tudo que os avisos precisam. Os avisos são sempre calculados dos dados reais:
 * nada é gravado em dobro (a agenda de envio é refeita a cada mudança).
 */
export type NotifySources = AgendaSources & {
  goals: Goal[]
  contributions: Contribution[]
  habits: Habit[]
  habitIdx: LogIndex
  /** Orçamentos por categoria (ausente = nenhum). */
  budgets?: Budget[]
  /** Dívidas e empréstimos (ausente = nenhum). */
  loans?: Loan[]
  /** Lista de compras (ausente = nenhuma). */
  shopping?: ShoppingItem[]
}

/** Compras marcadas para o dia (ou atrasadas) e ainda não feitas. */
export const shoppingDue = (src: NotifySources, day: Day) => (src.shopping ?? []).filter((i) => !i.boughtAt && i.plan === 'date' && !!i.plannedOn && i.plannedOn <= day)

/** Empréstimos em aberto com data combinada (para lembrar de cobrar ou pagar). */
export const openLoansWithDue = (src: NotifySources) => (src.loans ?? []).filter((l): l is Loan & { dueOn: Day } => isOpen(l) && !!l.dueOn && remainingCents(l) > 0)
export const loanText = (l: Loan) => (l.direction === 'lent' ? `Cobrar ${formatCents(remainingCents(l))} de ${l.person}` : `Pagar ${formatCents(remainingCents(l))} para ${l.person}`)

export const hm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
/** Dia + "HH:MM" no horário deste aparelho. */
export function at(day: Day, time: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  return new Date(y, m - 1, d, h, mi)
}

export const isBill = (it: AgendaItem) => it.kind === 'bill' || it.source === 'statement'
export const amountText = (it: AgendaItem) => (it.amountCents ? ` · ${formatCents(it.amountCents)}` : '')

/** Onde o aviso leva ao ser tocado. */
export function urlFor(it: AgendaItem): string {
  if (it.source === 'statement') return `/financas/cartao/${it.refId}`
  if (it.source === 'goal') return `/metas/${it.refId}`
  if (it.source === 'project') return `/metas/projetos/${it.refId}`
  if (it.source === 'task') return '/planner'
  return `/agenda?ver=dia&dia=${it.day}`
}

/** Contas a pagar e faturas não pagas entre os dias (só o primeiro dia de cada uma). */
export function billItems(src: NotifySources, from: Day, to: Day, today: Day) {
  const out: AgendaItem[] = []
  for (const list of agendaByDay(src, from, to, today).values()) for (const it of list) if (isBill(it) && !it.done && (it.part?.n ?? 1) === 1) out.push(it)
  return out
}

/** Hábitos ativos esperados no dia e ainda não feitos ("N por semana": enquanto não bateu a meta). */
export function pendingHabits(src: NotifySources, day: Day) {
  return src.habits.filter((h) => {
    if (h.archivedAt || dayOf(new Date(h.createdAt)) > day || !isDue(h, day) || habitIsDoneOn(src.habitIdx, h, day)) return false
    const s = parseSchedule(h.schedule)
    return !(s?.kind === 'weekly' && weekCount(src.habitIdx, h, day) >= s.times)
  })
}

export const namesText = (names: string[], max = 3) => (names.length > max ? `${names.slice(0, max).join(', ')} e mais ${names.length - max}` : names.join(', '))

/** Metas ativas com prazo e ainda não alcançadas. */
export const openGoalsWithDeadline = (src: NotifySources) =>
  src.goals.filter((g) => isActive(g) && g.targetOn && !goalProgress(g, src.contributions, src.tasks).reached)

/** Gasto do mês (despesas, sem transferências nem faturas pagas). */
export const monthSpentCents = (src: NotifySources, now: Date) => spendingByCategory(src.txs, monthPeriod(now)).totalCents

/** Cartões com limite e quanto dele está comprometido (%). */
export function cardUsage(src: NotifySources, now: Date) {
  return src.methods
    .filter((m): m is CreditCard => m.kind === 'card' && !!(m as CreditCard).limitCents)
    .map((card) => {
      const s = cardSummary(card, src.txs, now)
      return { card, statement: s.current.key, pct: Math.floor((s.usedCents * 100) / card.limitCents!) }
    })
}

export const daysWord = (n: number) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)
export const nextDays = (day: Day, n: number) => Array.from({ length: n }, (_, i) => addDays(day, i))
