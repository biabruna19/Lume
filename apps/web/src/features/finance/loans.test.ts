import { beforeEach, describe, expect, it } from 'vitest'

import { buildAlerts } from '@/features/notifications/alerts'
import { buildSchedule } from '@/features/notifications/schedule'
import { DEFAULT_SETTINGS } from '@/features/notifications/settings'
import { fromCloudLoan, toCloudLoan } from '@/features/sync/plans-sync'

import { loansStore, loanTotals, remainingCents } from './loans-store'

const src = (loans = loansStore.list()) => ({ events: [], tasks: [], methods: [], txs: [], goals: [], projects: [], contributions: [], habits: [], habitIdx: new Map(), loans }) as never

describe('dívidas e empréstimos', () => {
  beforeEach(() => {
    localStorage.clear()
    loansStore.reset()
  })

  it('registra, paga em partes e quita sozinho', () => {
    const l = loansStore.add({ direction: 'lent', person: ' Ana ', amountCents: 20000, description: '', startedOn: '2026-12-01', dueOn: '2026-12-15' })
    expect(l.person).toBe('Ana')
    loansStore.pay(l.id, 5000, new Date(2026, 11, 5))
    expect(remainingCents(loansStore.get(l.id)!)).toBe(15000)
    expect(loanTotals(loansStore.list())).toEqual({ owedToMe: 15000, iOwe: 0 })
    loansStore.pay(l.id, 99999, new Date(2026, 11, 6))
    const done = loansStore.get(l.id)!
    expect(done.settledAt).not.toBeNull()
    expect(done.payments.at(-1)!.cents).toBe(15000)
    expect(loanTotals(loansStore.list())).toEqual({ owedToMe: 0, iOwe: 0 })
  })

  it('não aceita valor zero nem sem pessoa', () => {
    expect(() => loansStore.add({ direction: 'lent', person: 'Ana', amountCents: 0, description: '', startedOn: '2026-12-01', dueOn: null })).toThrow()
    expect(() => loansStore.add({ direction: 'borrowed', person: '  ', amountCents: 100, description: '', startedOn: '2026-12-01', dueOn: null })).toThrow()
  })

  it('lembra de cobrar no dia combinado (central e celular)', () => {
    loansStore.add({ direction: 'lent', person: 'Ana', amountCents: 20000, description: '', startedOn: '2026-12-01', dueOn: '2026-12-11' })
    const alerts = buildAlerts(src(), DEFAULT_SETTINGS, new Date(2026, 11, 10, 8))
    expect(alerts.find((a) => a.key.startsWith('loan:'))?.body).toBe('Cobrar R$ 200,00 de Ana')
    const sched = buildSchedule(src(), DEFAULT_SETTINGS, new Date(2026, 11, 9, 8)).filter((n) => n.key.startsWith('loan:'))
    expect(sched.map((n) => n.title)).toEqual(['Combinado para amanhã', 'Dia de cobrar'])
  })

  it('vai e volta do banco sem perder nada', () => {
    const l = loansStore.add({ direction: 'borrowed', person: 'Léo', amountCents: 50000, description: 'viagem', startedOn: '2026-12-01', dueOn: null })
    loansStore.pay(l.id, 1000)
    const cur = loansStore.get(l.id)!
    const { synced: _s, ...rest } = cur
    expect(fromCloudLoan(toCloudLoan(cur))).toEqual(rest)
  })
})
