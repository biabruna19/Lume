import { useSyncExternalStore } from 'react'

import { addDays, daysBetween, isDay, weekday, weekStart, type Day } from '@/features/planner/days'
import { localCollection, newId } from '@/features/planner/local-collection'
import { firstOccurrence, nextOccurrence, parseRRule } from '@/features/planner/recurrence'

/**
 * Compromissos da Agenda (tabela `calendar_events`). Datas são dias locais
 * ("AAAA-MM-DD") e horários "HH:MM", como nas tarefas: sem fuso, um compromisso
 * às 15h continua às 15h. Repetição no mesmo padrão RRULE das tarefas.
 * Valores (vencimentos) sempre em centavos inteiros.
 */
export type EventKind = 'appointment' | 'meeting' | 'trip' | 'medical' | 'important_date' | 'reminder' | 'bill' | 'other'
export const EVENT_KINDS: EventKind[] = ['appointment', 'meeting', 'medical', 'trip', 'important_date', 'reminder', 'bill', 'other']

export type CalendarEvent = {
  id: string
  title: string
  kind: EventKind
  startsOn: Day
  /** null = dia inteiro. */
  startTime: string | null
  /** Último dia (igual a startsOn se for de um dia só). */
  endsOn: Day
  endTime: string | null
  location: string
  notes: string
  recurrence: string | null
  /** Vencimento: valor previsto. */
  amountCents: number | null
  /** Vencimento: ocorrências já pagas (dia de cada uma). */
  doneDates: Day[]
  createdAt: string
  updatedAt: string
  synced?: boolean
  /** Veio do Google Agenda (editar aqui também muda lá). */
  fromGoogle?: boolean
}

export const EVENT_LIMITS = { title: 120, location: 120, notes: 2000, doneDates: 500, amountCents: 100_000_000_000 }

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const isTime = (v: unknown): v is string => typeof v === 'string' && TIME.test(v)
const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))

export function isValidEvent(e: CalendarEvent): boolean {
  return (
    typeof e.id === 'string' &&
    typeof e.title === 'string' && e.title.trim().length > 0 && e.title.length <= EVENT_LIMITS.title &&
    EVENT_KINDS.includes(e.kind) &&
    isDay(e.startsOn) && isDay(e.endsOn) && e.endsOn >= e.startsOn &&
    (e.startTime === null || isTime(e.startTime)) &&
    (e.endTime === null || (isTime(e.endTime) && e.startTime !== null && (e.endsOn > e.startsOn || e.endTime >= e.startTime))) &&
    typeof e.location === 'string' && e.location.length <= EVENT_LIMITS.location &&
    typeof e.notes === 'string' && e.notes.length <= EVENT_LIMITS.notes &&
    (e.recurrence === null || parseRRule(e.recurrence) !== null) &&
    (e.amountCents === null || (e.kind === 'bill' && Number.isSafeInteger(e.amountCents) && e.amountCents >= 0 && e.amountCents <= EVENT_LIMITS.amountCents)) &&
    Array.isArray(e.doneDates) && e.doneDates.length <= EVENT_LIMITS.doneDates && e.doneDates.every(isDay) &&
    isIso(e.createdAt) && isIso(e.updatedAt)
  )
}

function sanitize(raw: unknown): CalendarEvent[] {
  return Array.isArray(raw) ? raw.filter((e): e is CalendarEvent => !!e && typeof e === 'object' && isValidEvent(e as CalendarEvent)) : []
}

const order = (a: CalendarEvent, b: CalendarEvent) =>
  a.startsOn.localeCompare(b.startsOn) || (a.startTime ?? '').localeCompare(b.startTime ?? '') || a.createdAt.localeCompare(b.createdAt)

const events = localCollection<CalendarEvent>('lume.events.v1', sanitize, order)

export type EventInput = Partial<Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt' | 'synced' | 'fromGoogle'>> & { title: string; startsOn: Day }

