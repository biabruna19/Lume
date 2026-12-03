import { beforeEach, describe, expect, it } from 'vitest'

import { accountsStore } from '@/features/finance/accounts-store'
import { accountBalanceCents, cardStatements, cardSummary } from '@/features/finance/card-cycle'
import { balanceCents } from '@/features/finance/selectors'
import { parseEntry } from '@/features/finance/parse-entry'
import { transactionsStore } from '@/features/finance/transactions-store'

import { statementCsv } from './export-csv'
import { buildMonthlyReport, monthName, shiftMonth } from './monthly-report'

const add = (text: string, day: Date, methodId?: string) =>
  transactionsStore.addEntry({ ...parseEntry(text, { today: day })!, ...(methodId ? { methodId } : {}) }, day)

describe('fechamento mensal', () => {
  beforeEach(() => {
    localStorage.clear()
    transactionsStore.reset()
    accountsStore.reset()
  })

  it('totais, comparativo, categorias, estabelecimentos, meios, recorrentes e parcelas', () => {
    const card = accountsStore.addCard({ name: 'Roxinho', limitCents: null, closingDay: 3, dueDay: 10, payAccountId: null })
    for (const m of [8, 9, 10]) add('Academia 100', new Date(2026, m, 5)) // set, out, nov
    add('Mercado 200', new Date(2026, 10, 10))
    add('Recebi 3000 salário', new Date(2026, 11, 1))
    add('Academia 100', new Date(2026, 11, 5))
    add('Netflix 39,90', new Date(2026, 11, 6), card.id)
    add('iFood 50', new Date(2026, 11, 7), card.id)
    add('Ifood 30', new Date(2026, 11, 8))
    add('Notebook 3x de 200 reais', new Date(2026, 11, 9), card.id)

    const r = buildMonthlyReport(transactionsStore.list(), accountsStore.list(), '2026-12', new Date(2026, 11, 20))
    expect(r.partial).toBe(true)
    expect(r.incomeCents).toBe(300000)
    expect(r.expenseCents).toBe(10000 + 3990 + 5000 + 3000 + 20000)
    expect(r.netCents).toBe(300000 - 41990)
    expect(r.savingsPct).toBe(86)
    expect(r.previous).toMatchObject({ expenseCents: 30000, incomeCents: 0, expenseChangePct: 40, incomeChangePct: null })
    expect(r.byMerchant[0]).toMatchObject({ label: 'Notebook', cents: 20000 })
    expect(r.byMerchant.find((m) => m.key === 'ifood')).toMatchObject({ cents: 8000, count: 2 })
    expect(r.byMethod).toEqual([
      expect.objectContaining({ label: 'Cartão Roxinho', cents: 28990 }),
      expect.objectContaining({ label: 'Não informado', cents: 13000 }),
    ])
    expect(r.subscriptions.map((t) => t.description)).toEqual(['Netflix'])
    expect(r.recurring).toEqual([{ label: 'Academia', cents: 10000, months: 4 }])
    expect(r.installments).toEqual([expect.objectContaining({ remainingCents: 40000 })])
    expect(r.biggest[0].description).toBe('Notebook')
    expect(r.byCategory.find((c) => c.category === 'Saúde')).toMatchObject({ cents: 10000, previousCents: 10000 })
    expect(r.evolution.map((e) => e.cents)).toEqual([0, 0, 10000, 10000, 30000, 41990])
    expect(r.statement).toHaveLength(6)
    // mês passado já fechado
    expect(buildMonthlyReport(transactionsStore.list(), [], '2026-11', new Date(2026, 11, 20)).partial).toBe(false)
  })

  it('nomes e navegação de meses', () => {
    expect(monthName('2026-12')).toBe('dezembro de 2026')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
  })

  it('CSV em português, sem float e protegido contra fórmulas', () => {
    const [t] = add('=HYPERLINK("x") 1.234,56', new Date(2026, 11, 3))
    add('Recebi 10 reembolso; café', new Date(2026, 11, 2))
    const csv = statementCsv(transactionsStore.list(), [])
    const lines = csv.replace('﻿', '').trim().split('\r\n')
    expect(lines[0]).toBe('Data;Descrição;Categoria;Tipo;Valor (R$);Conta/cartão;Parcela')
    expect(lines).toContain(`03/12/2026;"'${t.description.replace(/"/g, '""')}";Outros;Despesa;-1234,56;;`)
    expect(lines.find((l) => l.startsWith('02/12'))).toMatch(/^02\/12\/2026;"Reembolso; café";Receitas;Entrada;10,00;;$/)
  })

  it('faturas pelo ciclo do cartão', () => {
    const card = accountsStore.addCard({ name: 'Roxinho', limitCents: null, closingDay: 3, dueDay: 10, payAccountId: null })
    add('Mercado 100', new Date(2026, 10, 20), card.id) // fatura que fecha 03/12
    add('Uber 20', new Date(2026, 11, 3), card.id) // no fechamento: vai para 03/01
    const today = new Date(2026, 11, 5)
    const list = cardStatements(card, transactionsStore.list(), today)
    expect(list.map((s: { key: string; status: string; totalCents: number }) => [s.key, s.status, s.totalCents])).toEqual([
      ['2026-12', 'fechada', 10000],
      ['2027-01', 'aberta', 2000],
    ])
    expect(cardStatements(card, [], today)).toEqual([expect.objectContaining({ key: '2027-01', status: 'aberta', totalCents: 0 })])
  })
})

