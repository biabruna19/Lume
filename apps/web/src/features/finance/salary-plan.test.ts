import { describe, expect, it } from 'vitest'

import type { Goal } from '@/features/goals/goals-store'

import type { Recurring } from './recurring-store'
import { salaryPlan } from './salary-plan'

const rec = (p: Partial<Recurring>): Recurring => ({
  id: Math.random().toString(36), description: 'x', amountCents: 100, type: 'expense', category: 'Moradia', methodId: null, day: 5,
  startsOn: '2026-01-01', endsOn: null, generatedThrough: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z', ...p,
})

describe('plano do salário', () => {
  const recurring = [
    rec({ type: 'income', amountCents: 500000, day: 5, description: 'Salário' }),
    rec({ amountCents: 150000, day: 10, description: 'Aluguel' }),
    rec({ amountCents: 5000, day: 2, description: 'Streaming' }),
  ]
  const goal = { id: 'g1', name: 'Viagem', kind: 'financial', targetCents: 300000, targetOn: '2027-03-10', completedAt: null, archivedAt: null } as unknown as Goal

  it('sem entrada fixa, não aparece', () => {
    expect(salaryPlan({ recurring: [rec({})], goals: [], contributions: [], tasks: [] }, '2026-12-10')).toBeNull()
  })

  it('divide em contas fixas, metas e livre', () => {
    const p = salaryPlan({ recurring, goals: [goal], contributions: [], tasks: [] }, '2026-12-06')!
    expect(p.landed).toBe(true)
    expect(p.bills).toEqual({ cents: 155000, count: 2, paidCents: 5000 })
    // 3 meses até o prazo: R$ 1.000 por mês
    expect(p.goals.cents).toBe(100000)
    expect(p.freeCents).toBe(500000 - 155000 - 100000)
  })

  it('antes do dia do salário ainda não caiu', () => {
    expect(salaryPlan({ recurring, goals: [], contributions: [], tasks: [] }, '2026-12-03')!.landed).toBe(false)
  })
})
