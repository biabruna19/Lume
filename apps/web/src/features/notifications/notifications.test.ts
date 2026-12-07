import { beforeEach, describe, expect, it } from 'vitest'

import { eventsStore } from '@/features/agenda/events-store'
import { accountsStore } from '@/features/finance/accounts-store'
import { parseEntry } from '@/features/finance/parse-entry'
import { budgetsStore } from '@/features/finance/plans-store'
import { transactionsStore } from '@/features/finance/transactions-store'
import { goalsStore } from '@/features/goals/goals-store'
import { habitLogs, habitsStore } from '@/features/planner/habits'
import { tasksStore } from '@/features/planner/tasks-store'

import { byUser, isGone, payloadFor, sameSecret, splitDue, type DueRow } from '../../../../../supabase/functions/send-notifications/plan'
import { buildAlerts } from './alerts'
import { buildSchedule } from './schedule'
import { DEFAULT_SETTINGS, sanitizeSettings, settingsStore, type NotificationSettings } from './settings'
import { currentSources } from './sources'

// sexta-feira, 04/12/2026, 10h
const now = new Date(2026, 11, 4, 10)
const S = (patch: Partial<NotificationSettings> = {}): NotificationSettings => ({ ...DEFAULT_SETTINGS, ...patch })
const keys = (list: { key: string }[]) => list.map((x) => x.key)

beforeEach(() => {
  localStorage.clear()
  budgetsStore.reset()
  eventsStore.reset()
  tasksStore.reset()
  transactionsStore.reset()
  accountsStore.reset()
  goalsStore.reset()
  habitsStore.reset()
  settingsStore.reset()
})

describe('preferências', () => {
  it('valores inválidos voltam ao padrão; mudanças ficam pendentes de envio', () => {
    const s = sanitizeSettings({ bills: { on: false, daysBefore: 99, time: '25:00', overdue: 'x' }, spending: { monthlyLimitCents: 1.5 }, weekly: { weekday: 3 } })
    expect(s.bills).toEqual({ ...DEFAULT_SETTINGS.bills, on: false })
    expect(s.spending.monthlyLimitCents).toBeNull()
    expect(s.weekly.weekday).toBe(3)
    expect(sanitizeSettings('lixo')).toEqual(DEFAULT_SETTINGS)

    expect(settingsStore.dirty()).toBe(false)
    settingsStore.update({ bills: { daysBefore: 3 } }, now)
    expect(settingsStore.get().bills).toMatchObject({ on: true, daysBefore: 3, time: '09:00' })
    expect(settingsStore.dirty()).toBe(true)
    settingsStore.markSent()
    expect(settingsStore.dirty()).toBe(false)
    settingsStore.reset()
    expect(settingsStore.get().bills.daysBefore).toBe(3)
  })
})

