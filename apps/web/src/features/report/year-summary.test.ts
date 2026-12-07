import { describe, expect, it } from 'vitest'

import type { Transaction } from '@/features/finance/transactions-store'

import { buildYearSummary, yearsWithData } from './year-summary'

let n = 0
const tx = (type: Transaction['type'], cents: number, date: string, category = 'Outros'): Transaction => ({
  id: `t${n++}`, description: 'x', amountCents: cents, type, category, occurredAt: new Date(`${date}T12:00:00`).toISOString(), createdAt: '2026-01-01T00:00:00Z',
})

describe('painel anual', () => {
  const txs = [
    tx('income', 500000, '2026-01-05', 'Salário'),
    tx('expense', 120000, '2026-01-10', 'Moradia'),
    tx('expense', 30000, '2026-03-02', 'Lazer'),
    tx('expense', 20000, '2026-03-20', 'Lazer'),
    tx('transfer', 99999, '2026-03-21', 'Transferência'),
    tx('expense', 7000, '2025-12-31', 'Lazer'),
  ]

  it('soma entradas e saídas por mês, sem transferências e só do ano', () => {
    const s = buildYearSummary(txs, 2026, new Date(2026, 3, 15))
    expect(s.months[0]).toMatchObject({ month: '2026-01', incomeCents: 500000, expenseCents: 120000 })
    expect(s.months[2].expenseCents).toBe(50000)
    expect(s.expenseCents).toBe(170000)
    expect(s.resultCents).toBe(330000)
    expect(s.savedPct).toBe(66)
    expect(s.avgExpenseCents).toBe(42500) // 4 meses começados
    expect(s.categories.map((c) => c.label)).toEqual(['Moradia', 'Lazer'])
    expect(s.topMonth?.month).toBe('2026-01')
  })

  it('ano sem entradas e anos disponíveis', () => {
    const s = buildYearSummary(txs, 2025, new Date(2026, 3, 15))
    expect(s.savedPct).toBeNull()
    expect(s.avgExpenseCents).toBe(Math.round(7000 / 12))
    expect(yearsWithData(txs, new Date(2026, 3, 15))).toEqual([2026, 2025])
  })
})
