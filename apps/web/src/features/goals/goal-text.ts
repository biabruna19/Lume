import { daysBetween, type Day } from '@/features/planner/days'
import { monthShort } from '@/lib/dates'
import { formatCents } from '@/lib/money'

import type { goalProgress } from './goal-math'
import type { Goal } from './goals-store'

/** "4 jun 2027" (o ano só aparece se não for o atual). */
export function dayText(day: Day, today: Day) {
  const d = `${Number(day.slice(8))} ${monthShort[Number(day.slice(5, 7)) - 1].toLowerCase()}`
  return day.slice(0, 4) === today.slice(0, 4) ? d : `${d} ${day.slice(0, 4)}`
}

/** Prazo com o quanto falta: "até 4 jun · 12 dias", "prazo passou há 3 dias". */
export function deadlineText(day: Day, today: Day) {
  const n = daysBetween(today, day)
  if (n < 0) return `prazo passou há ${-n} ${-n === 1 ? 'dia' : 'dias'}`
  if (n === 0) return 'prazo é hoje'
  return `até ${dayText(day, today)}${n <= 60 ? ` · ${n} ${n === 1 ? 'dia' : 'dias'}` : ''}`
}

/** Resumo do progresso em texto (financeira: valores; pessoal: etapas e tarefas). */
export function progressText(goal: Goal, p: ReturnType<typeof goalProgress>) {
  if (goal.kind === 'financial') return `${formatCents(p.savedCents ?? 0)} de ${formatCents(goal.targetCents ?? 0)}`
  if (!p.total) return goal.completedAt ? 'Concluída' : 'Adicione etapas ou tarefas'
  return `${p.done} de ${p.total} ${p.total === 1 ? 'item concluído' : 'itens concluídos'}`
}

