import { ChevronDown, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field, SelectField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { centsToInput, parseMoneyInput } from '@/features/finance/money-input'
import { addDays, dayOf, weekday } from '@/features/planner/days'
import { describeRecurrence, everyDay, parseRRule, toRRule } from '@/features/planner/recurrence'
import { repeatOf, ruleFor, type Repeat } from '@/features/planner/repeat-options'

import { kindColor } from './agenda-items'
import { closeEvent, useEventTarget } from './event-editor-store'
import { kindIcon } from './event-style'
import { EVENT_KINDS, EVENT_LIMITS, eventsStore, kindLabel, type CalendarEvent, type EventInput, type EventKind } from './events-store'
import { listColorValue } from '@/features/planner/task-style'

/** Um editor de compromisso para o app inteiro (montado no AppShell). */
export function EventEditorHost() {
  const target = useEventTarget()
  const event = target && 'id' in target ? eventsStore.get(target.id) : undefined
  const open = !!target && (!('id' in target) || !!event)
  return (
    <Sheet open={open} onClose={closeEvent} title={event ? 'Editar compromisso' : 'Novo compromisso'}>
      {open ? <EventForm key={event?.id ?? 'new'} event={event} draft={target && 'draft' in target ? target.draft : {}} onDone={closeEvent} /> : null}
    </Sheet>
  )
}

function EventForm({ event, draft, onDone }: { event?: CalendarEvent; draft: Partial<EventInput>; onDone: () => void }) {
  const [today] = useState(() => dayOf(new Date()))
  const init = event ?? draft
  const [title, setTitle] = useState(init.title ?? '')
  const [kind, setKind] = useState<EventKind>(init.kind ?? 'appointment')
  const [startsOn, setStartsOn] = useState(init.startsOn ?? today)
  const [allDay, setAllDay] = useState(init.startTime ? false : !!event || init.kind === 'important_date' || init.kind === 'bill' || init.kind === 'trip')
  const [startTime, setStartTime] = useState(init.startTime ?? '')
  const [endTime, setEndTime] = useState(init.endTime ?? '')
  const [endsOn, setEndsOn] = useState(init.endsOn && init.endsOn !== init.startsOn ? init.endsOn : '')
  const [repeat, setRepeat] = useState<Repeat>(repeatOf(init.recurrence ?? null))
  const [amount, setAmount] = useState(init.amountCents != null ? centsToInput(init.amountCents) : '')
  const [location, setLocation] = useState(init.location ?? '')
  const [notes, setNotes] = useState(init.notes ?? '')
  const [more, setMore] = useState(!!(init.location || init.notes || (init.endsOn && init.endsOn !== init.startsOn)))
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')

  const custom = parseRRule(init.recurrence ?? null)
  const anchor = startsOn || today

  const pickKind = (k: EventKind) => {
    setKind(k)
    if (event) return
    // sugestões ao escolher o tipo (só num compromisso novo, e só se ainda não mexeu)
    if (k === 'important_date' || k === 'bill') setAllDay(true)
    if (k === 'important_date' && repeat === 'none') setRepeat('yearly')
    if (k === 'bill' && repeat === 'none') setRepeat('monthly')
  }

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setError('Dê um nome ao compromisso.')
    if (!startsOn) return setError('Escolha a data.')
    if (!allDay && !startTime) return setError('Escolha o horário ou marque "Dia inteiro".')
    let amountCents: number | null = null
    if (kind === 'bill' && amount.trim()) {
      amountCents = parseMoneyInput(amount)
      if (amountCents === null) return setError('Confira o valor.')
    }
    const recurrence = repeat === 'none' ? null : repeat === 'custom' ? (init.recurrence ?? null) : toRRule(ruleFor(repeat, anchor)!)
    const data: EventInput = {
      title,
      kind,
      startsOn,
      startTime: allDay ? null : startTime,
      endsOn: endsOn && endsOn > startsOn ? endsOn : startsOn,
      endTime: allDay || !endTime ? null : endTime,
      recurrence,
      amountCents,
      location,
      notes,
    }
    try {
      if (event) eventsStore.update(event.id, data)
      else eventsStore.add(data)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? (endTime && endTime < startTime && !endsOn ? 'O fim precisa ser depois do início.' : err.message) : 'Confira os dados.')
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <Field label="Título" value={title} maxLength={EVENT_LIMITS.title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="Ex.: Dentista, Reunião com a equipe" autoFocus={!event && !draft.title} required />

      <fieldset>
        <legend className="mb-2.5 text-lume-body font-medium">Tipo</legend>
        <div className="grid grid-cols-4 gap-1.5">
          {EVENT_KINDS.map((k) => {
            const Icon = kindIcon[k]
            const on = kind === k
            return (
              <button key={k} type="button" onClick={() => pickKind(k)} aria-pressed={on}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-[var(--lume-radius-sm)] px-1 text-[0.6875rem] font-medium leading-tight transition ${on ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
                <Icon className="size-4" style={on ? undefined : { color: listColorValue[kindColor[k]] }} aria-hidden />
                {kindLabel[k]}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="space-y-3">
        <div className="grid grid-cols-[1.4fr_1fr] items-end gap-3">
          <Field label="Data" type="date" value={startsOn} onChange={(e) => setStartsOn(e.target.value)} required />
          <label className="flex min-h-12 items-center gap-2.5 rounded-[var(--lume-radius-md)] border border-line bg-surface-2 px-3 text-lume-body">
            <input type="checkbox" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="size-[1.1rem] accent-[var(--accent)]" />
            Dia inteiro
          </label>
        </div>
        {!allDay ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Início" type="time" value={startTime} onChange={(e) => { setStartTime(e.target.value); setError('') }} />
            <Field label="Fim (opcional)" type="time" value={endTime} onChange={(e) => { setEndTime(e.target.value); setError('') }} disabled={!startTime} />
          </div>
        ) : null}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Datas rápidas">
          {([['Hoje', today], ['Amanhã', addDays(today, 1)], ['Próx. semana', addDays(today, 7)]] as const).map(([l, v]) => (
            <button key={l} type="button" onClick={() => setStartsOn(v)} aria-pressed={startsOn === v}
              className={`min-h-9 rounded-full px-3 text-lume-aux font-medium transition ${startsOn === v ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className={kind === 'bill' ? 'grid grid-cols-2 gap-3' : ''}>
        <SelectField label="Repetir" value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)}>
          <option value="none">Não repete</option>
          <option value="daily">Todo dia</option>
          <option value="weekdays">Dias úteis (seg–sex)</option>
          <option value="weekly">{everyDay(weekday(anchor))}</option>
          <option value="monthly">Todo mês, dia {Number(anchor.slice(8))}</option>
          <option value="yearly">Todo ano, {anchor.slice(8)}/{anchor.slice(5, 7)}</option>
          {custom && repeatOf(init.recurrence ?? null) === 'custom' ? <option value="custom">{describeRecurrence(custom, init.startsOn)}</option> : null}
        </SelectField>
        {kind === 'bill' ? <Field label="Valor (opcional)" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError('') }} placeholder="0,00" /> : null}
      </div>

      <div>
        <button type="button" onClick={() => setMore(!more)} aria-expanded={more}
          className="inline-flex min-h-10 items-center gap-1 text-lume-body font-medium text-accent-2 hover:text-fg">
          <ChevronDown className={`size-4 transition ${more ? 'rotate-180' : ''}`} aria-hidden /> Mais detalhes
        </button>
        {more ? (
          <div className="mt-2 space-y-3">
            <Field label={kind === 'trip' ? 'Volta (último dia)' : 'Termina em outro dia (opcional)'} type="date" value={endsOn} min={startsOn} onChange={(e) => setEndsOn(e.target.value)} />
            <Field label="Local" value={location} maxLength={EVENT_LIMITS.location} onChange={(e) => setLocation(e.target.value)} placeholder="Endereço, sala ou link" />
            <label className="block space-y-2.5">
              <span className="block text-lume-body font-medium">Observações</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={EVENT_LIMITS.notes} rows={3}
                className="block w-full resize-y rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
            </label>
          </div>
        ) : null}
      </div>

      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" className="w-full">{event ? 'Salvar' : 'Criar compromisso'}</LumeButton>
      {event ? (
        <LumeButton type="button" variant="link" className="mx-auto flex !text-[var(--lume-danger)]"
          onClick={() => (confirm || !event.recurrence ? (eventsStore.remove(event.id), onDone()) : setConfirm(true))}>
          <Trash2 className="size-4" aria-hidden /> {confirm ? 'Confirmar: apagar todas as repetições' : 'Excluir compromisso'}
        </LumeButton>
      ) : null}
    </form>
  )
}
