// LUME · Google Agenda: conversão entre um evento do Google Calendar (API v3) e uma
// linha de `calendar_events`. Sem dependências: usado pela Edge Function e pelos testes.
//
// O LUME guarda dia ("AAAA-MM-DD") e hora ("HH:MM") locais, sem fuso. Do Google, um
// evento com horário vem em RFC 3339 com fuso; ele é convertido para o fuso da pessoa.
// Evento de dia inteiro no Google termina no dia SEGUINTE (fim exclusivo).

export type GoogleDateTime = { date?: string; dateTime?: string; timeZone?: string }
export type GoogleEvent = {
  id: string
  status?: 'confirmed' | 'tentative' | 'cancelled'
  summary?: string
  description?: string
  location?: string
  start?: GoogleDateTime
  end?: GoogleDateTime
  recurrence?: string[]
  recurringEventId?: string
  updated?: string
}

export type EventFields = {
  title: string
  starts_on: string
  start_time: string | null
  ends_on: string
  end_time: string | null
  location: string
  notes: string
  recurrence_rule: string | null
}

export type EventRow = EventFields & {
  id: string
  kind: string
  source: 'lume' | 'google'
  external_event_id: string | null
  external_updated_at: string | null
  external_synced_at: string | null
  updated_at: string
  deleted_at: string | null
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
// o mesmo formato aceito pelo banco (calendar_events.recurrence_rule)
const RRULE = /^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;[A-Z]+=[A-Z0-9,]+)*$/

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return t.toISOString().slice(0, 10)
}

/** Dia e hora locais de um instante, no fuso da pessoa. */
export function localParts(iso: string, timeZone: string): { day: string; time: string } {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const p = Object.fromEntries(f.formatToParts(new Date(iso)).map((x) => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` }
}

const clean = (s: string | undefined, max: number) =>
  (s ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
    .slice(0, max)

/** Regra de repetição do Google que o LUME entende (senão, o evento entra sem repetição). */
export function ruleFromGoogle(recurrence: string[] | undefined): string | null {
  const line = recurrence?.find((r) => r.startsWith('RRULE:'))
  if (!line) return null
  const rule = line.slice(6)
  return rule.length <= 200 && RRULE.test(rule) ? rule : null
}

/** Evento do Google → campos do LUME. `null`: não entra (cancelado, sem data, ocorrência avulsa). */
export function fromGoogle(ev: GoogleEvent, timeZone: string): EventFields | null {
  if (ev.status === 'cancelled' || ev.recurringEventId || !ev.start || !ev.end) return null
  let starts_on: string, ends_on: string
  let start_time: string | null = null
  let end_time: string | null = null
  if (ev.start.date && DAY.test(ev.start.date)) {
    starts_on = ev.start.date
    const end = ev.end.date && DAY.test(ev.end.date) ? addDays(ev.end.date, -1) : starts_on
    ends_on = end < starts_on ? starts_on : end
  } else if (ev.start.dateTime) {
    const s = localParts(ev.start.dateTime, timeZone)
    const e = ev.end.dateTime ? localParts(ev.end.dateTime, timeZone) : s
    starts_on = s.day
    start_time = s.time
    ends_on = e.day < s.day ? s.day : e.day
    end_time = ends_on > starts_on || e.time >= s.time ? e.time : null
  } else return null
  return {
    title: clean(ev.summary, 120) || '(sem título)',
    starts_on,
    start_time,
    ends_on,
    end_time,
    location: clean(ev.location, 120),
    notes: clean(ev.description, 2000),
    recurrence_rule: ruleFromGoogle(ev.recurrence),
  }
}

const plusHour = (day: string, time: string): { day: string; time: string } => {
  const [h, m] = time.split(':').map(Number)
  return h >= 23 ? { day: addDays(day, 1), time: `${String(h - 23).padStart(2, '0')}:${String(m).padStart(2, '0')}` } : { day, time: `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}` }
}

/** Campos do LUME → corpo do evento no Google (criar ou atualizar). */
export function toGoogle(row: EventFields, timeZone: string) {
  const hm = (t: string) => t.slice(0, 5)
  let start: GoogleDateTime, end: GoogleDateTime
  if (row.start_time) {
    const st = hm(row.start_time)
    const e = row.end_time ? { day: row.ends_on, time: hm(row.end_time) } : plusHour(row.starts_on, st)
    start = { dateTime: `${row.starts_on}T${st}:00`, timeZone }
    end = { dateTime: `${e.day}T${e.time}:00`, timeZone }
  } else {
    start = { date: row.starts_on }
    end = { date: addDays(row.ends_on, 1) }
  }
  return {
    summary: row.title,
    location: row.location || undefined,
    description: row.notes || undefined,
    start,
    end,
    recurrence: row.recurrence_rule ? [`RRULE:${row.recurrence_rule}`] : [],
  }
}

/** Mudou no LUME desde a última vez que os dois lados ficaram iguais? */
export const changedInLume = (row: Pick<EventRow, 'updated_at' | 'external_synced_at'>) =>
  !row.external_synced_at || Date.parse(row.updated_at) > Date.parse(row.external_synced_at) + 1000

/** Mudou no Google desde a última vez? */
export const changedInGoogle = (row: Pick<EventRow, 'external_updated_at'>, ev: Pick<GoogleEvent, 'updated'>) =>
  !row.external_updated_at || (!!ev.updated && Date.parse(ev.updated) > Date.parse(row.external_updated_at))

/**
 * O que fazer com um evento que existe nos dois lados.
 * Mudou só de um lado: esse lado vale. Mudou nos dois: vale a mudança mais recente.
 */
export function resolve(row: EventRow, ev: GoogleEvent): 'pull' | 'push' | 'none' {
  const lume = changedInLume(row)
  const google = changedInGoogle(row, ev)
  if (lume && google) return ev.updated && Date.parse(ev.updated) >= Date.parse(row.updated_at) ? 'pull' : 'push'
  if (google) return 'pull'
  if (lume) return 'push'
  return 'none'
}