function build(e: CalendarEvent): CalendarEvent {
  const out: CalendarEvent = {
    ...e,
    title: e.title.trim().slice(0, EVENT_LIMITS.title),
    location: e.location.trim().slice(0, EVENT_LIMITS.location),
    notes: e.notes.replace(/\s+$/, '').slice(0, EVENT_LIMITS.notes),
    endsOn: e.endsOn < e.startsOn ? e.startsOn : e.endsOn,
    endTime: e.startTime ? e.endTime : null,
    amountCents: e.kind === 'bill' ? e.amountCents : null,
    // só guarda os pagamentos mais recentes
    doneDates: e.kind === 'bill' ? [...new Set(e.doneDates)].sort().slice(-EVENT_LIMITS.doneDates) : [],
  }
  if (!isValidEvent(out)) throw new TypeError(out.title ? 'Confira a data e os horários.' : 'Dê um nome ao compromisso.')
  return out
}

export const eventsStore = {
  list: events.list,
  get: events.get,
  add(input: EventInput, now = new Date()): CalendarEvent {
    const stamp = now.toISOString()
    const e = build({
      kind: 'appointment', startTime: null, endsOn: input.startsOn, endTime: null, location: '', notes: '', recurrence: null, amountCents: null, doneDates: [],
      ...input, id: newId(), createdAt: stamp, updatedAt: stamp,
    })
    events.patch([e])
    return e
  },
  update(id: string, input: Partial<EventInput>, now = new Date()) {
    const e = events.get(id)
    if (e) events.patch([build({ ...e, ...input, updatedAt: now.toISOString() })])
  },
  /** Vencimento: marca/desmarca como paga a ocorrência do dia `day`. */
  togglePaid(id: string, day: Day, now = new Date()) {
    const e = events.get(id)
    if (!e || e.kind !== 'bill') return
    const doneDates = e.doneDates.includes(day) ? e.doneDates.filter((d) => d !== day) : [...e.doneDates, day]
    events.patch([build({ ...e, doneDates, updatedAt: now.toISOString() })])
  },
  remove(id: string) {
    events.remove([id])
  },
  pending: events.pending,
  pendingDeletes: events.pendingDeletes,
  markDeletesSent: events.markDeletesSent,
  replaceFromServer: events.replaceFromServer,
  subscribe: events.subscribe,
  clear: events.clear,
  reset: events.reset,
}

export const useEvents = () => useSyncExternalStore(events.subscribe, events.list, events.list)

/**
 * Dias em que cada ocorrência do compromisso começa, entre `from` e `to`
 * (inclusive). Ocorrências de vários dias que começaram antes de `from` e ainda
 * estão acontecendo também entram.
 */
export function occurrenceStarts(e: CalendarEvent, from: Day, to: Day): Day[] {
  const span = daysBetween(e.startsOn, e.endsOn)
  const parsed = parseRRule(e.recurrence)
  // semanal sem dias escolhidos = no mesmo dia da semana do início
  const rule = parsed?.freq === 'weekly' && !parsed.byDay?.length ? { ...parsed, byDay: [weekday(e.startsOn)] } : parsed
  const lo = addDays(from, -span)
  if (!rule) return e.startsOn >= lo && e.startsOn <= to ? [e.startsOn] : []
  let d = firstOccurrence(rule, e.startsOn)
  // pula direto para perto do período (repetições diárias e semanais antigas)
  if (d < lo && rule.freq === 'daily') d = addDays(d, Math.floor(daysBetween(d, lo) / rule.interval) * rule.interval)
  if (d < lo && rule.freq === 'weekly') {
    const weeks = Math.floor(daysBetween(weekStart(d), weekStart(lo)) / 7 / rule.interval) * rule.interval
    if (weeks > 0) d = firstOccurrence({ ...rule, interval: 1 }, addDays(weekStart(d), weeks * 7))
  }
  const out: Day[] = []
  for (let i = 0; d <= to && i < 2000; i++, d = nextOccurrence(rule, d)) if (d >= lo) out.push(d)
  return out
}

export const kindLabel: Record<EventKind, string> = {
  appointment: 'Compromisso',
  meeting: 'Reunião',
  trip: 'Viagem',
  medical: 'Consulta',
  important_date: 'Data importante',
  reminder: 'Lembrete',
  bill: 'Vencimento',
  other: 'Evento',
}
