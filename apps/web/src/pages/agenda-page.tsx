import { CalendarClock, ChevronLeft, ChevronRight, ListTodo, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { AgendaItemRow } from '@/features/agenda/agenda-item-row'
import { pendingCount, type AgendaItem } from '@/features/agenda/agenda-items'
import { openNewEvent } from '@/features/agenda/event-editor-store'
import { MonthCalendar } from '@/features/agenda/month-calendar'
import { QuickEvent } from '@/features/agenda/quick-event'
import { useAgendaRange } from '@/features/agenda/use-agenda'
import { addDays, dayOf, isDay, toDate, weekStart, type Day } from '@/features/planner/days'
import { useTasks } from '@/features/planner/tasks-store'
import { isDone } from '@/features/planner/views'
import { formatDayLabel, monthShort } from '@/lib/dates'

const VIEWS = { dia: 'Dia', semana: 'Semana', mes: 'Mês' } as const
type View = keyof typeof VIEWS

const fmt = (d: Day) => `${Number(d.slice(8))} ${monthShort[Number(d.slice(5, 7)) - 1].toLowerCase()}`

/**
 * Agenda: compromissos do LUME + tarefas com horário + vencimentos das faturas,
 * em visões de dia, semana e mês. Nada é copiado: cada item continua sendo
 * editado no seu lugar (compromisso aqui, tarefa no Planner, fatura no cartão).
 */
export function AgendaPage() {
  const [params, setParams] = useSearchParams()
  const view: View = (params.get('ver') as View) in VIEWS ? (params.get('ver') as View) : 'mes'
  const [today] = useState(() => dayOf(new Date()))
  const selected: Day = isDay(params.get('dia')) ? params.get('dia')! : today

  const set = (patch: Record<string, string | null>) =>
    setParams((p) => {
      const next = new URLSearchParams(p)
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      return next
    }, { replace: true })
  const select = (d: Day) => set({ dia: d === today ? null : d })

  return (
    <div className="space-y-5">
      <PageHeader title="Agenda"
        action={
          <button type="button" onClick={() => openNewEvent({ startsOn: selected })}
            className="lume-grad-button inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-4 text-lume-body font-medium text-white shadow-[var(--lume-shadow-glow)]">
            <Plus className="size-4" aria-hidden /> Novo
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr] lg:gap-10">
        <div className="space-y-5">
          <QuickEvent key={selected} defaultDay={selected} />
          <div role="tablist" aria-label="Visualização" className="grid grid-cols-3 gap-1 rounded-full border border-line bg-surface p-1">
            {(Object.keys(VIEWS) as View[]).map((v) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} onClick={() => set({ ver: v === 'mes' ? null : v })}
                className={`min-h-10 rounded-full text-lume-body font-medium transition ${view === v ? 'bg-accent text-on-accent shadow-[var(--lume-shadow-glow)]' : 'text-fg-2 hover:text-fg'}`}>
                {VIEWS[v]}
              </button>
            ))}
          </div>
          {view === 'mes' ? <MonthView key={selected.slice(0, 7)} selected={selected} today={today} onSelect={select} /> : null}
          {view === 'semana' ? <WeekView selected={selected} today={today} onSelect={select} /> : null}
        </div>
        <div className={view === 'semana' ? 'hidden lg:block' : ''}>
          <DayView selected={selected} today={today} onSelect={select} nav={view === 'dia'} />
        </div>
      </div>
    </div>
  )
}

/** Mês: calendário com um ponto nos dias com algo pendente. */
function MonthView({ selected, today, onSelect }: { selected: Day; today: Day; onSelect: (d: Day) => void }) {
  const [month, setMonth] = useState(() => toDate(`${selected.slice(0, 8)}01`))
  const first = dayOf(month)
  const last = dayOf(new Date(month.getFullYear(), month.getMonth() + 1, 0))
  const map = useAgendaRange(first, last, today)
  const pick = (d: Date) => {
    const day = dayOf(d)
    if (day.slice(0, 7) !== first.slice(0, 7)) setMonth(new Date(d.getFullYear(), d.getMonth(), 1))
    onSelect(day)
  }
  return (
    <LumeSurface radius="lg" className="p-4 sm:p-5">
      <MonthCalendar month={month} selected={toDate(selected)} today={toDate(today)} onChangeMonth={setMonth} onSelectDay={pick}
        marks={(d) => pendingCount(map.get(dayOf(d)))} />
    </LumeSurface>
  )
}

