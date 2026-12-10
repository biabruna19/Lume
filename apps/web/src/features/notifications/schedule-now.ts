import { loansStore } from '@/features/finance/loans-store'
import { shoppingStore } from '@/features/shopping/shopping-store'

import { buildSchedule } from './schedule'
import type { NotificationSettings } from './settings'
import { currentSources } from './sources'

/** Agenda de avisos com os dados atuais (módulo separado: baixado sob demanda). */
export const scheduleNow = (settings: NotificationSettings, now = new Date()) => buildSchedule({ ...currentSources(), loans: loansStore.list(), shopping: shoppingStore.list() }, settings, now)