describe('central de avisos', () => {
  it('contas atrasadas e a vencer, compromissos, tarefas e metas', () => {
    eventsStore.add({ title: 'Conta de luz', kind: 'bill', startsOn: '2026-12-01', amountCents: 18000 }, now)
    eventsStore.add({ title: 'Internet', kind: 'bill', startsOn: '2026-12-05', amountCents: 9990 }, now)
    eventsStore.add({ title: 'Aluguel', kind: 'bill', startsOn: '2026-12-10', amountCents: 150000 }, now)
    eventsStore.add({ title: 'Dentista', kind: 'medical', startsOn: '2026-12-04', startTime: '15:00', endTime: '16:00' }, now)
    eventsStore.add({ title: 'Café', kind: 'meeting', startsOn: '2026-12-04', startTime: '08:00', endTime: '09:00' }, now)
    tasksStore.add({ title: 'Ligar para o banco', dueOn: '2026-12-04', dueTime: '11:00' })
    tasksStore.add({ title: 'Pagar boleto', dueOn: '2026-12-02' })
    goalsStore.add({ name: 'Viagem', kind: 'financial', targetCents: 100000, targetOn: '2026-12-08' }, now)

    const a = buildAlerts(currentSources(), S(), now)
    const by = (t: string) => a.find((x) => x.body.startsWith(t))
    expect(by('Conta de luz')).toMatchObject({ level: 'danger', title: 'Conta atrasada' })
    expect(by('Internet')).toMatchObject({ level: 'warning', title: 'Vence amanhã' })
    expect(by('Aluguel')).toBeUndefined() // fora da antecedência (1 dia)
    expect(by('Dentista')).toMatchObject({ title: 'Hoje às 15:00' })
    expect(by('Café')).toBeUndefined() // já passou
    expect(by('Ligar para o banco')).toMatchObject({ title: 'Tarefa às 11:00' })
    expect(a.find((x) => x.kind === 'task' && x.level === 'warning')).toMatchObject({ title: '1 tarefa atrasada', body: 'Pagar boleto' })
    expect(by('Viagem')).toBeTruthy()
    // o mais urgente primeiro
    expect(a[0].level).toBe('danger')

    // mais antecedência mostra o aluguel; tipos desligados somem
    const off = S({ bills: { ...DEFAULT_SETTINGS.bills, daysBefore: 7 }, events: { on: false, minutesBefore: 30 }, tasks: { on: false, minutesBefore: 10 } })
    const b = buildAlerts(currentSources(), off, now)
    expect(b.some((x) => x.body.startsWith('Aluguel'))).toBe(true)
    expect(b.some((x) => x.kind === 'event' || x.kind === 'task')).toBe(false)
  })

  it('hábitos só depois do horário escolhido e limite de gastos do mês', () => {
    const h = habitsStore.add({ name: 'Beber água', icon: 'water', color: 'azul', schedule: { kind: 'daily' }, target: 1, unit: '' }, new Date(2026, 10, 1))
    expect(buildAlerts(currentSources(), S(), now).some((x) => x.kind === 'habit')).toBe(false)
    const night = new Date(2026, 11, 4, 20, 30)
    expect(buildAlerts(currentSources(), S(), night).find((x) => x.kind === 'habit')?.body).toContain('Beber água')
    habitLogs.set(h.id, '2026-12-04', 1)
    expect(buildAlerts(currentSources(), S(), night).some((x) => x.kind === 'habit')).toBe(false)

    transactionsStore.addEntry(parseEntry('Mercado 850', { today: now })!, now)
    const limit = (c: number) => S({ spending: { on: true, monthlyLimitCents: c, cardPct: 80 } })
    expect(buildAlerts(currentSources(), limit(100000), now).find((x) => x.kind === 'spending')).toMatchObject({ level: 'warning' })
    expect(buildAlerts(currentSources(), limit(80000), now).find((x) => x.kind === 'spending')).toMatchObject({ level: 'danger' })
    expect(buildAlerts(currentSources(), limit(200000), now).some((x) => x.kind === 'spending')).toBe(false)

    // orçamento por categoria: perto do limite (80%) e estourado
    const cat = transactionsStore.list()[0].category
    budgetsStore.set(cat, 100000)
    expect(buildAlerts(currentSources(), limit(0), now).find((x) => x.key.startsWith('budget:'))).toMatchObject({ level: 'warning', title: `${cat}: perto do limite` })
    budgetsStore.set(cat, 50000)
    expect(buildAlerts(currentSources(), limit(0), now).find((x) => x.key.startsWith('budget:'))).toMatchObject({ level: 'danger' })
  })
})

