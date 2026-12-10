import type { SupabaseClient } from '@supabase/supabase-js'

import { eventsStore } from '@/features/agenda/events-store'
import { accountsStore } from '@/features/finance/accounts-store'
import { categoryMemory } from '@/features/finance/category-memory'
import { shoppingStore } from '@/features/shopping/shopping-store'
import { loansStore } from '@/features/finance/loans-store'
import { budgetsStore } from '@/features/finance/plans-store'
import { recurringStore } from '@/features/finance/recurring-store'
import { transactionsStore } from '@/features/finance/transactions-store'
import { contributionsStore, goalsStore, projectsStore } from '@/features/goals/goals-store'
import { settingsStore } from '@/features/notifications/settings'
import { habitLogs, habitsStore } from '@/features/planner/habits'
import { notesStore } from '@/features/planner/notes-store'
import { routineLogs, routinesStore } from '@/features/planner/routines'
import { listsStore, tasksStore } from '@/features/planner/tasks-store'

import { syncAgenda } from './agenda-sync'
import { supabaseCloudApi, type CloudApi } from './cloud-api'
import { syncGoals } from './goals-sync'
import { syncNotificationSettings, syncSchedule } from './notifications-sync'
import { syncPlans } from './plans-sync'
import { syncPlanner, syncPlannerExtras } from './planner-sync'
import { reportsSent } from './reports-sent'
import { finishPaymentMethods, pushPaymentMethods, syncCategoryRules, syncMonthlyReports, syncTransactions } from './sync-engine'

/**
 * Tudo o que conversa com o servidor. Fica num módulo à parte, baixado logo depois
 * da primeira tela (o app abre mais rápido; sem conta, nem é baixado).
 */
export { reconcilePreferences, toCloudPreferences } from './sync-engine'
export const createApi = (sb: SupabaseClient, userId: string): CloudApi => supabaseCloudApi(sb, userId)

const goalStores = { projects: projectsStore, goals: goalsStore, contributions: contributionsStore }
const plannerExtras = { habits: habitsStore, habitLogs, routines: routinesStore, routineLogs, notes: notesStore }

/** Uma rodada completa de sincronização, na ordem das dependências. */
export async function syncAll(api: CloudApi) {
  await pushPaymentMethods(api, accountsStore)
  await syncTransactions(api, transactionsStore, accountsStore)
  await finishPaymentMethods(api, accountsStore)
  await syncCategoryRules(api, categoryMemory)
  // contas fixas: com a lista do banco em mãos, cria os lançamentos do mês que faltam
  await syncPlans(api, { budgets: budgetsStore, recurring: recurringStore, loans: loansStore, shopping: shoppingStore })
  recurringStore.generate()
  // metas e projetos antes das tarefas (que apontam para eles)
  await syncGoals(api, goalStores)
  await syncPlanner(api, { tasks: tasksStore, lists: listsStore })
  await syncPlannerExtras(api, plannerExtras)
  await syncAgenda(api, eventsStore)
  // histórico mensal: falhar aqui não atrapalha o resto
  await syncMonthlyReports(api, transactionsStore.list(), accountsStore.list(), reportsSent).catch(() => {})
  // avisos: preferências e a agenda dos próximos dias, já com os dados acima
  await syncNotificationSettings(api, settingsStore)
  const settings = settingsStore.get()
  // o cálculo dos avisos é baixado só quando a conta usa avisos no celular
  const rows = settings.delivery.push ? await import('@/features/notifications/schedule-now').then((m) => m.scheduleNow(settings)) : []
  await syncSchedule(api, rows, settings.delivery.push)
}
