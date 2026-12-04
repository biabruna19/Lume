import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { eventsStore } from '@/features/agenda/events-store'
import { useAuth } from '@/features/auth/use-auth'
import { accountsStore } from '@/features/finance/accounts-store'
import { categoryMemory } from '@/features/finance/category-memory'
import { contributionsStore, goalsStore, projectsStore } from '@/features/goals/goals-store'
import { transactionsStore } from '@/features/finance/transactions-store'
import { habitLogs, habitsStore } from '@/features/planner/habits'
import { notesStore } from '@/features/planner/notes-store'
import { routineLogs, routinesStore } from '@/features/planner/routines'
import { listsStore, tasksStore } from '@/features/planner/tasks-store'
import { usePreferences } from '@/features/preferences/use-preferences'
import { supabase } from '@/lib/supabase'

import { supabaseCloudApi, type CloudApi } from './cloud-api'
import { syncAgenda } from './agenda-sync'
import { syncGoals } from './goals-sync'
import { syncPlanner, syncPlannerExtras } from './planner-sync'
import { reportsSent } from './reports-sent'
import { finishPaymentMethods, pushPaymentMethods, reconcilePreferences, syncCategoryRules, syncMonthlyReports, syncTransactions, toCloudPreferences } from './sync-engine'
import { CloudSyncContext, type CloudSyncStatus } from './use-cloud-sync'

const goalStores = { projects: projectsStore, goals: goalsStore, contributions: contributionsStore }
const plannerExtras = { habits: habitsStore, habitLogs, routines: routinesStore, routineLogs, notes: notesStore }

/**
 * Liga os dados deste aparelho à conta:
 * 1. ao entrar, acerta as preferências (banco ↔ aparelho);
 * 2. envia contas, cartões e a fila de lançamentos e baixa os do banco;
 *    depois metas e projetos, o Planner (tarefas, listas, hábitos, rotinas e notas), a Agenda e o retrato dos meses fechados (histórico);
 * 3. depois, a cada mudança (ou ao voltar a ter internet), sincroniza de novo.
 */
