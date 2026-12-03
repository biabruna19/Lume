import { CalendarClock, CalendarHeart } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { MonthCalendar } from '@/features/agenda/month-calendar'
import { formatDayLabel, startOfDay } from '@/lib/dates'

/**
 * Agenda (prancha). O calendário já funciona (meses, seleção de dia);
 * os compromissos virão do banco na Etapa 7.
 */
export function AgendaPage() {
  const [today] = useState(() => startOfDay(new Date()))
  const [selected, setSelected] = useState(today)
  const [month, setMonth] = useState(() => new Date(selected.getFullYear(), selected.getMonth(), 1))

  const selectDay = (day: Date) => {
    setSelected(day)
    if (day.getMonth() !== month.getMonth() || day.getFullYear() !== month.getFullYear()) {
      setMonth(new Date(day.getFullYear(), day.getMonth(), 1))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Agenda" />
      <MonthCalendar month={month} selected={selected} onChangeMonth={setMonth} onSelectDay={selectDay} today={today} />
      <section className="space-y-3">
        <SectionTitle>{formatDayLabel(selected, today)}</SectionTitle>
        <EmptyState
          icon={CalendarClock}
          title="Sem compromissos"
          description="Eventos, tarefas com horário e vencimentos deste dia aparecem aqui."
          stage="Etapa 7"
        />
      </section>
      <section
        className="relative overflow-hidden rounded-[1.4rem] p-5 text-white"
        style={{
          background:
            'radial-gradient(110% 100% at 100% 0%, color-mix(in oklab, var(--accent-3) 55%, transparent), transparent 60%), linear-gradient(125deg, color-mix(in oklab, var(--grad-from, var(--accent)) 45%, #12051f), color-mix(in oklab, var(--grad-from, var(--accent)) 75%, #1a0630))',
        }}>
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-[0.9rem] bg-white/15">
            <CalendarHeart className="size-6" strokeWidth={1.8} aria-hidden />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold">Próximos eventos</h2>
            <p className="text-sm text-white/75">Nenhum evento agendado.</p>
          </div>
        </div>
      </section>
    </div>
  )
}
