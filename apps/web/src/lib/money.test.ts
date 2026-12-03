import { describe, expect, it } from 'vitest'

import { formatCents } from './money'

describe('formatCents', () => {
  it('formata centavos inteiros em reais', () => {
    expect(formatCents(0)).toBe('R$ 0,00')
    expect(formatCents(258000)).toBe('R$ 2.580,00')
    expect(formatCents(123456789)).toBe('R$ 1.234.567,89')
    expect(formatCents(-805)).toBe('-R$ 8,05')
  })
  it('recusa valores não inteiros', () => {
    expect(() => formatCents(10.5)).toThrow()
  })
})
