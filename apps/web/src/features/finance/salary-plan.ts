import { contributionsInMonth, goalProgress, isActive, savingPlan } from '@/features/goals/goal-math'
import type { Contribution, Goal } from '@/features/goals/goals-store'
import type { Day } from '@/features/planner/days'
import type { Task } from '@/features/planner/tasks-store'

import { dueDate, type Recurring } from './recurring-store'

/**
 * Plano do salário: quando a entrada fixa do mês cai, quanto dela já está
 * reservado para as contas fixas, quanto vai para as metas (o necessário por
 * mês para chegar no prazo) e quanto sobra livre. Tudo em centavos inteiros.
 */
export type SalaryPlan = {
  month: string
  /** Dia em que a maior entrada fixa cai neste mês. */
  payday: Day
  landed: boolean
  incomeCents: number
  bills: { cents: number; count: number; paidCents: number }
  goals: { cents: number; savedCents: number; items: { id: string; name: string; cents: number }[] }
  /** Compras marcadas para "quando eu receber" (valor estimado). */
  shoppingCents: number
  freeCents: number
}

const activeIn = (r: Recurring, month: string) => {
  const d = dueDate(month, r.day)
  return r.startsOn <= d && (!r.endsOn || r.endsOn >= d)
}

/** Próximo dia em que cai a maior entrada fixa (hoje conta). Sem entrada fixa: null. */
export function nextPayday(recurring: Recurring[], today: Day): Day | null {
  const month = today.slice(0, 7)
  const [y, m] = month.split('-').map(Number)
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
  const incomes = recurring.filter((r) => r.type === 'income' && (activeIn(r, month) || activeIn(r, next)))
  if (!incomes.length) return null
  const main = incomes.reduce((a, b) => (b.amountCents > a.amountCents ? b : a))
  const here = dueDate(month, main.day)
  return here >= today && activeIn(main, month) ? here : dueDate(next, main.day)
}

export function salaryPlan(src: { recurring: Recurring[]; goals: Goal[]; contributions: Contribution[]; tasks: Task[]; shoppingCents?: number }, today: Day): SalaryPlan | null {
  const month = today.slice(0, 7)
  const active = src.recurring.filter((r) => activeIn(r, month))
  const incomes = active.filter((r) => r.type === 'income')
  if (!incomes.length) return null
  const main = incomes.reduce((a, b) => (b.amountCents > a.amountCents ? b : a))
  const payday = dueDate(month, main.day)

  const bills = active.filter((r) => r.type === 'expense')
  const billsCents = bills.reduce((s, r) => s + r.amountCents, 0)
  const paidCents = bills.filter((r) => dueDate(month, r.day) <= today).reduce((s, r) => s + r.amountCents, 0)

  // metas com prazo: o valor do mês conta o que já foi guardado neste mês
  const thisMonth = contributionsInMonth(month, src.contributions)
  const items: SalaryPlan['goals']['items'] = []
  let savedCents = 0
  for (const g of src.goals) {
    if (!isActive(g) || g.kind !== 'financial') continue
    const p = goalProgress(g, src.contributions, src.tasks)
    const already = thisMonth.get(g.id) ?? 0
    const plan = savingPlan((p.remainingCents ?? 0) + already, today, g.targetOn)
    if (plan?.status !== 'ok') continue
    items.push({ id: g.id, name: g.name, cents: plan.perMonthCents })
    savedCents += Math.min(already, plan.perMonthCents)
  }
  const goalsCents = items.reduce((s, i) => s + i.cents, 0)
  const incomeCents = incomes.reduce((s, r) => s + r.amountCents, 0)

  return {
    month,
    payday,
    landed: payday <= today,
    incomeCents,
    bills: { cents: billsCents, count: bills.length, paidCents },
    goals: { cents: goalsCents, savedCents, items: items.sort((a, b) => b.cents - a.cents) },
    shoppingCents: src.shoppingCents ?? 0,
    freeCents: incomeCents - billsCents - goalsCents - (src.shoppingCents ?? 0),
  }
}
