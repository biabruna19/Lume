import { describe, expect, it } from 'vitest'

import { parseEntry } from './parse-entry'
import { balanceCents } from './selectors'
import type { Transaction } from './transactions-store'

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(), description: 'x', amountCents: 1000, type: 'expense', category: 'Outros',
  occurredAt: '2026-01-10T12:00:00Z', createdAt: '2026-01-10T12:00:00Z', ...p,
})

describe('lugar e item', () => {
  it.each([
    ['blusa na Renner 80', 'Blusa', 'Renner'],
    ['Renner - blusa 80', 'Blusa', 'Renner'],
    ['Mercado, arroz 30 no crédito', 'Arroz', 'Mercado'],
    ['Shopee fone 45', 'Fone', 'Shopee'],
    ['Uber - 32,50', 'Uber', undefined],
  ])('%s', (text, description, place) => {
    const e = parseEntry(text)!
    expect([e.description, e.place]).toEqual([description, place])
  })
})

describe('crédito só sai do saldo quando pago', () => {
  const cards = new Set(['c'])
  const until = new Date('2026-02-01')
  it('compra no crédito não desconta; pagamento desconta', () => {
    const buy = tx({ methodId: 'c' })
    expect(balanceCents([buy], until, 5000, cards)).toBe(5000)
    expect(balanceCents([buy, tx({ type: 'payment', toMethodId: 'c' })], until, 5000, cards)).toBe(4000)
  })
})
