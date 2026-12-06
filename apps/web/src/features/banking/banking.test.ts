import { beforeEach, describe, expect, it } from 'vitest'

import { transactionsStore } from '@/features/finance/transactions-store'

import { accountRow, connectionStatus, nextCursor, reaisToCents, transactionRow } from '../../../../../supabase/functions/_shared/pluggy-map'
import { fromSnapshot, ignoredImports } from './import-store'
import { describeImported } from './describe'
import { decodeOfx, OfxError, ofxAmountToCents, ofxDate, parseOfx } from './ofx'
import { applyDecisions, review, suggested, type ImportedTx, type ReviewItem } from './reconcile'

// Arquivo de teste no formato OFX 1.x (SGML), como os bancos exportam. Dados inventados para o teste.
const OFX_CONTA = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
CHARSET:1252

<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<CURDEF>BRL
<BANKACCTFROM><BANKID>0260<ACCTID>12345-6<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>20261101<DTEND>20261205
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261202120000[-3:BRT]<TRNAMT>-80.00<FITID>A1<MEMO>PAG*IFOOD SAO PAULO</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261203<TRNAMT>-1234,56<FITID>A2<MEMO>ALUGUEL DEZEMBRO</STMTTRN>
<STMTTRN><TRNTYPE>CREDIT<DTPOSTED>20261205<TRNAMT>3500.00<FITID>A3<MEMO>SALARIO EMPRESA X</STMTTRN>
<STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20261204<TRNAMT>-450.00<FITID>A4<MEMO>PAGAMENTO FATURA CARTAO</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>2185.44<DTASOF>20261205</LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`

const OFX_CARTAO = `<?xml version="1.0" encoding="UTF-8"?>
<?OFX OFXHEADER="200" VERSION="211"?>
<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS>
<CCACCTFROM><ACCTID>5555444433332222</ACCTID></CCACCTFROM>
<BANKTRANLIST>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261201</DTPOSTED><TRNAMT>-59.90</TRNAMT><FITID>C1</FITID><NAME>Netflix.com</NAME></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261201</DTPOSTED><TRNAMT>-59.90</TRNAMT><NAME>Padaria &amp; Cia</NAME></STMTTRN>
<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261201</DTPOSTED><TRNAMT>-59.90</TRNAMT><NAME>Padaria &amp; Cia</NAME></STMTTRN>
</BANKTRANLIST>
</CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`

const now = new Date(2026, 11, 6, 10)

beforeEach(() => {
  localStorage.clear()
  transactionsStore.reset()
  ignoredImports.reset()
})

describe('OFX', () => {
  it('lê conta corrente (SGML) com datas, valores e saldo', () => {
    const [acc] = parseOfx(OFX_CONTA)
    expect(acc.kind).toBe('checking')
    expect(acc.numberHint).toBe('3456')
    expect(acc.balanceCents).toBe(218544)
    expect(acc.balanceOn).toBe('2026-12-05')
    expect(acc.transactions.map((t) => [t.key, t.direction, t.amountCents, t.postedOn])).toEqual([
      ['ofx:0260:12345-6:A1', 'debit', 8000, '2026-12-02'],
      ['ofx:0260:12345-6:A2', 'debit', 123456, '2026-12-03'],
      ['ofx:0260:12345-6:A3', 'credit', 350000, '2026-12-05'],
      ['ofx:0260:12345-6:A4', 'debit', 45000, '2026-12-04'],
    ])
  })

  it('lê cartão (XML), decodifica &amp; e diferencia iguais sem FITID', () => {
    const [acc] = parseOfx(OFX_CARTAO)
    expect(acc.kind).toBe('credit_card')
    expect(acc.transactions[1].description).toBe('Padaria & Cia')
    const keys = acc.transactions.map((t) => t.key)
    expect(new Set(keys).size).toBe(3)
    // ler o mesmo arquivo de novo dá as mesmas chaves (reimportar não duplica)
    expect(parseOfx(OFX_CARTAO)[0].transactions.map((t) => t.key)).toEqual(keys)
  })

  it('valores e datas sem ponto flutuante; arquivo inválido explica o erro', () => {
    expect(ofxAmountToCents('-80.00')).toBe(-8000)
    expect(ofxAmountToCents('1.234,56')).toBe(123456)
    expect(ofxAmountToCents('+0.1')).toBe(10)
    expect(ofxAmountToCents('19.999')).toBe(2000)
    expect(ofxAmountToCents('abc')).toBeNull()
    expect(ofxDate('20260230')).toBeNull()
    expect(() => parseOfx('nome;valor\nx;1')).toThrow(OfxError)
  })

  it('lê arquivo em Windows-1252 (acentos)', () => {
    const bytes = new Uint8Array([...new TextEncoder().encode('CHARSET:1252\n<OFX><MEMO>'), 0xc7, 0xc3, 0x4f])
    expect(decodeOfx(bytes)).toContain('ÇÃO')
  })
})

describe('Pluggy → LUME', () => {
  it('converte valores em centavos inteiros e a direção pelo tipo', () => {
    expect(reaisToCents(80.1)).toBe(8010)
    expect(reaisToCents(-1234.56)).toBe(-123456)
    expect(reaisToCents(0.29)).toBe(29)
    const row = transactionRow({ id: 't1', date: '2026-12-02T03:00:00.000Z', description: 'IFOOD', type: 'DEBIT', amount: -80, status: 'POSTED', creditCardMetadata: { installmentNumber: 2, totalInstallments: 3, purchaseDate: '2026-11-02T00:00:00.000Z' } })
    expect(row).toMatchObject({ provider_transaction_id: 't1', direction: 'debit', amount_cents: 8000, purchase_on: '2026-11-02', posted_on: '2026-12-02', status: 'posted', installment_number: 2, installment_count: 3 })
    expect(transactionRow({ id: 't2', date: '2026-12-02', type: 'OTHER', amount: 10 })).toBeNull()
  })

  it('contas, situação da conexão e cursor das páginas', () => {
    expect(accountRow({ id: 'a', type: 'CREDIT', subtype: 'CREDIT_CARD', number: '5555 **** 1234', balance: 300.5, name: 'Cartão', creditData: { creditLimit: 5000, availableCreditLimit: 4699.5, balanceDueDate: '2026-12-10T00:00:00Z' } }))
      .toMatchObject({ kind: 'credit_card', number_hint: '1234', balance_cents: 30050, credit_limit_cents: 500000, due_on: '2026-12-10' })
    expect(accountRow({ id: 'b', type: 'BANK', subtype: 'SAVINGS_ACCOUNT', balance: 10 }).kind).toBe('savings')
    expect(connectionStatus({ id: 'i', status: 'UPDATED' })).toBe('active')
    expect(connectionStatus({ id: 'i', status: 'LOGIN_ERROR' })).toBe('needs_action')
    expect(nextCursor('/v2/transactions?accountId=a&after=YWJj%2B')).toBe('abc+'.replace('abc+', 'YWJj+'))
    expect(nextCursor(null)).toBeNull()
  })

  it('fromSnapshot usa a conta do LUME vinculada', () => {
    const items = fromSnapshot({
      connections: [],
      accounts: [{ id: 'ba', connectionId: 'c', kind: 'credit_card', name: 'Cartão X', numberHint: '1234', balanceCents: 0, creditLimitCents: null, availableLimitCents: null, dueOn: null, linkedMethodId: 'card-1', updatedAt: '' }],
      transactions: [{ id: 'x', accountId: 'ba', providerTransactionId: 'p1', direction: 'debit', amountCents: 100, description: 'A', purchaseOn: '2026-12-01', postedOn: '2026-12-01', status: 'pending', installmentNumber: null, installmentCount: null }],
    })
    expect(items[0]).toMatchObject({ key: 'pluggy:p1', methodId: 'card-1', pending: true, accountKind: 'credit_card' })
  })
})

const item = (over: Partial<ImportedTx>): ImportedTx => ({
  key: 'k', source: 'ofx', direction: 'debit', amountCents: 8000, description: 'PAG*IFOOD', purchaseOn: '2026-12-02', postedOn: '2026-12-02',
  pending: false, accountKind: 'checking', accountName: 'Conta', ...over,
})
const asReview = (r: ReviewItem) => {
  if (r.state !== 'review') throw new Error(`estado ${r.state}`)
  return r
}

describe('conciliação', () => {
  it('lançamento manual com mesmo valor e data próxima vira sugestão de conciliar', () => {
    const manual = transactionsStore.add({ description: 'iFood', amountCents: 8000, type: 'expense', category: 'Alimentação', occurredAt: new Date(2026, 11, 1, 20).toISOString() })
    transactionsStore.add({ description: 'Outra coisa', amountCents: 8000, type: 'expense', category: 'Outros', occurredAt: new Date(2026, 10, 1, 12).toISOString() })
    const [r] = review([item({ key: 'k1' })], transactionsStore.list(), new Set())
    const s = asReview(r).suggestion
    expect(s.kind === 'match' && s.tx.id).toBe(manual.id)
  })

  it('conta/cartão diferente, valor diferente ou já conciliado não casam', () => {
    transactionsStore.add({ description: 'iFood', amountCents: 8000, type: 'expense', category: 'Alimentação', methodId: 'outra', occurredAt: new Date(2026, 11, 2, 12).toISOString() })
    transactionsStore.add({ description: 'iFood', amountCents: 8001, type: 'expense', category: 'Alimentação', occurredAt: new Date(2026, 11, 2, 12).toISOString() })
    const [r] = review([item({ key: 'k1', methodId: 'minha' })], transactionsStore.list(), new Set())
    const s = asReview(r).suggestion
    expect(s).toMatchObject({ kind: 'new', type: 'expense', category: 'Alimentação' })
  })

  it('dois gastos iguais no banco e um manual: só um é conciliado', () => {
    transactionsStore.add({ description: 'Café', amountCents: 800, type: 'expense', category: 'Alimentação', occurredAt: new Date(2026, 11, 2, 9).toISOString() })
    const out = review([item({ key: 'a', amountCents: 800, description: 'CAFE' }), item({ key: 'b', amountCents: 800, description: 'CAFE' })], transactionsStore.list(), new Set())
    expect(out.map((r) => asReview(r).suggestion.kind).sort()).toEqual(['match', 'new'])
  })

  it('pagamento de fatura na conta é sugerido para ignorar; entrada vira receita', () => {
    const out = review([item({ key: 'f', description: 'PAGAMENTO FATURA CARTAO' }), item({ key: 's', direction: 'credit', description: 'SALARIO EMPRESA X', amountCents: 350000 })], transactionsStore.list(), new Set())
    const byKey = Object.fromEntries(out.map((r) => [r.key, asReview(r).suggestion]))
    expect(byKey.f.kind).toBe('skip')
    expect(byKey.s).toMatchObject({ kind: 'new', type: 'income', category: 'Salário' })
  })

  it('aplicar: importa, concilia e ignora; reimportar não duplica', () => {
    const manual = transactionsStore.add({ description: 'iFood', amountCents: 8000, type: 'expense', category: 'Alimentação', occurredAt: new Date(2026, 11, 2, 20).toISOString() })
    const [conta] = parseOfx(OFX_CONTA)
    const items = conta.transactions.map((t): ImportedTx => ({ ...t, source: 'ofx', pending: false, accountKind: 'checking', accountName: 'Conta', methodId: 'conta-1' }))
    const first = review(items, transactionsStore.list(), ignoredImports.get())
    const res = applyDecisions(first.map((r) => suggested(asReview(r))), ignoredImports.add, now)
    expect(res).toEqual({ imported: 2, linked: 1, ignored: 1 })
    expect(transactionsStore.list().find((t) => t.id === manual.id)?.importKey).toBe('ofx:0260:12345-6:A1')
    const aluguel = transactionsStore.list().find((t) => t.importKey === 'ofx:0260:12345-6:A2')!
    expect(aluguel).toMatchObject({ amountCents: 123456, category: 'Moradia', methodId: 'conta-1', imported: true, type: 'expense' })

    // mesmo arquivo de novo: tudo já resolvido, nada a importar
    const again = review(items, transactionsStore.list(), ignoredImports.get())
    expect(again.map((r) => r.state).sort()).toEqual(['done', 'done', 'done', 'ignored'])
    expect(applyDecisions([{ item: items[1], action: 'import', type: 'expense', description: 'x', category: 'Outros' }], ignoredImports.add, now).imported).toBe(0)
    expect(transactionsStore.list()).toHaveLength(3)
  })

  it('pendente só aparece; parcela usa a data da parcela', () => {
    transactionsStore.add({ description: 'Tênis', amountCents: 10000, type: 'expense', category: 'Compras', occurredAt: new Date(2026, 11, 2, 12).toISOString() })
    const [inst, p] = review([
      item({ key: 'p', pending: true }),
      item({ key: 'i', amountCents: 10000, description: 'LOJA TENIS', accountKind: 'credit_card', purchaseOn: '2026-10-02', postedOn: '2026-12-05', installment: { number: 3, count: 5 } }),
    ], transactionsStore.list(), new Set()).sort((a, b) => a.key.localeCompare(b.key))
    expect(inst.state).toBe('review')
    expect(asReview(inst).suggestion.kind).toBe('match')
    expect(p.state).toBe('pending')
  })

  it('descrição do extrato fica legível e usa o que a pessoa ensinou', () => {
    expect(describeImported('PADARIA SAO JOAO', 'expense')).toEqual({ description: 'Padaria Sao Joao', category: 'Alimentação' })
    expect(describeImported('POSTO SHELL', 'expense', { 'posto shell': 'Viagens' }).category).toBe('Viagens')
  })
})
