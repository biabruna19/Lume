import { ChevronLeft, ChevronRight } from 'lucide-react'

import { addMonths, buildMonthGrid, isSameDay, monthNames, weekdayInitials, weekdayNames } from '@/lib/dates'

type Props = {
  month: Date
  selected: Date
  onChangeMonth: (month: Date) => void
  onSelectDay: (day: Date) => void
  /** Passado pela página para manter o render puro. */
  today: Date
  /** Quantos itens há no dia (mostra um ponto). */
  marks?: (date: Date) => number
}

/** Calendário mensal (dom–sáb). Dia selecionado preenchido na cor do tema; hoje com contorno. */
export function MonthCalendar({ month, selected, onChangeMonth, onSelectDay, today, marks }: Props) {
  const weeks = buildMonthGrid(month)
  return (
    <section aria-label="Calendário">
      <div className="mb-4 flex items-center justify-between">
        <button type="button" aria-label="Mês anterior" onClick={() => onChangeMonth(addMonths(month, -1))}
          className="inline-flex size-10 items-center justify-center rounded-full text-fg-2 hover:bg-surface-2 active:scale-90">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <h2 aria-live="polite" className="rounded-full border border-line bg-surface px-5 py-2 text-center text-lume-card font-semibold">
          {monthNames[month.getMonth()]} <span className="font-normal text-fg-2">{month.getFullYear()}</span>
        </h2>
        <button type="button" aria-label="Próximo mês" onClick={() => onChangeMonth(addMonths(month, 1))}
          className="inline-flex size-10 items-center justify-center rounded-full text-fg-2 hover:bg-surface-2 active:scale-90">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      <div role="grid" className="grid grid-cols-7 gap-y-1 text-center">
        {/* linhas com display: contents: a grade visual continua de 7 colunas */}
        <div role="row" className="contents">
          {weekdayInitials.map((d, i) => (
            <div key={i} role="columnheader" aria-label={weekdayNames[i]} className="pb-1 text-lume-aux font-medium text-fg-3">
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week, w) => (
        <div key={w} role="row" className="contents">
        {week.map(({ date, inMonth }) => {
          const isSelected = isSameDay(date, selected)
          const isToday = isSameDay(date, today)
          const count = inMonth && marks ? marks(date) : 0
          return (
            <div key={date.toISOString()} role="gridcell" className="flex justify-center">
              <button
                type="button"
                onClick={() => onSelectDay(date)}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                aria-label={`${weekdayNames[date.getDay()]}, ${date.getDate()} de ${monthNames[date.getMonth()]}${count ? `, ${count} ${count === 1 ? 'pendente' : 'pendentes'}` : ''}`}
                className={`relative inline-flex size-10 items-center justify-center rounded-[var(--lume-radius-sm)] text-lume-body font-medium transition ${
                  isSelected
                    ? 'bg-accent text-on-accent font-semibold shadow-[var(--lume-shadow-glow)]'
                    : isToday
                      ? 'text-accent-2 ring-1 ring-accent-mid/60'
                      : inMonth
                        ? 'text-fg hover:bg-surface-2'
                        : 'text-fg-3'
                }`}>
                {date.getDate()}
                {count ? <span aria-hidden className={`absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full ${isSelected ? 'bg-on-accent' : 'bg-accent-mid'}`} /> : null}
              </button>
            </div>
          )
        })}
        </div>
        ))}
      </div>
    </section>
  )
}
