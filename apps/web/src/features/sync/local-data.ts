import { accountsStore } from '@/features/finance/accounts-store'
import { categoryMemory } from '@/features/finance/category-memory'
import { transactionsStore } from '@/features/finance/transactions-store'
import { tasksStore } from '@/features/planner/tasks-store'
import { STORAGE_KEY } from '@/features/preferences/preferences-storage'

import { reportsSent } from './reports-sent'

/** Remove deste aparelho os dados da conta (usado ao sair). */
export function clearLocalAccountData() {
  transactionsStore.clear()
  categoryMemory.clear()
  accountsStore.clear()
  reportsSent.clear()
  tasksStore.clear()
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // nada a limpar
  }
}
