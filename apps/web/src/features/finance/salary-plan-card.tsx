import { ChevronRight, Wallet } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router'

import { useContributions, useGoals } from '@/features/goals/goals-store'
import { dayOf } from '@/features/planner/days'
import { useTasks } from '@/features/planner/tasks-store'
import { paydayTotal, useShopping } from '@/features/shopping/shopping-store'
import { formatCents } from '@/lib/money'

import { useRecurring } from './recurring-store'
import { salaryPlan } from './salary-plan'

const SEG = { bills: 'var(--accent)', goals: 'var(--accent-3)', shopping: 'var(--lume-warning)', free: 'var(--lume-chart-income)' }

/** Início: depois que a entrada fixa cai, como o dinheiro do mês se divide. */
export function SalaryPlanCard({ hidden, style }: { hidden: boolean; style?: CSSProperties }) {
  const recurring = useRecurring()
  const goals = useGoals()
  const contributions = useContributions()
  const tasks = useTasks()
  const shopping = useShopping()
  const [today] = useState(() => dayOf(new Date()))
  const plan = salaryPlan({ recurring, goals, contributions, tasks, shoppingCents: paydayTotal(shopping) }, today)
  if (!plan || !plan.landed) return null

  const money = (c: number) => (hidden ? '••••' : formatCents(c))
  const free = Math.max(0, plan.freeCents)
  const total = Math.max(plan.incomeCents, plan.bills.cents + plan.goals.cents + plan.shoppingCents)
  const pct = (c: number) => `${(c * 100) / total}%`
  const rows = [
    { key: 'bills' as const, label: 'Contas fixas', cents: plan.bills.cents, note: plan.bills.count ? `${plan.bills.count} ${plan.bills.count === 1 ? 'conta' : 'contas'}${plan.bills.paidCents ? ` · ${money(plan.bills.paidCents)} já saiu` : ''}` : 'Nenhuma cadastrada' },
    { key: 'goals' as const, label: 'Metas', cents: plan.goals.cents, note: plan.goals.items.length ? plan.goals.items.slice(0, 2).map((g) => g.name).join(', ') + (plan.goals.items.length > 2 ? ` e mais ${plan.goals.items.length - 2}` : '') : 'Metas com prazo entram aqui' },
    ...(plan.shoppingCents ? [{ key: 'shopping' as const, label: 'Compras', cents: plan.shoppingCents, note: 'Marcadas para quando receber' }] : []),
    { key: 'free' as const, label: 'Livre', cents: plan.freeCents, note: plan.freeCents < 0 ? 'Faltou: reveja contas ou prazos' : 'Para o dia a dia' },
  ]

  return (
    <section className="animate-rise rounded-[var(--lume-radius-lg)] border border-line bg-surface p-5" style={style} aria-labelledby="salary-plan-title">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-2"><Wallet className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 id="salary-plan-title" className="text-lume-card font-medium">Plano do salário</h2>
          <p className="text-lume-aux text-fg-3">Entrou {money(plan.incomeCents)} em {plan.payday.slice(8, 10)}/{plan.payday.slice(5, 7)}</p>
        </div>
      </div>

      <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        {plan.bills.cents ? <span className="h-full rounded-full" style={{ width: pct(plan.bills.cents), background: SEG.bills }} /> : null}
        {plan.goals.cents ? <span className="h-full rounded-full" style={{ width: pct(plan.goals.cents), background: SEG.goals }} /> : null}
        {plan.shoppingCents ? <span className="h-full rounded-full" style={{ width: pct(plan.shoppingCents), background: SEG.shopping }} /> : null}
        {free ? <span className="h-full rounded-full" style={{ width: pct(free), background: SEG.free }} /> : null}
      </div>

      <ul className="mt-4 space-y-3">
        {rows.map((r) => (
          <li key={r.key} className="flex items-start gap-3">
            <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: SEG[r.key] }} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-lume-body font-medium">{r.label}</span>
              <span className="block truncate text-lume-aux text-fg-3">{r.note}</span>
            </span>
            <span className={`text-lume-body font-semibold ${r.key === 'free' && r.cents < 0 ? 'text-danger' : ''}`}>{money(r.cents)}</span>
          </li>
        ))}
      </ul>

      <Link to="/financas" className="mt-4 flex items-center justify-end gap-1 text-lume-aux font-medium text-accent-2 hover:text-fg">
        Ajustar contas fixas <ChevronRight className="size-3.5" aria-hidden />
      </Link>
    </section>
  )
}
