import { CalendarDays, Check, Clock, Pencil, Plus, Repeat, Undo2 } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { dayOf, type Day } from '@/features/planner/days'
import { shortDay } from '@/features/planner/parse-task'
import { describeRecurrence, parseRRule } from '@/features/planner/recurrence'
import { formatCents } from '@/lib/money'

import { openEvent } from './event-editor-store'
import { kindIcon } from './event-style'
import { eventsStore, kindLabel, type CalendarEvent } from './events-store'
import { parseEvent } from './parse-event'

/**
 * Criar compromisso escrevendo ("Dentista sexta 15h"). Mostra como o texto foi
 * entendido antes de salvar. Sem data no texto, usa `defaultDay` (o dia aberto na Agenda).
 */
export function QuickEvent({ defaultDay, autoFocus, label = 'Novo compromisso', onCreated }: { defaultDay?: Day; autoFocus?: boolean; label?: string; onCreated?: (e: CalendarEvent) => void }) {
  const id = useId()
  const [text, setText] = useState('')
  const [saved, setSaved] = useState<CalendarEvent | null>(null)
  const [today] = useState(() => dayOf(new Date()))
  const draft = parseEvent(text, { defaultDay })
  const rule = parseRRule(draft?.recurrence)
  const KindIcon = draft ? kindIcon[draft.kind] : CalendarDays

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    const ev = eventsStore.add({ ...draft, endsOn: draft.startsOn })
    setSaved(ev)
    setText('')
    onCreated?.(ev)
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor={id} className="text-lume-aux font-medium uppercase tracking-[0.08em] text-fg-2">{label}</label>
      <div className="flex items-center gap-2 rounded-[var(--lume-radius-md)] border border-[color-mix(in_oklab,var(--accent-mid)_35%,transparent)] bg-surface p-1.5 pl-4 shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_10%,transparent)] transition focus-within:border-accent-mid">
        <input id={id} value={text} autoFocus={autoFocus} autoComplete="off" enterKeyHint="done" maxLength={300}
          onChange={(e) => { setText(e.target.value); setSaved(null) }}
          placeholder='Ex.: "Dentista sexta 15h"'
          className="min-w-0 flex-1 bg-transparent text-lume-card text-fg placeholder:text-fg-3 focus:outline-none" />
        <button type="submit" aria-label="Adicionar compromisso" disabled={!draft}
          className="lume-grad-button grid size-10 shrink-0 place-items-center rounded-[0.8rem] text-white shadow-[var(--lume-shadow-glow)] transition active:scale-95 disabled:opacity-40 disabled:shadow-none">
          <Plus className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex min-h-8 flex-wrap items-center gap-1.5 text-lume-aux" aria-live="polite">
        {saved ? (
          <>
            <span className="inline-flex min-w-0 items-center gap-1 text-fg-2">
              <Check className="size-3.5 shrink-0 text-[var(--lume-chart-income)]" aria-hidden />
              <span className="truncate">Criado: <b className="font-medium text-fg">{saved.title}</b> · {shortDay(saved.startsOn, today)}{saved.startTime ? ` ${saved.startTime}` : ''}</span>
            </span>
            <button type="button" onClick={() => { eventsStore.remove(saved.id); setSaved(null) }} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-medium text-accent-2 hover:text-fg">
              <Undo2 className="size-3.5" aria-hidden /> Desfazer
            </button>
            <button type="button" onClick={() => openEvent(saved.id)} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-medium text-accent-2 hover:text-fg">
              <Pencil className="size-3.5" aria-hidden /> Detalhes
            </button>
          </>
        ) : draft ? (
          <>
            <Chip strong>{draft.title}</Chip>
            <Chip><KindIcon className="size-3.5" aria-hidden />{kindLabel[draft.kind]}</Chip>
            <Chip><CalendarDays className="size-3.5" aria-hidden />{shortDay(draft.startsOn, today)}</Chip>
            <Chip><Clock className="size-3.5" aria-hidden />{draft.startTime ? `${draft.startTime}${draft.endTime ? `–${draft.endTime}` : ''}` : 'Dia inteiro'}</Chip>
            {rule ? <Chip><Repeat className="size-3.5" aria-hidden />{describeRecurrence(rule, draft.startsOn)}</Chip> : null}
            {draft.amountCents ? <Chip>{formatCents(draft.amountCents)}</Chip> : null}
          </>
        ) : (
          <span className="text-fg-3">Escreva o compromisso e quando: "amanhã 9h às 10h", "dia 15", "toda segunda 19h", "conta de luz todo dia 10 R$ 180".</span>
        )}
      </div>
    </form>
  )
}

function Chip({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return (
    <span className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 ${strong ? 'min-w-0 border-line-strong bg-surface-2 font-medium text-fg' : 'border-line bg-surface-2 text-fg-2'}`}>
      {strong ? <span className="truncate">{children}</span> : children}
    </span>
  )
}
