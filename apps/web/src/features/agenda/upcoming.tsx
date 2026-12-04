import { CalendarClock } from 'lucide-react'
import { useMemo, useState } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { dayOf } from '@/features/planner/days'

import { AgendaItemRow } from './agenda-item-row'
import { upcoming } from './agenda-items'
import { openNewEvent } from './event-editor-store'
import { useAgendaSources } from './use-agenda'

/** Início: o que vem nos próximos 7 dias (e contas vencidas ainda não pagas). */
export function UpcomingAgenda({ max = 4 }: { max?: number }) {
  const src = useAgendaSources()
  const [now] = useState(() => new Date())
  const today = dayOf(now)
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  // as tarefas de hoje já estão no "Meu Dia", logo acima
  const items = useMemo(() => upcoming(src, today, 7, time).filter((i) => !(i.source === 'task' && i.day === today)), [src, today, time])
  if (!items.length)
    return (
      <div className="space-y-2">
        <EmptyState icon={CalendarClock} title="Nada nos próximos 7 dias" description="Compromissos, tarefas com horário e vencimentos aparecem aqui." />
        <button type="button" onClick={() => openNewEvent({ startsOn: today })} className="mx-auto flex min-h-10 items-center text-lume-body font-medium text-accent-2 hover:text-fg">
          Novo compromisso
        </button>
      </div>
    )
  return (
    <ul className="space-y-2">
      {items.slice(0, max).map((it) => (
        <li key={it.key}><AgendaItemRow item={it} today={today} showDay /></li>
      ))}
      {items.length > max ? <li className="text-center text-lume-aux text-fg-3">e mais {items.length - max}</li> : null}
    </ul>
  )
}
