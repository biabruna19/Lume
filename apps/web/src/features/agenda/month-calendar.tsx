import { ChevronLeft, ChevronRight } from 'lucide-react'

import { addMonths, buildMonthGrid, isSameDay, monthNames, weekdayInitials, weekdayNames } from '@/lib/dates'

type Props = {
  month: Date
  selected: Date
  onChangeMonth: (month: Date) => void
  onSelectDay: (day: Date) => void
  /** Passado pela página para manter o render puro. */
  today: Date
}

/** Calendário mensal (dom–sáb). Dia selecionado preenchido na cor do tema; hoje com contorno. */
export function MonthCalendar({ month, selected, onChangeMonth, onSelectDay, today }: Props) {
  const weeks = buildMonthGrid(month)
  return (
    <section aria-label="Calendário">
      <div className="mb-4 flex items-center justify-between">
        <button type="button" aria-label="Mês anterior" onClick={() => onChangeMonth(addMonths(month, -1))}
          className="inline-flex size-10 items-center justify-center rounded-full text-fg-2 hover:bg-surface-2 active:scale-90">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <h2 aria-live="polite" className="rounded-full bg-surface px-5 py-2 text-center font-display text-base font-semibold">
          {monthNames[month.getMonth()]} <span className="font-normal text-fg-2">{month.getFullYear()}</span>
        </h2>
        <button type="button" aria-label="Próximo mês" onClick={() => onChangeMonth(addMonths(month, 1))}
          className="inline-flex size-10 items-center justify-center rounded-full text-fg-2 hover:bg-surface-2 active:scale-90">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      <div role="grid" className="grid grid-cols-7 gap-y-1 text-center">
        {weekdayInitials.map((d, i) => (
          <div key={i} role="columnheader" aria-label={weekdayNames[i]} className="pb-1 text-xs font-medium text-fg-3">
            {d}
          </div>
        ))}
        {weeks.flat().map(({ date, inMonth }) => {
          const isSelected = isSameDay(date, selected)
          const isToday = isSameDay(date, today)
          return (
            <div key={date.toISOString()} role="gridcell" className="flex justify-center">
              <button
                type="button"
                onClick={() => onSelectDay(date)}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                aria-label={`${weekdayNames[date.getDay()]}, ${date.getDate()} de ${monthNames[date.getMonth()]}`}
                className={`inline-flex size-10 items-center justify-center rounded-[0.8rem] text-sm font-medium transition ${
                  isSelected
                    ? 'bg-accent-2 text-bg font-semibold shadow-[0_4px_16px_-4px_var(--accent)]'
                    : isToday
                      ? 'text-accent-2 ring-1 ring-accent-2/60'
                      : inMonth
                        ? 'text-fg hover:bg-surface-2'
                        : 'text-fg-3'
                }`}>
                {date.getDate()}
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
