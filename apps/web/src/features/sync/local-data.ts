import { eventsStore } from '@/features/agenda/events-store'
import { accountsStore } from '@/features/finance/accounts-store'
import { categoryMemory } from '@/features/finance/category-memory'
import { shoppingStore } from '@/features/shopping/shopping-store'
import { loansStore } from '@/features/finance/loans-store'
import { budgetsStore } from '@/features/finance/plans-store'
import { recurringStore } from '@/features/finance/recurring-store'
import { goalsStore } from '@/features/goals/goals-store'
import { settingsStore } from '@/features/notifications/settings'
import { transactionsStore } from '@/features/finance/transactions-store'
import { habitsStore } from '@/features/planner/habits'
import { notesStore } from '@/features/planner/notes-store'
import { routinesStore } from '@/features/planner/routines'
import { tasksStore } from '@/features/planner/tasks-store'
import { STORAGE_KEY } from '@/features/preferences/preferences-storage'

import { aiConsent, chatStore } from '@/features/assistant/chat-store'
import { ignoredImports } from '@/features/banking/import-store'

import { resetScheduleSignature } from './notifications-sync'
import { reportsSent } from './reports-sent'

/** Remove deste aparelho os dados da conta (usado ao sair). */
export function clearLocalAccountData() {
  transactionsStore.clear()
  categoryMemory.clear()
  accountsStore.clear()
  reportsSent.clear()
  tasksStore.clear()
  habitsStore.clear()
  routinesStore.clear()
  notesStore.clear()
  eventsStore.clear()
  goalsStore.clear()
  budgetsStore.clear()
  recurringStore.clear()
  loansStore.clear()
  shoppingStore.clear()
  settingsStore.clear()
  resetScheduleSignature()
  chatStore.clear()
  aiConsent.set(null)
  ignoredImports.clear()
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // nada a limpar
  }
}
