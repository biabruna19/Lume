import { Bell, CalendarCheck, CalendarDays, CreditCard, Gift, ListChecks, Plane, Receipt, Stethoscope, Users, type LucideIcon } from 'lucide-react'

import type { AgendaItem } from './agenda-items'

export const kindIcon: Record<AgendaItem['kind'], LucideIcon> = {
  appointment: CalendarCheck,
  meeting: Users,
  trip: Plane,
  medical: Stethoscope,
  important_date: Gift,
  reminder: Bell,
  bill: Receipt,
  other: CalendarDays,
  task: ListChecks,
  statement: CreditCard,
}
