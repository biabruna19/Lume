import { beforeEach, describe, expect, it } from 'vitest'

import { fromCloudBudget, fromCloudRecurring, toCloudBudget, toCloudRecurring } from '@/features/sync/plans-sync'

import { budgetsByCategory, budgetStatus, budgetsStore, spentByCategory } from './plans-store'
import { dueDate, dueMonths, occurrenceId, recurringStore, type Recurring } from './recurring-store'
import { transactionsStore } from './transactions-store'

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 10)

beforeEach(() => {
  localStorage.clear()
  budgetsStore.reset()
  recurringStore.reset()
  transactionsStore.reset()
})

const base: Recurring = {
  id: 'r1', description: 'Aluguel', amountCents: 150000, type: 'expense', category: 'Moradia', methodId: null, day: 5,
  startsOn: '2026-10-01', endsOn: null, generatedThrough: null, createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z',
}

describe('orçamento por categoria', () => {
  it('situação: até 80% ok, depois perto, acima estourou', () => {
    expect(budgetStatus(79_99, 100_00)).toBe('ok')
    expect(budgetStatus(80_00, 100_00)).toBe('near')
    expect(budgetStatus(100_00, 100_00)).toBe('near')
    expect(budgetStatus(100_01, 100_00)).toBe('over')
  })

  it('um limite por categoria; definir de novo troca o valor', () => {
    budgetsStore.set('Lazer', 30000)
    budgetsStore.set('Lazer', 45000)
    expect(budgetsStore.list()).toHaveLength(1)
    expect(budgetsStore.list()[0].limitCents).toBe(45000)
    expect(() => budgetsStore.set('Lazer', 10.5)).toThrow()
    budgetsStore.removeCategory('Lazer')
    expect(budgetsStore.list()).toHaveLength(0)
  })

  it('dois aparelhos com o mesmo limite: vale o mais recente', () => {
    const a = { id: 'a', category: 'Lazer', limitCents: 100, createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z' }
    const b = { ...a, id: 'b', limitCents: 200, updatedAt: '2026-12-02T00:00:00Z' }
    expect(budgetsByCategory([b, a]).get('Lazer')?.limitCents).toBe(200)
  })

  it('soma só despesas do mês', () => {
    transactionsStore.add({ description: 'Cinema', amountCents: 4000, type: 'expense', category: 'Lazer', occurredAt: at(2026, 12, 3).toISOString() })
    transactionsStore.add({ description: 'Show', amountCents: 9000, type: 'expense', category: 'Lazer', occurredAt: at(2026, 11, 30).toISOString() })
    transactionsStore.add({ description: 'Venda', amountCents: 9000, type: 'income', category: 'Receitas', occurredAt: at(2026, 12, 3).toISOString() })
    const spent = spentByCategory(transactionsStore.list(), '2026-12')
    expect(spent.get('Lazer')).toBe(4000)
    expect(spent.has('Receitas')).toBe(false)
  })
})

describe('contas fixas', () => {
  it('dia 31 cai no último dia de meses curtos', () => {
    expect(dueDate('2027-02', 31)).toBe('2027-02-28')
    expect(dueDate('2028-02', 30)).toBe('2028-02-29')
    expect(dueDate('2026-12', 5)).toBe('2026-12-05')
  })

  it('meses a criar: só os que já venceram, a partir do início', () => {
    expect(dueMonths(base, at(2026, 12, 4))).toEqual(['2026-10', '2026-11'])
    expect(dueMonths(base, at(2026, 12, 5))).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(dueMonths({ ...base, generatedThrough: '2026-11' }, at(2026, 12, 4))).toEqual([])
    expect(dueMonths({ ...base, startsOn: '2026-10-10' }, at(2026, 12, 6))).toEqual(['2026-11', '2026-12'])
    expect(dueMonths({ ...base, endsOn: '2026-11-01' }, at(2026, 12, 6))).toEqual(['2026-10'])
  })

  it('id do lançamento é um UUID e é o mesmo em qualquer aparelho', () => {
    const id = occurrenceId('r1', '2026-12')
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(occurrenceId('r1', '2026-12')).toBe(id)
    expect(occurrenceId('r1', '2027-01')).not.toBe(id)
    expect(occurrenceId('r2', '2026-12')).not.toBe(id)
  })

  it('cria o lançamento do mês uma vez só; apagado à mão não volta', () => {
    const now = at(2026, 12, 10)
    const r = recurringStore.add({ description: 'Streaming', amountCents: 3990, type: 'expense', category: 'Assinaturas', day: 8, startsOn: '2026-12-01' }, now)
    const txs = transactionsStore.list()
    expect(txs).toHaveLength(1)
    expect(txs[0]).toMatchObject({ id: occurrenceId(r.id, '2026-12'), amountCents: 3990, category: 'Assinaturas' })
    expect(txs[0].occurredAt.slice(0, 10)).toBe(new Date(2026, 11, 8, 12).toISOString().slice(0, 10))
    expect(recurringStore.get(r.id)?.generatedThrough).toBe('2026-12')
    expect(recurringStore.generate(now)).toHaveLength(0)
    transactionsStore.remove(txs[0].id)
    expect(recurringStore.generate(at(2026, 12, 20))).toHaveLength(0)
    expect(recurringStore.generate(at(2027, 1, 8))).toHaveLength(1)
  })

  it('encerrar para os próximos meses', () => {
    const r = recurringStore.add({ description: 'Academia', amountCents: 9900, type: 'expense', category: 'Saúde', day: 1, startsOn: '2026-12-01' }, at(2026, 12, 2))
    recurringStore.stop(r.id, at(2026, 12, 15))
    expect(recurringStore.generate(at(2027, 2, 2))).toHaveLength(0)
  })

  it('não aceita valor quebrado nem dia inválido', () => {
    expect(() => recurringStore.add({ description: 'x', amountCents: 1.5, type: 'expense', category: 'Outros', day: 1 })).toThrow()
    expect(() => recurringStore.add({ description: 'x', amountCents: 100, type: 'expense', category: 'Outros', day: 32 })).toThrow()
    expect(() => recurringStore.add({ description: '  ', amountCents: 100, type: 'expense', category: 'Outros', day: 3 })).toThrow()
  })

  it('ida e volta com o banco', () => {
    expect(fromCloudRecurring(toCloudRecurring(base))).toEqual(base)
    const b = { id: 'b', category: 'Lazer', limitCents: 100, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' }
    expect(fromCloudBudget(toCloudBudget(b))).toEqual(b)
  })
})