export function CloudSync({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const { preferences, update } = usePreferences()
  const userId = session?.user.id ?? null
  const api = useMemo<CloudApi | null>(() => (supabase && userId ? supabaseCloudApi(supabase, userId) : null), [userId])

  const [status, setStatus] = useState<CloudSyncStatus>(api ? 'starting' : 'off')
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null)
  const [prefsReady, setPrefsReady] = useState(false)
  const running = useRef<Promise<void> | null>(null)
  const again = useRef(false)

  const runSync = useCallback(async () => {
    if (!api) return
    if (running.current) {
      again.current = true
      return running.current
    }
    if (!navigator.onLine) return setStatus('offline')
    setStatus((s) => (s === 'starting' ? s : 'syncing'))
    running.current = (async () => {
      try {
        do {
          again.current = false
          await pushPaymentMethods(api, accountsStore)
          await syncTransactions(api, transactionsStore, accountsStore)
          await finishPaymentMethods(api, accountsStore)
          await syncCategoryRules(api, categoryMemory)
          // metas e projetos antes das tarefas (que apontam para eles)
          await syncGoals(api, goalStores)
          await syncPlanner(api, { tasks: tasksStore, lists: listsStore })
          await syncPlannerExtras(api, plannerExtras)
          await syncAgenda(api, eventsStore)
          // histórico mensal: falhar aqui não atrapalha o resto
          await syncMonthlyReports(api, transactionsStore.list(), accountsStore.list(), reportsSent).catch(() => {})
        } while (again.current)
        setStatus('synced')
        setLastSyncedAt(new Date())
      } catch {
        setStatus(navigator.onLine ? 'error' : 'offline')
      } finally {
        running.current = null
      }
    })()
    return running.current
  }, [api])

  // ao trocar de conta: começa do zero
  const [prevApi, setPrevApi] = useState(api)
  if (prevApi !== api) {
    setPrevApi(api)
    setPrefsReady(false)
    setStatus(api ? 'starting' : 'off')
  }

  // 1. preferências ao entrar
  const lastSent = useRef<string | null>(null)
  const prefsAtLogin = useRef(preferences)
  useEffect(() => {
    prefsAtLogin.current = preferences
  }, [preferences])
  useEffect(() => {
    if (!api) return
    let alive = true
    lastSent.current = null
    reconcilePreferences(api, prefsAtLogin.current)
      .then((patch) => alive && patch && update(patch))
      .catch(() => {})
      .finally(() => alive && setPrefsReady(true))
    return () => {
      alive = false
    }
  }, [api, update])

  // 2 e 3. lançamentos, contas e Planner
  useEffect(() => {
    if (!api) return
    let timer: ReturnType<typeof setTimeout> | undefined = setTimeout(() => void runSync(), 0)
    const onChange = () => {
      if (!transactionsStore.pending().length && !transactionsStore.pendingDeletes().length) return
      clearTimeout(timer)
      timer = setTimeout(() => void runSync(), 600)
    }
    const unsubscribe = transactionsStore.subscribe(onChange)
    const onLearn = () => {
      if (!Object.keys(categoryMemory.pending()).length) return
      clearTimeout(timer)
      timer = setTimeout(() => void runSync(), 600)
    }
    const unsubscribeRules = categoryMemory.subscribe(onLearn)
    const onMethods = () => {
      if (!accountsStore.pending().length && !accountsStore.pendingDeletes().length) return
      clearTimeout(timer)
      timer = setTimeout(() => void runSync(), 600)
    }
    const unsubscribeMethods = accountsStore.subscribe(onMethods)
    const onPlanner = () => {
      if (!tasksStore.pending().length && !tasksStore.pendingDeletes().length && !listsStore.pending().length && !listsStore.pendingDeletes().length) return
      clearTimeout(timer)
      timer = setTimeout(() => void runSync(), 600)
    }
    const unsubscribeTasks = tasksStore.subscribe(onPlanner)
    const unsubscribeLists = listsStore.subscribe(onPlanner)
    const onExtras = () => {
      const e = plannerExtras
      if (![e.habits, e.routines, e.notes].some((x) => x.pending().length || x.pendingDeletes().length) && !e.habitLogs.pending().length && !e.routineLogs.pending().length) return
      clearTimeout(timer)
      timer = setTimeout(() => void runSync(), 600)
    }
    const unsubscribeExtras = [habitsStore, habitLogs, routinesStore, routineLogs, notesStore].map((x) => x.subscribe(onExtras))
    const onEvents = () => {
      if (!eventsStore.pending().length && !eventsStore.pendingDeletes().length) return
      clearTimeout(timer)
      timer = setTimeout(() => void runSync(), 600)
    }
    const unsubscribeEvents = eventsStore.subscribe(onEvents)
    const onGoals = () => {
      if (!Object.values(goalStores).some((x) => x.pending().length || x.pendingDeletes().length)) return
      clearTimeout(timer)
      timer = setTimeout(() => void runSync(), 600)
    }
    const unsubscribeGoals = Object.values(goalStores).map((x) => x.subscribe(onGoals))
    const onOnline = () => void runSync()
    window.addEventListener('online', onOnline)
    return () => {
      clearTimeout(timer)
      unsubscribe()
      unsubscribeRules()
      unsubscribeMethods()
      unsubscribeTasks()
      unsubscribeLists()
      unsubscribeExtras.forEach((u) => u())
      unsubscribeEvents()
      unsubscribeGoals.forEach((u) => u())
      window.removeEventListener('online', onOnline)
    }
  }, [api, runSync])

  // preferências alteradas depois de entrar vão para a conta
  useEffect(() => {
    if (!api || !prefsReady) return
    const payload = toCloudPreferences(preferences)
    const key = JSON.stringify(payload)
    if (lastSent.current === null) {
      lastSent.current = key
      return
    }
    if (key === lastSent.current) return
    const t = setTimeout(() => {
      lastSent.current = key
      api.savePreferences(payload).catch(() => {
        lastSent.current = null
      })
    }, 500)
    return () => clearTimeout(t)
  }, [api, prefsReady, preferences])

  const value = useMemo(
    () => ({ status: api && !prefsReady ? ('starting' as const) : status, lastSyncedAt, syncNow: () => void runSync() }),
    [api, prefsReady, status, lastSyncedAt, runSync],
  )
  return <CloudSyncContext.Provider value={value}>{children}</CloudSyncContext.Provider>
}
