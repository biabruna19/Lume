import { beforeEach, describe, expect, it } from 'vitest'

import type { Recurring } from '@/features/finance/recurring-store'
import { nextPayday, salaryPlan } from '@/features/finance/salary-plan'

import { groupShopping, paydayTotal, planFor, shoppingStore, shoppingText, type ShoppingItem } from './shopping-store'

const item = (p: Partial<ShoppingItem>): ShoppingItem => ({
  id: Math.random().toString(36), title: 'Arroz', category: 'Mercado', priceCents: null, plan: 'none', plannedOn: null, boughtAt: null,
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', ...p,
})
const salary = { id: 's', description: 'Salário', amountCents: 500000, type: 'income', category: 'Salário', methodId: null, day: 5, startsOn: '2026-01-01', endsOn: null, generatedThrough: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' } as Recurring

describe('lista de compras', () => {
  beforeEach(() => {
    localStorage.clear()
    shoppingStore.reset()
  })

  it('planeja hoje, daqui 2 dias, quando receber e sem data', () => {
    expect(planFor('today', '2026-12-10')).toEqual({ plan: 'date', plannedOn: '2026-12-10' })
    expect(planFor('in2', '2026-12-30')).toEqual({ plan: 'date', plannedOn: '2027-01-01' })
    expect(planFor('payday', '2026-12-10')).toEqual({ plan: 'payday', plannedOn: null })
    expect(planFor('none', '2026-12-10')).toEqual({ plan: 'none', plannedOn: null })
  })

  it('agrupa por quando comprar, com atrasados em Hoje e sem os comprados', () => {
    const list = [
      item({ title: 'Sem dia' }),
      item({ title: 'Atrasado', plan: 'date', plannedOn: '2026-12-08', priceCents: 1000 }),
      item({ title: 'Hoje', plan: 'date', plannedOn: '2026-12-10', priceCents: 500 }),
      item({ title: 'Amanhã', plan: 'date', plannedOn: '2026-12-11' }),
      item({ title: 'Depois', plan: 'date', plannedOn: '2026-12-12' }),
      item({ title: 'Tênis', plan: 'payday', priceCents: 30000 }),
      item({ title: 'Já comprei', plan: 'date', plannedOn: '2026-12-10', boughtAt: '2026-12-10T10:00:00Z' }),
    ]
    const groups = groupShopping(list, '2026-12-10', '2027-01-05')
    expect(groups.map((g) => g.title)).toEqual(['Hoje', 'Amanhã', '12/12', 'Quando eu receber · 05/01', 'Sem data'])
    expect(groups[0].items.map((i) => i.title)).toEqual(['Atrasado', 'Hoje'])
    expect(groups[0].totalCents).toBe(1500)
    expect(paydayTotal(list)).toBe(30000)
    expect(shoppingText(groups)).toContain('Tênis')
  })

  it('marca e desmarca, e limpa os comprados', () => {
    const a = shoppingStore.add({ title: 'Leite', category: 'Mercado', priceCents: 600, ...planFor('today', '2026-12-10') })
    shoppingStore.add({ title: 'Pão', category: 'Mercado', priceCents: null, ...planFor('none', '2026-12-10') })
    shoppingStore.toggle(a.id)
    expect(shoppingStore.get(a.id)?.boughtAt).toBeTruthy()
    shoppingStore.toggle(a.id)
    expect(shoppingStore.get(a.id)?.boughtAt).toBeNull()
    shoppingStore.toggle(a.id)
    shoppingStore.clearBought()
    expect(shoppingStore.list().map((i) => i.title)).toEqual(['Pão'])
  })

  it('o próximo salário e as compras entram no plano do salário', () => {
    expect(nextPayday([salary], '2026-12-03')).toBe('2026-12-05')
    expect(nextPayday([salary], '2026-12-10')).toBe('2027-01-05')
    expect(nextPayday([], '2026-12-10')).toBeNull()
    const p = salaryPlan({ recurring: [salary], goals: [], contributions: [], tasks: [], shoppingCents: 30000 }, '2026-12-06')!
    expect(p.shoppingCents).toBe(30000)
    expect(p.freeCents).toBe(500000 - 30000)
  })
})
