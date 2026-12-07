import { beforeEach, describe, expect, it } from 'vitest'

import { collectBackup } from './export-data'

beforeEach(() => localStorage.clear())

describe('exportar meus dados', () => {
  it('leva tudo que o LUME guarda, sem as filas internas nem dados de outros sites', () => {
    localStorage.setItem('lume.transactions.v1', JSON.stringify([{ id: 't1', amountCents: 1990 }]))
    localStorage.setItem('lume.budgets.v1-deleted', JSON.stringify(['x']))
    localStorage.setItem('lume.texto', 'não é json')
    localStorage.setItem('outro.app', '1')
    const b = collectBackup(localStorage, new Date('2026-12-07T12:00:00Z'), '2.0.0')
    expect(b).toMatchObject({ app: 'LUME', version: '2.0.0', exportedAt: '2026-12-07T12:00:00.000Z' })
    expect(b.data).toEqual({ 'transactions.v1': [{ id: 't1', amountCents: 1990 }], texto: 'não é json' })
  })
})