/** Semana (dom–sáb): cada dia com seus itens; tocar no dia abre a visão do dia. */
function WeekView({ selected, today, onSelect }: { selected: Day; today: Day; onSelect: (d: Day) => void }) {
  const start = weekStart(selected)
  const end = addDays(start, 6)
  const map = useAgendaRange(start, end, today)
  const total = [...map.values()].reduce((n, l) => n + l.length, 0)
  return (
    <section className="space-y-4" aria-label="Semana">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Semana anterior" onClick={() => onSelect(addDays(selected, -7))}
          className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2"><ChevronLeft className="size-5" aria-hidden /></button>
        <h2 className="text-lume-card font-semibold" aria-live="polite">{fmt(start)} – {fmt(end)}</h2>
        <button type="button" aria-label="Próxima semana" onClick={() => onSelect(addDays(selected, 7))}
          className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2"><ChevronRight className="size-5" aria-hidden /></button>
      </div>
      {!total ? <p className="text-center text-lume-body text-fg-3">Semana livre. Escreva um compromisso acima para começar.</p> : null}
      {[...map.values()].some((l) => l.some((it) => it.source === 'task')) ? <KindLegend /> : null}
      {[...map].map(([day, items]) => (
        <div key={day} className="space-y-2">
          <button type="button" onClick={() => onSelect(day)} aria-pressed={day === selected}
            className={`flex w-full items-baseline justify-between text-left text-lume-body font-medium ${day === today ? 'text-accent-2' : 'text-fg-2'}`}>
            <span>{formatDayLabel(toDate(day), toDate(today))}</span>
            {items.length ? null : <span className="text-lume-aux font-normal text-fg-3">Livre</span>}
          </button>
          {items.length ? <ItemList items={items} today={today} /> : null}
        </div>
      ))}
    </section>
  )
}

/** Dia: itens em ordem (dia inteiro primeiro) e as tarefas sem horário do dia. */
function DayView({ selected, today, onSelect, nav }: { selected: Day; today: Day; onSelect: (d: Day) => void; nav: boolean }) {
  const map = useAgendaRange(selected, selected, today)
  const items = map.get(selected) ?? []
  const untimed = useTasks().filter((t) => t.dueOn === selected && !t.dueTime && !isDone(t)).length
  const label = formatDayLabel(toDate(selected), toDate(today))
  return (
    <section className="space-y-3" aria-label={label}>
      {nav ? (
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Dia anterior" onClick={() => onSelect(addDays(selected, -1))}
            className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2"><ChevronLeft className="size-5" aria-hidden /></button>
          <h2 className="text-lume-section font-semibold" aria-live="polite">{label}</h2>
          <button type="button" aria-label="Próximo dia" onClick={() => onSelect(addDays(selected, 1))}
            className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2"><ChevronRight className="size-5" aria-hidden /></button>
        </div>
      ) : (
        <SectionTitle>{label}</SectionTitle>
      )}
      {items.some((it) => it.source === 'task') ? <KindLegend /> : null}
      {items.length ? (
        <ItemList items={items} today={today} />
      ) : (
        <EmptyState icon={CalendarClock} title="Nada marcado" description="Compromissos, tarefas com horário, vencimentos e prazos deste dia aparecem aqui." />
      )}
      {untimed ? (
        <Link to={selected === today ? '/planner' : '/planner?ver=semana'} className="flex min-h-11 items-center gap-2 rounded-[var(--lume-radius-md)] border border-dashed border-line px-4 text-lume-body text-fg-2 hover:text-fg">
          <ListTodo className="size-4 text-accent-2" aria-hidden />
          <span className="flex-1">{untimed} {untimed === 1 ? 'tarefa sem horário' : 'tarefas sem horário'} neste dia</span>
          <ChevronRight className="size-4 text-fg-3" aria-hidden />
        </Link>
      ) : null}
    </section>
  )
}

/** Legenda curta: aparece quando há tarefas junto com os compromissos. */
function KindLegend() {
  return (
    <div className="grid gap-1.5 text-lume-aux text-fg-3 sm:grid-cols-2" aria-label="Legenda">
      <span className="flex items-center gap-2"><span className="h-4 w-6 shrink-0 rounded-[0.35rem] border border-line bg-surface" aria-hidden /><span><b className="font-medium text-fg-2">Compromisso</b>: hora marcada, como consulta ou reunião.</span></span>
      <span className="flex items-center gap-2"><span className="h-4 w-6 shrink-0 rounded-[0.35rem] border border-dashed border-line-strong" aria-hidden /><span><b className="font-medium text-fg-2">Tarefa</b>: algo para fazer, vem do Planner.</span></span>
    </div>
  )
}

function ItemList({ items, today }: { items: AgendaItem[]; today: Day }) {
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.key}><AgendaItemRow item={it} today={today} /></li>
      ))}
    </ul>
  )
}
