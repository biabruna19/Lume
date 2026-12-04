import { Bell, CalendarCheck, CalendarDays, CreditCard, Flag, FolderKanban, Gift, ListChecks, Plane, Receipt, Stethoscope, Target, Users, type LucideIcon } from 'lucide-react'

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
  goal: Target,
  project_start: FolderKanban,
  project_end: Flag,
}
