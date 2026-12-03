import { describe, expect, it } from 'vitest'

import { parseEntry, toCents } from './parse-entry'

describe('toCents', () => {
  it('lê formatos brasileiros sem usar float', () => {
    expect(toCents('80')).toBe(8000)
    expect(toCents('23,5')).toBe(2350)
    expect(toCents('1.234,56')).toBe(123456)
    expect(toCents('80.50')).toBe(8050)
    expect(toCents('1.800')).toBe(180000)
  })
})

describe('parseEntry', () => {
  it('entende "Mc Donalds - 80 reais"', () => {
    expect(parseEntry('Mc Donalds - 80 reais')).toEqual({ description: 'Mc Donalds', amountCents: 8000, type: 'expense', category: 'Alimentação' })
  })
  it('entende valores com R$ e centavos', () => {
    expect(parseEntry('Uber R$ 23,50')).toMatchObject({ description: 'Uber', amountCents: 2350, category: 'Transporte' })
  })
  it('reconhece entradas', () => {
    expect(parseEntry('Recebi 1.800 salário')).toMatchObject({ amountCents: 180000, type: 'income', category: 'Salário' })
  })
  it('usa "Outros" quando não reconhece a categoria', () => {
    expect(parseEntry('presente da Ana 50')).toMatchObject({ category: 'Compras' })
    expect(parseEntry('xyz 10')).toMatchObject({ category: 'Outros' })
  })
  it('recusa textos sem valor', () => {
    expect(parseEntry('Mc Donalds')).toBeNull()
    expect(parseEntry('')).toBeNull()
  })
})
