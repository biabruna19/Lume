import { Link } from 'react-router'

import { Muted } from '@/features/report/report-blocks'
import { formatCents } from '@/lib/money'

import { contributionsInMonth } from './goal-math'
import { useContributions, useGoals } from './goals-store'

/** Fechamento: quanto foi guardado (ou retirado) em cada meta financeira no mês. */
export function GoalsMonthBlock({ month }: { month: string }) {
  const goals = useGoals()
  const byGoal = contributionsInMonth(month, useContributions())
  const rows = goals.filter((g) => byGoal.has(g.id)).map((g) => ({ goal: g, cents: byGoal.get(g.id)! }))
  const total = rows.reduce((s, r) => s + r.cents, 0)
  if (!rows.length)
    return <Muted>{goals.some((g) => g.kind === 'financial') ? 'Nenhum aporte nas metas neste mês.' : 'Crie uma meta financeira em Metas para acompanhar quanto você guarda por mês.'}</Muted>
  return (
    <div className="space-y-3">
      <ul className="space-y-2 text-lume-body">
        {rows.map(({ goal, cents }) => (
          <li key={goal.id} className="flex justify-between gap-3">
            <Link to={`/metas/${goal.id}`} className="min-w-0 truncate hover:text-accent-2">{goal.name}</Link>
            <span className={`shrink-0 whitespace-nowrap tabular-nums ${cents < 0 ? 'text-[var(--lume-coral)]' : ''}`}>{cents < 0 ? '−' : ''}{formatCents(Math.abs(cents))}</span>
          </li>
        ))}
      </ul>
      {rows.length > 1 ? (
        <p className="flex justify-between gap-3 border-t border-line pt-2 text-lume-body font-medium">
          <span>Total guardado</span><span className="tabular-nums">{total < 0 ? '−' : ''}{formatCents(Math.abs(total))}</span>
        </p>
      ) : null}
      <Muted>Aportes registrados nas metas. Eles não entram em entradas nem em despesas.</Muted>
    </div>
  )
}