describe('agenda de envio (celular)', () => {
  it('conta: antes, no dia e atrasada conforme a frequência; some ao pagar', () => {
    const e = eventsStore.add({ title: 'Aluguel', kind: 'bill', startsOn: '2026-12-10', amountCents: 150000 }, now)
    const bills = (s: NotificationSettings) => buildSchedule(currentSources(), s, now).filter((n) => n.kind === 'bill')
    const list = bills(S({ bills: { on: true, daysBefore: 3, time: '08:30', overdue: 'every3' } }))
    expect(list.map((n) => [n.title, n.at.toString()])).toEqual([
      ['Vence em 3 dias', new Date(2026, 11, 7, 8, 30).toString()],
      ['Vence hoje', new Date(2026, 11, 10, 8, 30).toString()],
      ['Conta atrasada', new Date(2026, 11, 11, 8, 30).toString()],
      ['Conta atrasada', new Date(2026, 11, 14, 8, 30).toString()],
      ['Conta atrasada', new Date(2026, 11, 17, 8, 30).toString()],
    ])
    expect(list[0].body).toBe('Aluguel · R$ 1.500,00')
    expect(bills(S({ bills: { on: true, daysBefore: 0, time: '08:30', overdue: 'off' } }))).toHaveLength(1)
    eventsStore.togglePaid(e.id, '2026-12-10')
    expect(bills(S())).toHaveLength(0)
  })

  it('compromissos e tarefas com antecedência; nada no passado', () => {
    eventsStore.add({ title: 'Dentista', kind: 'medical', startsOn: '2026-12-04', startTime: '15:00', endTime: '16:00' }, now)
    eventsStore.add({ title: 'Café', kind: 'meeting', startsOn: '2026-12-04', startTime: '09:00', endTime: '09:30' }, now)
    eventsStore.add({ title: 'Feriado', kind: 'other', startsOn: '2026-12-08' }, now)
    tasksStore.add({ title: 'Ligar', dueOn: '2026-12-05', dueTime: '11:00' })
    const list = buildSchedule(currentSources(), S(), now)
    const of = (b: string) => list.filter((n) => n.body.startsWith(b))
    expect(of('Dentista').map((n) => n.at.toString())).toEqual([new Date(2026, 11, 4, 14, 30).toString()])
    expect(of('Café')).toHaveLength(0)
    expect(of('Feriado')[0].at.toString()).toBe(new Date(2026, 11, 8, 8).toString())
    expect(of('Ligar')[0]).toMatchObject({ title: 'Tarefa às 11:00', at: new Date(2026, 11, 5, 10, 50) })

    const dayBefore = buildSchedule(currentSources(), S({ events: { on: true, minutesBefore: 1440 } }), now)
    expect(dayBefore.find((n) => n.body === 'Feriado')!.at.toString()).toBe(new Date(2026, 11, 7, 20).toString())
  })

  it('hábitos, metas, resumo semanal, fechamento e limites (na hora, uma vez)', () => {
    habitsStore.add({ name: 'Ler', icon: 'study', color: 'verde', schedule: { kind: 'daily' }, target: 1, unit: '' }, new Date(2026, 10, 1))
    goalsStore.add({ name: 'Viagem', kind: 'personal', targetOn: '2026-12-15' }, now)
    transactionsStore.addEntry(parseEntry('Mercado 850', { today: now })!, now)
    const s = S({ spending: { on: true, monthlyLimitCents: 80000, cardPct: 80 } })
    const list = buildSchedule(currentSources(), s, now)
    expect(list.filter((n) => n.kind === 'habit')).toHaveLength(14)
    expect(list.filter((n) => n.kind === 'goal').map((n) => n.key)).toEqual([expect.stringContaining(':pre:'), expect.stringContaining(':day:')])
    // domingos 06/12 e 13/12
    expect(list.filter((n) => n.kind === 'weekly').map((n) => n.key)).toEqual(['weekly:2026-12-06', 'weekly:2026-12-13'])
    expect(list.filter((n) => n.kind === 'monthly')).toHaveLength(0) // dia 1 fora dos 14 dias
    expect(list.find((n) => n.kind === 'spending')).toMatchObject({ key: 'spend:2026-12:100', at: now })
    const late = buildSchedule(currentSources(), s, new Date(2026, 11, 25, 10))
    expect(late.find((n) => n.kind === 'monthly')).toMatchObject({ key: 'monthly:2026-12', url: '/financas/fechamento?mes=2026-12' })
    // tudo desligado: nada
    const off = sanitizeSettings(Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([k, v]) => [k, typeof v === 'object' ? { ...v, on: false } : v])))
    expect(buildSchedule(currentSources(), off, now)).toEqual([])
    // chaves únicas
    expect(new Set(keys(list)).size).toBe(list.length)
  })
})

describe('envio no servidor (Edge Function)', () => {
  const row = (id: string, at: Date, user = 'u1'): DueRow => ({ id, user_id: user, key: `k${id}`, title: 'T', body: 'B', url: '/planner', scheduled_for: at.toISOString() })
  it('envia o que chegou na hora, pula o muito atrasado e o futuro', () => {
    const { send, stale } = splitDue([row('1', new Date(2026, 11, 4, 9, 55)), row('2', new Date(2026, 11, 4, 7)), row('3', new Date(2026, 11, 4, 10, 5))], now)
    expect(keys(send)).toEqual(['k1'])
    expect(keys(stale)).toEqual(['k2'])
    expect([...byUser([row('1', now), row('2', now, 'u2'), row('3', now)]).get('u1')!.map((r) => r.id)]).toEqual(['1', '3'])
  })
  it('conteúdo seguro, aparelho removido e segredo do agendador', () => {
    expect(JSON.parse(payloadFor({ key: 'k', title: 'Oi', body: 'x', url: '//evil.com' }))).toEqual({ title: 'Oi', body: 'x', url: '/', tag: 'k' })
    expect(isGone(410)).toBe(true)
    expect(isGone(500)).toBe(false)
    expect(sameSecret('abc', 'abc')).toBe(true)
    expect(sameSecret('abd', 'abc')).toBe(false)
    expect(sameSecret('ab', 'abc')).toBe(false)
    expect(sameSecret(null, 'abc')).toBe(false)
    expect(sameSecret('abc', undefined)).toBe(false)
  })
})
