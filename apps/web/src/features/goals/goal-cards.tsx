import { CalendarDays, Check, FolderKanban, Wallet } from 'lucide-react'
import { Link } from 'react-router'

import { LumeSurface } from '@/components/visual/LumeSurface'
import type { Day } from '@/features/planner/days'
import { listColorValue } from '@/features/planner/task-style'
import type { Task } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

import { goalProgress, projectProgress } from './goal-math'
import { deadlineText, progressText } from './goal-text'
import { goalIcon } from './goal-style'
import type { Contribution, Goal, Project } from './goals-store'

export function ProgressBar({ pct, color, label }: { pct: number; color: string; label: string }) {
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label} className="h-2 overflow-hidden rounded-full bg-surface-2">
      <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(pct, pct ? 3 : 0)}%`, background: color }} />
    </div>
  )
}

export function GoalCard({ goal, contributions, tasks, today }: { goal: Goal; contributions: Contribution[]; tasks: Task[]; today: Day }) {
  const p = goalProgress(goal, contributions, tasks)
  const color = listColorValue[goal.color]
  const { icon: Icon, label } = goalIcon[goal.icon]
  const late = goal.targetOn && goal.targetOn < today && !p.reached
  return (
    <Link to={`/metas/${goal.id}`} aria-label={`Abrir ${goal.name}`} className="block">
      <LumeSurface radius="md" className="space-y-3 px-4 py-3.5 transition hover:border-line-strong">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[0.8rem]" style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color }}>
            {p.reached ? <Check className="size-5" strokeWidth={2.5} aria-hidden /> : <Icon className="size-5" aria-hidden />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lume-card font-medium">{goal.name}</span>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-lume-aux text-fg-3">
              <span>{goal.kind === 'financial' ? 'Financeira' : label}</span>
              {goal.targetOn && !goal.completedAt ? (
                <span className={`inline-flex items-center gap-0.5 ${late ? 'font-medium text-[var(--lume-coral)]' : ''}`}><CalendarDays className="size-3" aria-hidden />{deadlineText(goal.targetOn, today)}</span>
              ) : null}
              {goal.completedAt ? <span className="font-medium text-[var(--lume-chart-income)]">Concluída</span> : null}
            </span>
          </span>
          <span className="text-lume-section font-semibold tabular-nums">{p.pct}%</span>
        </div>
        <ProgressBar pct={p.pct} color={color} label={`Progresso de ${goal.name}`} />
        <p className="text-lume-aux tabular-nums text-fg-2">{progressText(goal, p)}</p>
      </LumeSurface>
    </Link>
  )
}

export function ProjectCard({ project, tasks, today }: { project: Project; tasks: Task[]; today: Day }) {
  const p = projectProgress(project, tasks)
  const color = listColorValue[project.color]
  const late = project.endsOn && project.endsOn < today && !project.completedAt
  return (
    <Link to={`/metas/projetos/${project.id}`} aria-label={`Abrir ${project.name}`} className="block">
      <LumeSurface radius="md" className="space-y-3 px-4 py-3.5 transition hover:border-line-strong">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[0.8rem]" style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color }}>
            {project.completedAt ? <Check className="size-5" strokeWidth={2.5} aria-hidden /> : <FolderKanban className="size-5" aria-hidden />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lume-card font-medium">{project.name}</span>
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-lume-aux text-fg-3">
              <span>{p.total ? `${p.done} de ${p.total} ${p.total === 1 ? 'tarefa' : 'tarefas'}` : 'Sem tarefas'}</span>
              {project.endsOn && !project.completedAt ? (
                <span className={`inline-flex items-center gap-0.5 ${late ? 'font-medium text-[var(--lume-coral)]' : ''}`}><CalendarDays className="size-3" aria-hidden />{deadlineText(project.endsOn, today).replace('prazo', 'entrega')}</span>
              ) : null}
              {project.budgetCents ? <span className="inline-flex items-center gap-0.5 tabular-nums"><Wallet className="size-3" aria-hidden />{formatCents(project.budgetCents)}</span> : null}
              {project.completedAt ? <span className="font-medium text-[var(--lume-chart-income)]">Concluído</span> : null}
            </span>
          </span>
          <span className="text-lume-section font-semibold tabular-nums">{p.pct}%</span>
        </div>
        <ProgressBar pct={p.pct} color={color} label={`Progresso de ${project.name}`} />
      </LumeSurface>
    </Link>
  )
}
