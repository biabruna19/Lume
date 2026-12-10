import { useEffect, useMemo, useState } from 'react'

import { eventsStore } from '@/features/agenda/events-store'
import { useAgendaSources } from '@/features/agenda/use-agenda'
import { accountsStore } from '@/features/finance/accounts-store'
import type { Loan } from '@/features/finance/loan-math'
import type { ShoppingItem } from '@/features/shopping/shopping-store'
import { budgetsStore, useBudgets } from '@/features/finance/plans-store'
import { transactionsStore } from '@/features/finance/transactions-store'
import { contributionsStore, goalsStore, projectsStore, useContributions } from '@/features/goals/goals-store'
import { habitLogs, habitsStore, indexLogs, useHabitLogs, useHabits } from '@/features/planner/habits'
import { tasksStore } from '@/features/planner/tasks-store'

import type { NotifySources } from './notify-items'

/** Dívidas e empréstimos: o armazenamento é baixado depois (o app inicial fica menor). */
function useLazyShopping() {
  const [items, setItems] = useState<ShoppingItem[]>([])
  useEffect(() => {
    let off = () => {}
    let alive = true
    void import('@/features/shopping/shopping-store').then(({ shoppingStore }) => {
      if (!alive) return
      setItems(shoppingStore.list())
      off = shoppingStore.subscribe(() => setItems(shoppingStore.list()))
    })
    return () => {
      alive = false
      off()
    }
  }, [])
  return items
}

function useLazyLoans() {
  const [loans, setLoans] = useState<Loan[]>([])
  useEffect(() => {
    let off = () => {}
    let alive = true
    void import('@/features/finance/loans-store').then(({ loansStore }) => {
      if (!alive) return
      setLoans(loansStore.list())
      off = loansStore.subscribe(() => setLoans(loansStore.list()))
    })
    return () => {
      alive = false
      off()
    }
  }, [])
  return loans
}

/** Os dados atuais (fora do React), para a sincronização montar a agenda de avisos (dívidas: em schedule-now). */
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
  const loans = useLazyLoans()
  const shopping = useLazyShopping()
  return useMemo(
    () => ({ ...agenda, goals: agenda.goals ?? [], contributions, habits, habitIdx: indexLogs(logs), budgets, loans, shopping }),
    [agenda, contributions, habits, logs, budgets, loans, shopping],
  )
}
