import type { CSSProperties, ReactNode } from 'react'
import { useMemo, useState } from 'react'

import { dayOf } from '@/features/planner/days'

import { AgendaItemRow } from './agenda-item-row'
import { upcoming } from './agenda-items'
import { useAgendaSources } from './use-agenda'

/** Início: o que vem nos próximos 7 dias (e contas vencidas ainda não pagas). */
export function UpcomingAgenda({ max = 4, title, style }: { max?: number; title: ReactNode; style?: CSSProperties }) {
  const src = useAgendaSources()
  const [now] = useState(() => new Date())
  const today = dayOf(now)
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  // as tarefas de hoje já estão no "Meu Dia", logo acima
  const items = useMemo(() => upcoming(src, today, 7, time).filter((i) => !(i.source === 'task' && i.day === today)), [src, today, time])
  if (!items.length) return null
  return (
    <section className="animate-rise space-y-3" style={style}>
      {title}
    <ul className="space-y-2">
      {items.slice(0, max).map((it) => (
        <li key={it.key}><AgendaItemRow item={it} today={today} showDay /></li>
      ))}
      {items.length > max ? <li className="text-center text-lume-aux text-fg-3">e mais {items.length - max}</li> : null}
    </ul>
    </section>
  )
}
