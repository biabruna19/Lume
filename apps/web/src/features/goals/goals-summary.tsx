import type { CSSProperties, ReactNode } from 'react'
import { useState } from 'react'

import { dayOf } from '@/features/planner/days'
import { useTasks } from '@/features/planner/tasks-store'

import { GoalCard } from './goal-cards'
import { isActive } from './goal-math'
import { useContributions, useGoals } from './goals-store'

/** Início: metas em andamento (as de prazo mais próximo primeiro). */
export function GoalsSummary({ max = 3, title, style }: { max?: number; title: ReactNode; style?: CSSProperties }) {
  const goals = useGoals().filter(isActive)
  const contributions = useContributions()
  const tasks = useTasks()
  const [today] = useState(() => dayOf(new Date()))
  if (!goals.length) return null
  return (
    <section className="animate-rise space-y-3" style={style}>
      {title}
    <div className="space-y-2.5">
      {goals.slice(0, max).map((g) => <GoalCard key={g.id} goal={g} contributions={contributions} tasks={tasks} today={today} />)}
      {goals.length > max ? <p className="text-center text-lume-aux text-fg-3">e mais {goals.length - max}</p> : null}
    </div>
    </section>
  )
}
