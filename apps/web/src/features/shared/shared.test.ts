import { describe, expect, it } from 'vitest'

import { pendingInvite } from './pending-invite'
import { inviteLink, isEmail, summaryText, type SharedItem, type SharedSpace } from './shared-api'

const space = (p: Partial<SharedSpace>): SharedSpace => ({ id: 's', owner_id: 'u', kind: 'list', name: 'Mercado', target_cents: null, deadline: null, invite_code: 'a'.repeat(32), created_at: '2026-12-10T00:00:00Z', ...p })
const item = (p: Partial<SharedItem>): SharedItem => ({ id: Math.random().toString(), space_id: 's', created_by: 'u', title: 'x', done: false, amount_cents: null, on_date: null, at_time: null, created_at: '2026-12-10T00:00:00Z', ...p })

describe('compartilhados', () => {
  it('resumo da lista para o WhatsApp', () => {
    expect(summaryText(space({}), [item({ title: 'Arroz' }), item({ title: 'Café', done: true })])).toBe('*Mercado*\n☐ Arroz\n☑ Café\n\nEnviado pelo LUME')
  })
  it('resumo da meta e da agenda', () => {
    expect(summaryText(space({ kind: 'goal', name: 'Viagem', target_cents: 100000, deadline: '2027-03-01' }), [item({ amount_cents: 25000 })])).toContain('Guardado: R$ 250,00 de R$ 1.000,00\nPrazo: 01/03')
    expect(summaryText(space({ kind: 'agenda', name: 'Casa' }), [item({ title: 'Faxina', on_date: '2026-12-12', at_time: '09:00' })])).toContain('12/12 09:00 · Faxina')
  })
  it('link e e-mail do convite', () => {
    expect(inviteLink(space({}), 'https://lume.app')).toBe(`https://lume.app/convite/${'a'.repeat(32)}`)
    expect(isEmail('ana@exemplo.com')).toBe(true)
    expect(isEmail('ana@')).toBe(false)
  })
  it('convite aberto antes do login volta depois', () => {
    pendingInvite.save(`/convite/${'b'.repeat(32)}`)
    expect(pendingInvite.take()).toBe(`/convite/${'b'.repeat(32)}`)
    expect(pendingInvite.take()).toBeNull()
    pendingInvite.save('/financas')
    expect(pendingInvite.take()).toBeNull()
  })
})
