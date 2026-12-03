import { CalendarClock } from 'lucide-react'
import { useState } from 'react'

import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { MonthCalendar } from '@/features/agenda/month-calendar'
import { formatDayLabel, startOfDay } from '@/lib/dates'

/**
 * Agenda (3ª tela da prancha). O calendário já funciona (meses, seleção de dia);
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
    <div className="space-y-5">
      <PageHeader title="Agenda" />
      <Card className="px-2">
        <MonthCalendar month={month} selected={selected} onChangeMonth={setMonth} onSelectDay={selectDay} today={today} />
      </Card>
      <section className="space-y-3">
        <SectionTitle>{formatDayLabel(selected, today)}</SectionTitle>
        <EmptyState
          icon={CalendarClock}
          title="Sem compromissos"
          description="Eventos, tarefas com horário e vencimentos deste dia aparecem aqui."
          stage="Etapa 7"
        />
      </section>
    </div>
  )
}
