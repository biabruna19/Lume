import { beforeEach, describe, expect, it } from 'vitest'

import { accountsStore, type CreditCard } from './accounts-store'
import { accountBalanceCents, cardSummary, statementFor } from './card-cycle'
import { parseMoneyInput } from './money-input'
import { parseEntry, type MethodRef } from './parse-entry'
import { balanceCents, openingTotalCents } from './selectors'
import { transactionsStore } from './transactions-store'

const card = (p: Partial<CreditCard> = {}): CreditCard => ({
  kind: 'card', id: 'c1', name: 'Roxinho', limitCents: 500000, closingDay: 3, dueDay: 10, payAccountId: null, createdAt: '', ...p,
})

describe('ciclo da fatura', () => {
  it('compra antes do fechamento entra na fatura do mês; no dia do fechamento ou depois, na seguinte', () => {
    expect(statementFor(card(), '2026-12-02')).toEqual({ key: '2026-12', closesOn: '2026-12-03', dueOn: '2026-12-10' })
    expect(statementFor(card(), '2026-12-03')).toEqual({ key: '2027-01', closesOn: '2027-01-03', dueOn: '2027-01-10' })
  })
  it('vencimento antes do fechamento cai no mês seguinte', () => {
    expect(statementFor(card({ closingDay: 25, dueDay: 5 }), '2026-12-10')).toEqual({ key: '2026-12', closesOn: '2026-12-25', dueOn: '2027-01-05' })
  })
  it('dia 31 em mês curto vira o último dia', () => {
    expect(statementFor(card({ closingDay: 31, dueDay: 8 }), '2027-02-10')).toEqual({ key: '2027-02', closesOn: '2027-02-28', dueOn: '2027-03-08' })
    expect(statementFor(card({ closingDay: 30, dueDay: 31 }), '2027-02-28')).toEqual({ key: '2027-03', closesOn: '2027-03-30', dueOn: '2027-03-31' })
  })
})

describe('contas e cartões', () => {
  beforeEach(() => {
    localStorage.clear()
    transactionsStore.reset()
    accountsStore.reset()
  })

  it('fatura atual, parcelas futuras e limite disponível', () => {
    const c = accountsStore.addCard({ name: 'Roxinho', limitCents: 500000, closingDay: 3, dueDay: 10, payAccountId: null })
    const now = new Date(2026, 11, 5, 10) // fatura aberta fecha em 03/01
    transactionsStore.addEntry({ ...parseEntry('Notebook 3x de 200 reais', { today: now })!, methodId: c.id }, now)
    transactionsStore.addEntry({ ...parseEntry('Mercado 100 dia 2', { today: now })!, methodId: c.id }, now) // fatura de dezembro (fechada, vence 10/12)
    transactionsStore.addEntry({ ...parseEntry('Mercado 50 dia 1', { today: now })!, methodId: c.id }, now)
    transactionsStore.add({ description: 'Em outra conta', amountCents: 999, type: 'expense', category: 'Outros' })
    const s = cardSummary(c, transactionsStore.list(), now)
    expect(s.current).toMatchObject({ closesOn: '2027-01-03', dueOn: '2027-01-10', totalCents: 20000 })
    expect(s.closedUnpaidCents).toBe(15000)
    expect(s.futureCents).toBe(40000)
    expect(s.availableCents).toBe(500000 - 75000)
    // depois do vencimento, sem pagamento registrado, a fatura fica vencida e continua ocupando o limite
    expect(cardSummary(c, transactionsStore.list(), new Date(2026, 11, 11))).toMatchObject({ closedUnpaidCents: 15000, overdueCents: 15000 })
  })

  it('saldo da conta = saldo inicial + entradas − saídas dela', () => {
    const bank = accountsStore.addAccount({ name: 'Banco', accountKind: 'checking', openingBalanceCents: 100000 })
    transactionsStore.addEntry({ ...parseEntry('Recebi 1800 salário')!, methodId: bank.id })
    transactionsStore.addEntry({ ...parseEntry('Aluguel 1.200')!, methodId: bank.id })
    transactionsStore.addEntry(parseEntry('Café 8')!)
    expect(accountBalanceCents(bank, transactionsStore.list())).toBe(100000 + 180000 - 120000)
    expect(balanceCents(transactionsStore.list(), undefined, openingTotalCents(accountsStore.list()))).toBe(100000 + 180000 - 120000 - 800)
  })

  it('excluir conta: cartões pagos por ela e lançamentos ficam sem vínculo', () => {
    const bank = accountsStore.addAccount({ name: 'Banco', accountKind: 'checking', openingBalanceCents: 0 })
    const c = accountsStore.addCard({ name: 'Roxinho', limitCents: null, closingDay: 3, dueDay: 10, payAccountId: bank.id })
    accountsStore.setLastUsed(bank.id)
    accountsStore.remove(bank.id)
    expect(accountsStore.get(c.id)).toMatchObject({ payAccountId: null })
    expect(accountsStore.lastUsed()).toBeUndefined()
  })

  it('recusa dados inválidos', () => {
    expect(() => accountsStore.addCard({ name: 'x', limitCents: null, closingDay: 32, dueDay: 10, payAccountId: null })).toThrow()
    expect(() => accountsStore.addAccount({ name: ' ', accountKind: 'cash', openingBalanceCents: 0 })).toThrow()
    expect(() => accountsStore.addAccount({ name: 'x', accountKind: 'cash', openingBalanceCents: 1.5 })).toThrow()
  })
})

