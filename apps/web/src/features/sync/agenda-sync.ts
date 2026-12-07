import type { CalendarEvent, EventKind } from '@/features/agenda/events-store'

import type { CloudApi, CloudCalendarEvent } from './cloud-api'

type Collection<T> = {
  pending(): T[]
  pendingDeletes(): string[]
  markDeletesSent(ids: string[]): void
  replaceFromServer(rows: Omit<T, 'synced'>[], sent?: T[]): void
}

const iso = (v: string) => new Date(v).toISOString()
// o banco devolve "07:00:00"
const hm = (v: string | null) => (v ? v.slice(0, 5) : null)

export const toCloudEvent = (e: CalendarEvent): CloudCalendarEvent => ({
  id: e.id,
  title: e.title,
  kind: e.kind,
  starts_on: e.startsOn,
  start_time: e.startTime,
  ends_on: e.endsOn,
  end_time: e.endTime,
  location: e.location,
  notes: e.notes,
  recurrence_rule: e.recurrence,
  amount_cents: e.amountCents,
  done_dates: e.doneDates,
  created_at: e.createdAt,
  updated_at: e.updatedAt,
})

export const fromCloudEvent = (r: CloudCalendarEvent): Omit<CalendarEvent, 'synced'> => ({
  id: r.id,
  title: r.title,
  kind: r.kind as EventKind,
  startsOn: r.starts_on,
  startTime: hm(r.start_time),
  endsOn: r.ends_on,
  endTime: hm(r.end_time),
  location: r.location ?? '',
  notes: r.notes ?? '',
  recurrence: r.recurrence_rule,
  amountCents: r.amount_cents === null ? null : Number(r.amount_cents),
  doneDates: Array.isArray(r.done_dates) ? r.done_dates : [],
  createdAt: iso(r.created_at),
  updatedAt: iso(r.updated_at),
  ...(r.source === 'google' ? { fromGoogle: true } : {}),
})

/** Agenda: envia compromissos e exclusões e baixa tudo (o que mudou durante o envio continua na fila). */
export async function syncAgenda(api: CloudApi, events: Collection<CalendarEvent>) {
  const sent = events.pending()
  await api.upsertPlanner('calendar_events', sent.map(toCloudEvent))
  const ids = events.pendingDeletes()
  await api.deletePlanner('calendar_events', ids)
  events.markDeletesSent(ids)
  const rows = await api.listPlanner('calendar_events')
  events.replaceFromServer(rows.map(fromCloudEvent), sent)
}
