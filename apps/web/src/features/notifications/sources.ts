import { useMemo } from 'react'

import { eventsStore } from '@/features/agenda/events-store'
import { useAgendaSources } from '@/features/agenda/use-agenda'
import { accountsStore } from '@/features/finance/accounts-store'
import { budgetsStore, useBudgets } from '@/features/finance/plans-store'
import { transactionsStore } from '@/features/finance/transactions-store'
import { contributionsStore, goalsStore, projectsStore, useContributions } from '@/features/goals/goals-store'
import { habitLogs, habitsStore, indexLogs, useHabitLogs, useHabits } from '@/features/planner/habits'
import { tasksStore } from '@/features/planner/tasks-store'

import type { NotifySources } from './notify-items'

/** Os dados atuais (fora do React), para a sincronização montar a agenda de avisos. */
export function currentSources(): NotifySources {
  return {
    events: eventsStore.list(),
    tasks: tasksStore.list(),
    methods: accountsStore.list(),
    txs: transactionsStore.list(),
    goals: goalsStore.list(),
    projects: projectsStore.list(),
    contributions: contributionsStore.list(),
    habits: habitsStore.list(),
    habitIdx: indexLogs(habitLogs.list()),
    budgets: budgetsStore.list(),
  }
}

/** Os mesmos dados, ligados aos stores (a central de avisos atualiza sozinha). */
export function useNotifySources(): NotifySources {
  const agenda = useAgendaSources()
  const contributions = useContributions()
  const habits = useHabits()
  const logs = useHabitLogs()
  const budgets = useBudgets()
  return useMemo(
    () => ({ ...agenda, goals: agenda.goals ?? [], contributions, habits, habitIdx: indexLogs(logs), budgets }),
    [agenda, contributions, habits, logs, budgets],
  )
}
