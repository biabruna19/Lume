import { describe, expect, it } from 'vitest'

import { addDays, changedInLume, fromGoogle, resolve, ruleFromGoogle, toGoogle, type EventRow } from '../../../../../supabase/functions/_shared/gcal-map'

const TZ = 'America/Sao_Paulo'

describe('Google → LUME', () => {
  it('evento com horário vira dia e hora locais no fuso da pessoa', () => {
    const f = fromGoogle({ id: 'g1', summary: 'Dentista', start: { dateTime: '2026-12-10T18:00:00Z' }, end: { dateTime: '2026-12-10T19:30:00Z' }, location: 'Centro' }, TZ)
    expect(f).toMatchObject({ title: 'Dentista', starts_on: '2026-12-10', start_time: '15:00', ends_on: '2026-12-10', end_time: '16:30', location: 'Centro', recurrence_rule: null })
  })
  it('dia inteiro: o fim do Google é exclusivo', () => {
    expect(fromGoogle({ id: 'g2', summary: 'Viagem', start: { date: '2026-12-20' }, end: { date: '2026-12-23' } }, TZ)).toMatchObject({ starts_on: '2026-12-20', ends_on: '2026-12-22', start_time: null, end_time: null })
    expect(fromGoogle({ id: 'g3', summary: 'Feriado', start: { date: '2026-12-25' }, end: { date: '2026-12-26' } }, TZ)).toMatchObject({ starts_on: '2026-12-25', ends_on: '2026-12-25' })
  })
  it('limpa HTML da descrição, limita tamanhos e dá título padrão', () => {
    const f = fromGoogle({ id: 'g4', description: 'Levar <b>exames</b><br>e documento &amp; RG', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } }, TZ)
    expect(f).toMatchObject({ title: '(sem título)', notes: 'Levar exames\ne documento & RG' })
    expect(fromGoogle({ id: 'g5', summary: 'x'.repeat(300), start: { date: '2026-12-01' }, end: { date: '2026-12-02' } }, TZ)!.title).toHaveLength(120)
  })
  it('não traz cancelados nem ocorrências avulsas de eventos que repetem', () => {
    expect(fromGoogle({ id: 'g6', status: 'cancelled', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } }, TZ)).toBeNull()
    expect(fromGoogle({ id: 'g7_20261201', recurringEventId: 'g7', start: { date: '2026-12-01' }, end: { date: '2026-12-02' } }, TZ)).toBeNull()
  })
  it('repetição: só as regras que o LUME entende', () => {
    expect(ruleFromGoogle(['RRULE:FREQ=WEEKLY;BYDAY=MO,WE'])).toBe('FREQ=WEEKLY;BYDAY=MO,WE')
    expect(ruleFromGoogle(['EXDATE;TZID=America/Sao_Paulo:20261201T100000', 'RRULE:FREQ=MONTHLY;UNTIL=20271231T000000Z'])).toBe('FREQ=MONTHLY;UNTIL=20271231T000000Z')
    expect(ruleFromGoogle(['RRULE:FREQ=HOURLY'])).toBeNull()
    expect(ruleFromGoogle(undefined)).toBeNull()
  })
})

describe('LUME → Google', () => {
  const base = { title: 'Reunião', location: '', notes: '', recurrence_rule: null, starts_on: '2026-12-10', ends_on: '2026-12-10' }
  it('com horário: usa o fuso da pessoa; sem fim, dura 1 hora', () => {
    expect(toGoogle({ ...base, start_time: '15:00:00', end_time: null }, TZ)).toMatchObject({
      summary: 'Reunião',
      start: { dateTime: '2026-12-10T15:00:00', timeZone: TZ },
      end: { dateTime: '2026-12-10T16:00:00', timeZone: TZ },
      recurrence: [],
    })
    expect(toGoogle({ ...base, start_time: '23:30', end_time: null }, TZ).end).toEqual({ dateTime: '2026-12-11T00:30:00', timeZone: TZ })
  })
  it('dia inteiro: fim exclusivo e repetição', () => {
    expect(toGoogle({ ...base, ends_on: '2026-12-12', start_time: null, end_time: null, recurrence_rule: 'FREQ=YEARLY' }, TZ)).toMatchObject({
      start: { date: '2026-12-10' },
      end: { date: '2026-12-13' },
      recurrence: ['RRULE:FREQ=YEARLY'],
    })
  })
  it('ida e volta mantém o compromisso', () => {
    const row = { ...base, start_time: '09:15', end_time: '10:00', location: 'Sala 2', notes: 'Pauta', recurrence_rule: 'FREQ=WEEKLY;BYDAY=TH' }
    const g = toGoogle(row, TZ)
    const back = fromGoogle({ id: 'x', summary: g.summary, location: g.location, description: g.description, recurrence: g.recurrence, start: { dateTime: '2026-12-10T09:15:00-03:00' }, end: { dateTime: '2026-12-10T10:00:00-03:00' } }, TZ)
    expect(back).toEqual(row)
  })
  it('addDays atravessa meses e anos', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })
})

describe('quem vale quando muda dos dois lados', () => {
  const row = (over: Partial<EventRow>): EventRow => ({
    id: '1', kind: 'appointment', source: 'google', external_event_id: 'g', title: 't', starts_on: '2026-12-10', start_time: null, ends_on: '2026-12-10', end_time: null,
    location: '', notes: '', recurrence_rule: null, deleted_at: null,
    external_updated_at: '2026-12-01T10:00:00Z', external_synced_at: '2026-12-01T10:00:05Z', updated_at: '2026-12-01T10:00:05Z',
    ...over,
  })
  it('nada mudou: nada a fazer', () => {
    expect(resolve(row({}), { id: 'g', updated: '2026-12-01T10:00:00Z' })).toBe('none')
    expect(changedInLume(row({}))).toBe(false)
  })
  it('mudou só no Google: traz; só no LUME: envia', () => {
    expect(resolve(row({}), { id: 'g', updated: '2026-12-02T09:00:00Z' })).toBe('pull')
    expect(resolve(row({ updated_at: '2026-12-02T09:00:00Z' }), { id: 'g', updated: '2026-12-01T10:00:00Z' })).toBe('push')
  })
  it('mudou nos dois: vale o mais recente', () => {
    expect(resolve(row({ updated_at: '2026-12-02T09:00:00Z' }), { id: 'g', updated: '2026-12-02T10:00:00Z' })).toBe('pull')
    expect(resolve(row({ updated_at: '2026-12-02T11:00:00Z' }), { id: 'g', updated: '2026-12-02T10:00:00Z' })).toBe('push')
  })
  it('criado no LUME e nunca enviado conta como mudança', () => {
    expect(changedInLume(row({ source: 'lume', external_event_id: null, external_synced_at: null }))).toBe(true)
  })
})
