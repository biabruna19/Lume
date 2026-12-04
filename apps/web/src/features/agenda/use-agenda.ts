import { useMemo } from 'react'

import { usePaymentMethods } from '@/features/finance/accounts-store'
import { useTransactions } from '@/features/finance/transactions-store'
import { useTasks } from '@/features/planner/tasks-store'

import { agendaByDay, type AgendaSources } from './agenda-items'
import { useEvents } from './events-store'

/** Tudo que alimenta a Agenda, já ligado aos stores (atualiza sozinho). */
export function useAgendaSources(): AgendaSources {
  const events = useEvents()
  const tasks = useTasks()
  const methods = usePaymentMethods()
  const txs = useTransactions()
  return useMemo(() => ({ events, tasks, methods, txs }), [events, tasks, methods, txs])
}

export function useAgendaRange(from: string, to: string, today: string) {
  const src = useAgendaSources()
  return useMemo(() => agendaByDay(src, from, to, today), [src, from, to, today])
}