describe('pagamento de fatura e transferências', () => {
  beforeEach(() => {
    localStorage.clear()
    transactionsStore.reset()
    accountsStore.reset()
  })

  it('pagar a fatura libera o limite, tira da conta e não vira despesa', () => {
    const bank = accountsStore.addAccount({ name: 'Banco', accountKind: 'checking', openingBalanceCents: 100000 })
    const card = accountsStore.addCard({ name: 'Roxinho', limitCents: 50000, closingDay: 3, dueDay: 10, payAccountId: bank.id })
    add('Mercado 100', new Date(2026, 10, 20), card.id) // fatura que fecha 03/12, vence 10/12
    add('Uber 20', new Date(2026, 11, 4), card.id) // fatura aberta
    const day = new Date(2026, 11, 12) // depois do vencimento
    let s = cardSummary(card, transactionsStore.list(), day)
    expect(s).toMatchObject({ overdueCents: 10000, closedUnpaidCents: 10000, availableCents: 50000 - 12000 })
    expect(cardStatements(card, transactionsStore.list(), day)[0].status).toBe('vencida')

    transactionsStore.addCardPayment({ cardId: card.id, statement: '2026-12', fromId: bank.id, amountCents: 6000, date: '2026-12-11', description: 'Fatura' }, day)
    expect(cardStatements(card, transactionsStore.list(), day)[0]).toMatchObject({ paidCents: 6000, remainingCents: 4000, status: 'vencida' })
    transactionsStore.addCardPayment({ cardId: card.id, statement: '2026-12', fromId: bank.id, amountCents: 4000, date: '2026-12-12', description: 'Fatura' }, day)
    s = cardSummary(card, transactionsStore.list(), day)
    expect(cardStatements(card, transactionsStore.list(), day)[0].status).toBe('paga')
    expect(s).toMatchObject({ overdueCents: 0, availableCents: 50000 - 2000 })
    // a conta pagou 100; o total geral não muda com o pagamento (as compras já contaram)
    expect(accountBalanceCents(bank, transactionsStore.list(), day)).toBe(100000 - 10000)
    expect(balanceCents(transactionsStore.list(), day, 100000)).toBe(100000 - 12000)

    const r = buildMonthlyReport(transactionsStore.list(), accountsStore.list(), '2026-12', day)
    expect(r).toMatchObject({ expenseCents: 2000, cardPaymentsCents: 10000, transfersCents: 0 })
  })

  it('transferência entre contas: muda os saldos das contas, não o total', () => {
    const a = accountsStore.addAccount({ name: 'Banco', accountKind: 'checking', openingBalanceCents: 100000 })
    const b = accountsStore.addAccount({ name: 'Poupança', accountKind: 'savings', openingBalanceCents: 0 })
    const now = new Date(2026, 11, 5)
    transactionsStore.addTransfer({ fromId: a.id, toId: b.id, amountCents: 30000, date: '2026-12-05', description: 'Transferência' }, now)
    const txs = transactionsStore.list()
    expect(accountBalanceCents(a, txs, now)).toBe(70000)
    expect(accountBalanceCents(b, txs, now)).toBe(30000)
    expect(balanceCents(txs, now, 100000)).toBe(100000)
    expect(buildMonthlyReport(txs, accountsStore.list(), '2026-12', now)).toMatchObject({ incomeCents: 0, expenseCents: 0, transfersCents: 30000 })
    expect(() => transactionsStore.addTransfer({ fromId: a.id, toId: a.id, amountCents: 1, date: '2026-12-05', description: 'x' })).toThrow()
    expect(statementCsv(txs, accountsStore.list())).toContain('Transferência;300,00;Banco → Poupança;')
  })
})
