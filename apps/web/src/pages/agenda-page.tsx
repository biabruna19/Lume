import { CalendarClock } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { EventCard } from '@/features/agenda/event-card'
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
    <div className="space-y-6 pt-5 lg:pt-2">
      <PageHeader title="Agenda" subtitle="Compromissos, eventos e vencimentos." />
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
        <LumeSurface radius="lg" className="p-4 sm:p-5">
          <MonthCalendar month={month} selected={selected} onChangeMonth={setMonth} onSelectDay={selectDay} today={today} />
        </LumeSurface>
        <div className="space-y-6">
          <section className="space-y-3">
            <SectionTitle>{formatDayLabel(selected, today)}</SectionTitle>
            <EmptyState icon={CalendarClock} title="Sem compromissos" description="Eventos, tarefas com horário e vencimentos deste dia aparecem aqui." stage="Etapa 7" />
          </section>
          <EventCard subtitle="Nenhum evento agendado" />
        </div>
      </div>
    </div>
  )
}
