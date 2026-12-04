import { GraduationCap, HeartPulse, Laptop, PiggyBank, Plane, Rocket, Target, Truck, type LucideIcon } from 'lucide-react'

import type { GoalIcon } from './goals-store'

/** Ícone e nome de cada tipo de meta (os exemplos da especificação). */
export const goalIcon: Record<GoalIcon, { icon: LucideIcon; label: string }> = {
  trip: { icon: Plane, label: 'Viagem' },
  purchase: { icon: Laptop, label: 'Compra' },
  emergency: { icon: PiggyBank, label: 'Reserva' },
  course: { icon: GraduationCap, label: 'Curso' },
  move: { icon: Truck, label: 'Mudança' },
  project: { icon: Rocket, label: 'Projeto' },
  health: { icon: HeartPulse, label: 'Saúde' },
  other: { icon: Target, label: 'Outra' },
}
