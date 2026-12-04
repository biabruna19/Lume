import { Target } from 'lucide-react'
import { useState } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { dayOf } from '@/features/planner/days'
import { useTasks } from '@/features/planner/tasks-store'

import { GoalCard } from './goal-cards'
import { openNewGoal } from './goal-editor-store'
import { isActive } from './goal-math'
import { useContributions, useGoals } from './goals-store'

/** Início: metas em andamento (as de prazo mais próximo primeiro). */
export function GoalsSummary({ max = 3 }: { max?: number }) {
  const goals = useGoals().filter(isActive)
  const contributions = useContributions()
  const tasks = useTasks()
  const [today] = useState(() => dayOf(new Date()))
  if (!goals.length)
    return (
      <div className="space-y-2">
        <EmptyState icon={Target} title="Nenhuma meta em andamento" description="Crie um objetivo e acompanhe quanto falta e quanto guardar por mês." />
        <button type="button" onClick={() => openNewGoal()} className="mx-auto flex min-h-10 items-center text-lume-body font-medium text-accent-2 hover:text-fg">
          Nova meta
        </button>
      </div>
    )
  return (
    <div className="space-y-2.5">
      {goals.slice(0, max).map((g) => <GoalCard key={g.id} goal={g} contributions={contributions} tasks={tasks} today={today} />)}
      {goals.length > max ? <p className="text-center text-lume-aux text-fg-3">e mais {goals.length - max}</p> : null}
    </div>
  )
}
