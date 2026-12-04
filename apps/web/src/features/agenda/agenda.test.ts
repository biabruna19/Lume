import { beforeEach, describe, expect, it } from 'vitest'

import { accountsStore } from '@/features/finance/accounts-store'
import { parseEntry } from '@/features/finance/parse-entry'
import { transactionsStore } from '@/features/finance/transactions-store'
import { tasksStore } from '@/features/planner/tasks-store'

import { agendaByDay, upcoming, type AgendaSources } from './agenda-items'
import { eventsStore, occurrenceStarts, type CalendarEvent } from './events-store'
import { inferKind, parseEvent } from './parse-event'

// sexta-feira, 04/12/2026
const T = '2026-12-04'
const now = new Date(2026, 11, 4, 10)

beforeEach(() => {
  localStorage.clear()
  eventsStore.reset()
  tasksStore.reset()
  transactionsStore.reset()
  accountsStore.reset()
})

const src = (): AgendaSources => ({ events: eventsStore.list(), tasks: tasksStore.list(), methods: accountsStore.list(), txs: transactionsStore.list() })
const titles = (m: Map<string, { title: string }[]>, d: string) => m.get(d)!.map((i) => i.title)

describe('compromissos', () => {
  it('cria, edita e recusa dados inválidos', () => {
    const e = eventsStore.add({ title: '  Dentista ', kind: 'medical', startsOn: '2026-12-11', startTime: '15:00', endTime: '16:00' }, now)
    expect(e).toMatchObject({ title: 'Dentista', endsOn: '2026-12-11' })
    expect(eventsStore.pending()).toHaveLength(1)
    expect(() => eventsStore.add({ title: ' ', startsOn: T })).toThrow('Dê um nome')
    expect(() => eventsStore.add({ title: 'x', startsOn: T, startTime: '15:00', endTime: '14:00' })).toThrow()
    expect(() => eventsStore.add({ title: 'x', startsOn: '2026-02-30' })).toThrow()
    // dia inteiro não guarda horário de fim; valor só em vencimentos
    expect(eventsStore.add({ title: 'x', startsOn: T, endTime: '10:00', amountCents: 500 })).toMatchObject({ endTime: null, amountCents: null })
    eventsStore.update(e.id, { location: 'Clínica Sorriso' })
    expect(eventsStore.get(e.id)).toMatchObject({ location: 'Clínica Sorriso', synced: false })
  })

  it('repetições: só as ocorrências do período, inclusive séries antigas', () => {
    const base = { id: 'x', title: 'x', startTime: null, endTime: null, location: '', notes: '', amountCents: null, doneDates: [] as string[], createdAt: now.toISOString(), updatedAt: now.toISOString(), kind: 'other' as const }
    const ev = (p: Partial<CalendarEvent>): CalendarEvent => ({ ...base, startsOn: '2020-01-06', endsOn: '2020-01-06', recurrence: null, ...p })
    expect(occurrenceStarts(ev({ recurrence: 'FREQ=DAILY;INTERVAL=2' }), '2026-12-01', '2026-12-06')).toHaveLength(3)
    // segunda e quarta, a cada 2 semanas (começou numa segunda de 2020)
    const fortnight = occurrenceStarts(ev({ recurrence: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE' }), '2026-11-29', '2026-12-12')
    expect(fortnight).toHaveLength(2)
    expect(new Set(fortnight.map((d) => new Date(`${d}T12:00`).getDay()))).toEqual(new Set([1, 3]))
    // semanal sem dias escolhidos: no dia da semana do início (segunda)
    expect(occurrenceStarts(ev({ recurrence: 'FREQ=WEEKLY' }), '2026-11-30', '2026-12-06')).toEqual(['2026-11-30'])
    expect(occurrenceStarts(ev({ startsOn: '2026-01-31', endsOn: '2026-01-31', recurrence: 'FREQ=MONTHLY;BYMONTHDAY=31' }), '2026-02-01', '2026-04-30')).toEqual(['2026-02-28', '2026-03-31', '2026-04-30'])
    expect(occurrenceStarts(ev({ startsOn: '1990-03-12', endsOn: '1990-03-12', recurrence: 'FREQ=YEARLY;BYMONTHDAY=12' }), '2027-03-01', '2027-03-31')).toEqual(['2027-03-12'])
    // ainda não começou
    expect(occurrenceStarts(ev({ startsOn: '2027-01-01', endsOn: '2027-01-01', recurrence: 'FREQ=DAILY' }), '2026-12-01', '2026-12-31')).toEqual([])
  })

  it('vencimento: marca cada ocorrência como paga', () => {
    const e = eventsStore.add({ title: 'Conta de luz', kind: 'bill', startsOn: '2026-11-10', recurrence: 'FREQ=MONTHLY;BYMONTHDAY=10', amountCents: 18000 }, now)
    eventsStore.togglePaid(e.id, '2026-11-10')
    const m = agendaByDay(src(), '2026-11-01', '2026-12-31', T)
    expect(m.get('2026-11-10')![0]).toMatchObject({ done: true, overdue: false, amountCents: 18000 })
    expect(m.get('2026-12-10')![0]).toMatchObject({ done: false, overdue: false })
    // em janeiro, dezembro sem pagamento fica vencida
    expect(agendaByDay(src(), '2026-12-10', '2026-12-10', '2027-01-05').get('2026-12-10')![0].overdue).toBe(true)
    eventsStore.togglePaid(e.id, '2026-11-10')
    expect(eventsStore.get(e.id)!.doneDates).toEqual([])
  })
})

describe('agenda integrada', () => {
  it('une compromissos, tarefas com horário e faturas, sem copiar nada', () => {
    eventsStore.add({ title: 'Reunião', kind: 'meeting', startsOn: T, startTime: '14:00', endTime: '15:00' }, now)
    eventsStore.add({ title: 'Aniversário da Ana', kind: 'important_date', startsOn: '2000-12-04', recurrence: 'FREQ=YEARLY;BYMONTHDAY=4' }, now)
    tasksStore.add({ title: 'Ligar para o banco', dueOn: T, dueTime: '09:00' })
    tasksStore.add({ title: 'Sem horário', dueOn: T })
    const card = accountsStore.addCard({ name: 'Roxinho', limitCents: null, closingDay: 28, dueDay: 4, payAccountId: null })
    transactionsStore.addEntry({ ...parseEntry('Mercado 100 dia 20/11', { today: now })!, methodId: card.id }, now)

    const m = agendaByDay(src(), T, T, T)
    // dia inteiro primeiro (data importante e fatura), depois por horário
    expect(titles(m, T)).toEqual(['Aniversário da Ana', 'Fatura Roxinho', 'Ligar para o banco', 'Reunião'])
    expect(m.get(T)!.find((i) => i.source === 'statement')).toMatchObject({ amountCents: 10000, done: false, refId: card.id })
    expect(eventsStore.list()).toHaveLength(2)
  })

  it('viagem de vários dias aparece em cada dia', () => {
    eventsStore.add({ title: 'Floripa', kind: 'trip', startsOn: '2026-12-20', startTime: '08:00', endsOn: '2026-12-23', endTime: '18:00' }, now)
    const m = agendaByDay(src(), '2026-12-21', '2026-12-31', T)
    expect(m.get('2026-12-21')![0]).toMatchObject({ part: { n: 2, of: 4 }, time: null })
    expect(m.get('2026-12-23')![0]).toMatchObject({ part: { n: 4, of: 4 }, endTime: '18:00' })
    expect(m.get('2026-12-24')).toEqual([])
    // nos próximos, aparece uma vez só
    expect(upcoming(src(), '2026-12-10', 7).filter((i) => i.title === 'Floripa')).toHaveLength(0)
    expect(upcoming(src(), '2026-12-21', 7).filter((i) => i.title === 'Floripa').map((i) => i.day)).toEqual(['2026-12-21'])
    expect(upcoming(src(), '2026-12-17', 7).filter((i) => i.title === 'Floripa').map((i) => i.day)).toEqual(['2026-12-20'])
  })

  it('próximos: só o que falta, com contas vencidas primeiro', () => {
    eventsStore.add({ title: 'Aluguel', kind: 'bill', startsOn: '2026-12-01', amountCents: 150000 }, now)
    eventsStore.add({ title: 'Café', startsOn: T, startTime: '08:00' }, now)
    eventsStore.add({ title: 'Cinema', startsOn: '2026-12-06', startTime: '20:00' }, now)
    eventsStore.add({ title: 'Longe', startsOn: '2026-12-20' }, now)
    expect(upcoming(src(), T, 7, '10:00').map((i) => i.title)).toEqual(['Aluguel', 'Cinema'])
  })
})

describe('compromisso escrito', () => {
  const p = (s: string) => parseEvent(s, { today: now })
  it('entende tipo, data, horário e fim', () => {
    expect(p('Dentista segunda 15h')).toMatchObject({ title: 'Dentista', kind: 'medical', startsOn: '2026-12-07', startTime: '15:00', endTime: null })
    expect(p('Reunião com a equipe amanhã 9h às 10h30')).toMatchObject({ title: 'Reunião com a equipe', kind: 'meeting', startsOn: '2026-12-05', startTime: '09:00', endTime: '10:30' })
    expect(p('Treino 18h-19h')).toMatchObject({ title: 'Treino', startsOn: T, startTime: '18:00', endTime: '19:00', kind: 'appointment' })
    expect(p('Jantar com 2 a 3 amigos sábado')).toMatchObject({ title: 'Jantar com 2 a 3 amigos', startTime: null })
  })
  it('datas importantes repetem todo ano; contas com valor', () => {
    expect(p('Aniversário da mãe 12/03')).toMatchObject({ kind: 'important_date', startsOn: '2027-03-12', recurrence: 'FREQ=YEARLY;BYMONTHDAY=12' })
    expect(p('Conta de luz todo dia 10 R$ 180,50')).toMatchObject({ title: 'Conta de luz', kind: 'bill', startsOn: '2026-12-10', recurrence: 'FREQ=MONTHLY;BYMONTHDAY=10', amountCents: 18050 })
    expect(p('Pagar IPVA 15/01 1200 reais')).toMatchObject({ title: 'Pagar IPVA', amountCents: 120000, startsOn: '2027-01-15' })
  })
  it('sem data usa o dia aberto; texto vazio não cria nada', () => {
    expect(parseEvent('Viagem', { today: now, defaultDay: '2026-12-20' })).toMatchObject({ kind: 'trip', startsOn: '2026-12-20' })
    expect(p('   ')).toBeNull()
    expect(inferKind('Consulta no cardiologista')).toBe('medical')
  })
})
