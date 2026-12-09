import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { transactionsStore, TX_STORAGE_KEY } from '@/features/finance/transactions-store'

import { OfxImport } from './ofx-import'

// A tela de extrato está guardada para a parte 2 (bank-flag); o fluxo segue testado aqui.
const ymd = (d = new Date()) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
const ofx = (fitid: string, day = ymd()) =>
  '<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>1<ACCTID>99<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST>' +
  `<STMTTRN><DTPOSTED>${day}<TRNAMT>-80.00<FITID>${fitid}<MEMO>PAG*IFOOD</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`
const pick = (text: string) =>
  fireEvent.change(screen.getByLabelText(/Escolher (outro )?arquivo/), { target: { files: [new File([text], 'extrato.ofx')] } })
const saved = () => JSON.parse(localStorage.getItem(TX_STORAGE_KEY) ?? '[]') as unknown[]

describe('OfxImport', () => {
  beforeEach(() => {
    localStorage.clear()
    transactionsStore.reset()
  })

  it('entra na revisão, só vira lançamento ao aplicar e reimportar não duplica', async () => {
    render(<OfxImport />)
    pick(ofx('X1', '20261202'))
    expect(await screen.findByText('PAG*IFOOD')).toBeInTheDocument()
    expect(saved()).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar sugestões (1)' }))
    expect(await screen.findByText(/Pronto: 1 importada/)).toBeInTheDocument()
    expect(saved()).toMatchObject([{ amountCents: 8000, category: 'Alimentação', importKey: 'ofx:1:99:X1' }])
    pick(ofx('X1', '20261202'))
    expect(await screen.findByText(/1 já está no LUME/)).toBeInTheDocument()
    expect(saved()).toHaveLength(1)
  })

  it('mesmo gasto lançado à mão: sugere conciliar em vez de duplicar', async () => {
    transactionsStore.add({ description: 'iFood', amountCents: 8000, type: 'expense', category: 'Alimentação' })
    render(<OfxImport />)
    pick(ofx('X2'))
    expect(await screen.findByText(/É o mesmo gasto\?/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Conciliar' }))
    expect(await screen.findByText(/1 conciliada/)).toBeInTheDocument()
    expect(saved()).toMatchObject([{ description: 'iFood', importKey: 'ofx:1:99:X2' }])
  })
})
