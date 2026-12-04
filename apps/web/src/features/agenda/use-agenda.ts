import { useMemo } from 'react'

import { usePaymentMethods } from '@/features/finance/accounts-store'
import { useTransactions } from '@/features/finance/transactions-store'
import { useGoals, useProjects } from '@/features/goals/goals-store'
import { useTasks } from '@/features/planner/tasks-store'

import { agendaByDay, type AgendaSources } from './agenda-items'
import { useEvents } from './events-store'

/** Tudo que alimenta a Agenda, já ligado aos stores (atualiza sozinho). */
export function useAgendaSources(): AgendaSources {
  const events = useEvents()
  const tasks = useTasks()
  const methods = usePaymentMethods()
  const txs = useTransactions()
  const goals = useGoals()
  const projects = useProjects()
  return useMemo(() => ({ events, tasks, methods, txs, goals, projects }), [events, tasks, methods, txs, goals, projects])
}

export function useAgendaRange(from: string, to: string, today: string) {
  const src = useAgendaSources()
  return useMemo(() => agendaByDay(src, from, to, today), [src, from, to, today])
}
