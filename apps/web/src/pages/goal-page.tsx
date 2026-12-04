import { CalendarDays, ChevronLeft, FolderKanban, PartyPopper, Pause, Pencil, Play, RotateCcw, Target, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { SectionTitle } from '@/components/ui/page-header'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { ProgressBar } from '@/features/goals/goal-cards'
import { deadlineText, progressText } from '@/features/goals/goal-text'
import { openGoal } from '@/features/goals/goal-editor-store'
import { goalProgress } from '@/features/goals/goal-math'
import { goalIcon } from '@/features/goals/goal-style'
import { goalsStore, useContributions, useGoals, useProjects } from '@/features/goals/goals-store'
import { LinkedTasks } from '@/features/goals/linked-tasks'
import { ContributionForm, ContributionList, SavingPlanCard } from '@/features/goals/saving-tools'
import { StepsList } from '@/features/goals/steps-list'
import { dayOf } from '@/features/planner/days'
import { listColorValue } from '@/features/planner/task-style'
import { useTasks } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

/** Uma meta: progresso, aportes e plano de economia (financeira), etapas e tarefas. */
export function GoalPage() {
  const { id } = useParams()
  const goal = useGoals().find((g) => g.id === id)
  const projects = useProjects()
  const all = useContributions()
  const tasks = useTasks()
  const [today] = useState(() => dayOf(new Date()))

  if (!goal)
    return (
      <div className="space-y-5 pt-5">
        <Back />
        <EmptyState icon={Target} title="Meta não encontrada" description="Ela pode ter sido excluída em outro aparelho." />
      </div>
    )

  const contributions = all.filter((c) => c.goalId === goal.id)
  const p = goalProgress(goal, contributions, tasks)
  const color = listColorValue[goal.color]
  const { icon: Icon, label } = goalIcon[goal.icon]
  const project = projects.find((x) => x.id === goal.projectId)
  const late = goal.targetOn && goal.targetOn < today && !p.reached

  return (
    <div className="space-y-6 pt-5 lg:pt-2">
      <div className="flex items-center justify-between gap-2">
        <Back />
        <button type="button" onClick={() => openGoal(goal.id)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-lume-body font-medium text-fg-2 hover:text-fg">
          <Pencil className="size-4" aria-hidden /> Editar
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:gap-10">
        <div className="space-y-6">
          <LumeSurface radius="lg" className="space-y-4 p-5">
            <div className="flex items-start gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-[0.95rem]" style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color }}>
                <Icon className="size-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-lume-title font-semibold leading-tight tracking-[-0.01em]">{goal.name}</h1>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-lume-aux text-fg-3">
                  <span>{goal.kind === 'financial' ? 'Meta financeira' : 'Meta pessoal'} · {label}</span>
                  {goal.targetOn && !goal.completedAt ? <span className={`inline-flex items-center gap-0.5 ${late ? 'font-medium text-[var(--lume-coral)]' : ''}`}><CalendarDays className="size-3" aria-hidden />{deadlineText(goal.targetOn, today)}</span> : null}
                  {goal.archivedAt ? <span className="font-medium">Pausada</span> : null}
                </p>
              </div>
            </div>
            {goal.description ? <p className="text-lume-body text-fg-2">{goal.description}</p> : null}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[2rem] font-semibold leading-none tabular-nums">{p.pct}%</span>
                <span className="text-right text-lume-body tabular-nums text-fg-2">{progressText(goal, p)}</span>
              </div>
              <ProgressBar pct={p.pct} color={color} label={`Progresso de ${goal.name}`} />
              {goal.kind === 'financial' && p.remainingCents ? <p className="text-lume-aux tabular-nums text-fg-3">Faltam {formatCents(p.remainingCents)}</p> : null}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-lume-aux text-fg-2">
              {goal.budgetCents ? <span className="inline-flex items-center gap-1 tabular-nums"><Wallet className="size-3.5" aria-hidden />Orçamento {formatCents(goal.budgetCents)}</span> : null}
              {project ? <Link to={`/metas/projetos/${project.id}`} className="inline-flex min-h-8 items-center gap-1 font-medium text-accent-2 hover:text-fg"><FolderKanban className="size-3.5" aria-hidden />{project.name}</Link> : null}
            </div>
          </LumeSurface>

          {p.reached && !goal.completedAt ? (
            <LumeSurface radius="md" className="flex items-center gap-3 px-4 py-3">
              <PartyPopper className="size-5 shrink-0 text-accent-2" aria-hidden />
              <p className="min-w-0 flex-1 text-lume-body">Você chegou ao valor da meta!</p>
              <button type="button" onClick={() => goalsStore.setCompleted(goal.id, true)} className="min-h-10 shrink-0 rounded-full bg-accent px-4 text-lume-body font-medium text-on-accent">Concluir</button>
            </LumeSurface>
          ) : null}

          {goal.kind === 'financial' && !goal.completedAt ? (
            <>
              <SavingPlanCard goal={goal} remainingCents={p.remainingCents ?? 0} contributions={contributions} today={today} />
              <section className="space-y-3" aria-label="Aportes">
                <SectionTitle>Aportes</SectionTitle>
                <ContributionForm goal={goal} today={today} />
              </section>
            </>
          ) : null}
          {goal.kind === 'financial' ? (
            <section className="space-y-3" aria-label="Histórico de aportes">
              {goal.completedAt ? <SectionTitle>Aportes</SectionTitle> : null}
              <ContributionList items={contributions} today={today} />
            </section>
          ) : null}
        </div>

        <div className="space-y-6">
          <StepsList goal={goal} />
          <LinkedTasks link={{ goalId: goal.id }} today={today} />
          {goal.notes ? (
            <section className="space-y-2">
              <SectionTitle>Observações</SectionTitle>
              <p className="whitespace-pre-wrap text-lume-body text-fg-2">{goal.notes}</p>
            </section>
          ) : null}
          <div className="flex flex-wrap justify-center gap-1 border-t border-line pt-4">
            {goal.completedAt ? (
              <LumeButton type="button" variant="link" onClick={() => goalsStore.setCompleted(goal.id, false)}><RotateCcw className="size-4" aria-hidden /> Reabrir meta</LumeButton>
            ) : (
              <LumeButton type="button" variant="link" onClick={() => goalsStore.setCompleted(goal.id, true)}><PartyPopper className="size-4" aria-hidden /> Marcar como concluída</LumeButton>
            )}
            <LumeButton type="button" variant="link" onClick={() => goalsStore.setArchived(goal.id, !goal.archivedAt)}>
              {goal.archivedAt ? <><Play className="size-4" aria-hidden /> Retomar</> : <><Pause className="size-4" aria-hidden /> Pausar</>}
            </LumeButton>
          </div>
        </div>
      </div>
    </div>
  )
}

function Back() {
  return (
    <Link to="/metas" className="-ml-2 inline-flex min-h-10 items-center gap-0.5 rounded-full px-2 text-lume-body font-medium text-fg-2 hover:text-fg">
      <ChevronLeft className="size-5" aria-hidden /> Metas
    </Link>
  )
}
