import { beforeEach, describe, expect, it } from 'vitest'

import { balanceCents, balanceTrendPct, monthlyExpenses, monthPeriod, spendingByCategory } from './selectors'
import { transactionsStore, TX_STORAGE_KEY, type Transaction } from './transactions-store'

const tx = (p: Partial<Transaction> & Pick<Transaction, 'amountCents' | 'type'>): Transaction => ({
  id: Math.random().toString(36),
  description: 'x',
  category: 'Outros',
  occurredAt: '2026-12-02T12:00:00.000Z',
  createdAt: '2026-12-02T12:00:00.000Z',
  ...p,
})

describe('transactionsStore', () => {
  beforeEach(() => {
    localStorage.clear()
    transactionsStore.reset()
  })
  it('salva no aparelho com id próprio e remove', () => {
    const t = transactionsStore.add({ description: 'Mc Donalds', amountCents: 8000, type: 'expense', category: 'Alimentação' })
    expect(t.id).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(TX_STORAGE_KEY)!)).toHaveLength(1)
    transactionsStore.remove(t.id)
    expect(transactionsStore.list()).toHaveLength(0)
  })
  it('recusa valores não inteiros e ignora dados corrompidos', () => {
    expect(() => transactionsStore.add({ description: 'a', amountCents: 10.5, type: 'expense', category: 'Outros' })).toThrow()
    localStorage.setItem(TX_STORAGE_KEY, JSON.stringify([{ id: 1 }, 'x']))
    transactionsStore.reset()
    expect(transactionsStore.list()).toEqual([])
  })
})

describe('seletores', () => {
  const ref = new Date(2026, 11, 15)
  const data = [
    tx({ amountCents: 300000, type: 'income', category: 'Salário', occurredAt: new Date(2026, 10, 5).toISOString() }),
    tx({ amountCents: 8000, type: 'expense', category: 'Alimentação', occurredAt: new Date(2026, 11, 3).toISOString() }),
    tx({ amountCents: 2000, type: 'expense', category: 'Transporte', occurredAt: new Date(2026, 11, 4).toISOString() }),
    tx({ amountCents: 1, type: 'expense', category: 'Lazer', occurredAt: new Date(2026, 11, 4).toISOString() }),
  ]
  it('saldo em centavos inteiros', () => {
    expect(balanceCents(data)).toBe(300000 - 8000 - 2000 - 1)
  })
  it('gastos por categoria com percentuais inteiros somando 100', () => {
    const r = spendingByCategory(data, monthPeriod(ref))
    expect(r.totalCents).toBe(10001)
    expect(r.rows.map((x) => x.category)).toEqual(['Alimentação', 'Transporte', 'Lazer'])
    expect(r.rows.reduce((s, x) => s + x.pct, 0)).toBe(100)
  })
  it('gastos dos últimos meses e variação do saldo', () => {
    expect(monthlyExpenses(data, ref, 3)).toEqual([0, 0, 10001])
    expect(balanceTrendPct(data, ref)).toBe(-3)
    expect(balanceTrendPct([], ref)).toBeNull()
  })
})
