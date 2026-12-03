import { describe, expect, it } from 'vitest'

import { merchantKey, parseEntry, splitInstallments, toCents } from './parse-entry'

// quinta-feira, 3 de dezembro de 2026
const today = new Date(2026, 11, 3, 15, 0)
const p = (s: string, rules?: Record<string, string>) => parseEntry(s, { today, learnedRules: rules })

describe('toCents', () => {
  it('lê formatos brasileiros sem usar float', () => {
    expect(toCents('80')).toBe(8000)
    expect(toCents('23,5')).toBe(2350)
    expect(toCents('1.234,56')).toBe(123456)
    expect(toCents('80.50')).toBe(8050)
    expect(toCents('1.800')).toBe(180000)
  })
})

describe('exemplos da especificação (6.1)', () => {
  it.each([
    ['Mc Donalds - 80 reais', { description: "McDonald's", amountCents: 8000, type: 'expense', category: 'Alimentação', date: '2026-12-03' }],
    ['Uber 32,50', { description: 'Uber', amountCents: 3250, type: 'expense', category: 'Transporte' }],
    ['Mercado 245 reais', { description: 'Mercado', amountCents: 24500, category: 'Alimentação' }],
    ['Recebi 1800 salário', { description: 'Salário', amountCents: 180000, type: 'income', category: 'Salário' }],
    ['Netflix 39,90', { description: 'Netflix', amountCents: 3990, category: 'Assinaturas' }],
    ['Farmácia 56,90', { description: 'Farmácia', amountCents: 5690, category: 'Saúde' }],
    ['Cinema 65 reais', { description: 'Cinema', amountCents: 6500, category: 'Lazer' }],
    ['Restaurante 120 ontem', { description: 'Restaurante', amountCents: 12000, category: 'Alimentação', date: '2026-12-02' }],
    ['Notebook 3x de 200 reais', { description: 'Notebook', amountCents: 60000, category: 'Compras', installments: [20000, 20000, 20000] }],
  ])('%s', (text, expected) => {
    const r = p(text)
    expect(r).toMatchObject(expected)
    expect(r?.amountOptions).toBeUndefined()
  })
})

describe('datas', () => {
  it('entende hoje, anteontem, dd/mm e "dia N"', () => {
    expect(p('Pão 12 hoje')?.date).toBe('2026-12-03')
    expect(p('Pão 12 anteontem')?.date).toBe('2026-12-01')
    expect(p('Luz 180 em 28/11')).toMatchObject({ date: '2026-11-28', description: 'Luz', amountCents: 18000, category: 'Contas' })
    expect(p('Aluguel 1500 dia 1')).toMatchObject({ date: '2026-12-01', category: 'Moradia' })
    expect(p('Hotel 400 dia 20')?.date).toBe('2026-11-20') // dia 20 ainda não chegou: é o do mês passado
    expect(p('Presente 90 25/12')?.date).toBe('2025-12-25') // data futura sem ano: ano passado
  })
})

describe('parcelas', () => {
  it('"total em Nx" divide sem perder centavos', () => {
    expect(p('Geladeira 1000 em 3x')).toMatchObject({ description: 'Geladeira', amountCents: 100000, installments: [33334, 33333, 33333] })
    expect(p('Sofá R$ 2.400,00 parcelado em 12 vezes')?.installments).toHaveLength(12)
    expect(splitInstallments(100, 3)).toEqual([34, 33, 33])
  })
})

describe('ambiguidade', () => {
  it('dois números sem indicar o valor: pergunta', () => {
    expect(p('Pizza 2 sabores 60')).toMatchObject({ amountCents: 6000, amountOptions: [200, 6000] })
  })
  it('"reais" ou R$ resolve a dúvida', () => {
    expect(p('Pizza 2 sabores 60 reais')?.amountOptions).toBeUndefined()
    expect(p('Pizza 2 sabores R$ 60')).toMatchObject({ amountCents: 6000 })
  })
})

describe('aprender com correções', () => {
  it('usa a categoria que a pessoa escolheu antes para o mesmo estabelecimento', () => {
    expect(p('Padaria do João 15')?.category).toBe('Alimentação')
    expect(p('Padaria do João 15', { [merchantKey('Padaria do João')]: 'Lazer' })).toMatchObject({ category: 'Lazer', learned: true })
    expect(merchantKey('Padaria do João!')).toBe('padaria do joao')
  })
})

describe('outros casos', () => {
  it('usa "Outros" quando não reconhece', () => {
    expect(p('xyz 10')).toMatchObject({ category: 'Outros', description: 'Xyz' })
  })
  it('tira verbos e marcas de dinheiro da descrição', () => {
    expect(p('Gastei 30 conto no ifood')).toMatchObject({ description: 'IFood'.replace('IFood', 'iFood'), amountCents: 3000, category: 'Alimentação' })
    expect(p('Registre Mc Donalds - 80 reais.')).toMatchObject({ description: "McDonald's", amountCents: 8000 })
  })
  it('recusa textos sem valor', () => {
    expect(p('Mc Donalds')).toBeNull()
    expect(p('')).toBeNull()
  })
})

describe('categoria pela descrição', () => {
  it('"Academia 99" é Saúde (o valor 99 não é o app 99)', () => {
    expect(parseEntry('Academia 99')).toMatchObject({ description: 'Academia', amountCents: 9900, category: 'Saúde' })
    expect(parseEntry('99 pop 18,50 reais')?.category).toBe('Transporte')
  })
})