describe('forma de pagamento no lançamento rápido', () => {
  const methods: MethodRef[] = [
    { id: 'nu', name: 'Nubank', kind: 'card' },
    { id: 'inter', name: 'Inter', kind: 'card' },
    { id: 'itau', name: 'Itaú', kind: 'account', accountKind: 'checking' },
    { id: 'din', name: 'Dinheiro', kind: 'account', accountKind: 'cash' },
  ]
  const p = (t: string, lastMethodId?: string) => parseEntry(t, { methods, lastMethodId })!

  it('pelo nome cadastrado (sem acento, em qualquer lugar)', () => {
    expect(p('Uber 32,50 no nubank')).toMatchObject({ description: 'Uber', amountCents: 3250, methodId: 'nu' })
    expect(p('Mercado 120 pelo itau')).toMatchObject({ description: 'Mercado', methodId: 'itau' })
    expect(p('Internet 99,90 no Inter')).toMatchObject({ description: 'Internet', category: 'Contas', methodId: 'inter' })
  })
  it('por palavras: crédito, débito, pix, dinheiro', () => {
    expect(p('Uber 32,50 no crédito')).toMatchObject({ description: 'Uber', methodId: 'nu' })
    expect(p('Uber 32,50 no crédito', 'inter').methodId).toBe('inter') // vários cartões: o último usado
    expect(p('Farmácia 45 no débito')).toMatchObject({ description: 'Farmácia', methodId: 'itau' })
    expect(p('Feira 30 em dinheiro')).toMatchObject({ description: 'Feira', methodId: 'din' })
    expect(p('Padaria 12 no pix').methodId).toBe('itau')
  })
  it('sem cadastro: entende o texto e só não liga a nada', () => {
    expect(parseEntry('Uber 32,50 no crédito')).toMatchObject({ description: 'Uber', amountCents: 3250 })
    expect(parseEntry('Uber 32,50 no crédito')?.methodId).toBeUndefined()
  })
  it('combina com parcelas e datas', () => {
    expect(p('Geladeira 3000 em 10x no Nubank ontem', undefined)).toMatchObject({ description: 'Geladeira', methodId: 'nu', amountCents: 300000 })
  })
})

describe('campo de valor', () => {
  it('aceita negativo só quando pedido', () => {
    expect(parseMoneyInput('1.500,00')).toBe(150000)
    expect(parseMoneyInput('R$ 23,5')).toBe(2350)
    expect(parseMoneyInput('-200', { allowNegative: true })).toBe(-20000)
    expect(parseMoneyInput('-200')).toBeNull()
    expect(parseMoneyInput('0', { allowNegative: true })).toBe(0)
    expect(parseMoneyInput('abc')).toBeNull()
  })
})
