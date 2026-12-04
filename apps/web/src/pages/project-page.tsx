import { CalendarDays, ChevronLeft, FolderKanban, Pause, Pencil, Play, Plus, RotateCcw, Wallet, PartyPopper } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { SectionTitle } from '@/components/ui/page-header'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { GoalCard, ProgressBar } from '@/features/goals/goal-cards'
import { dayText, deadlineText } from '@/features/goals/goal-text'
import { openNewGoal, openProject } from '@/features/goals/goal-editor-store'
import { projectProgress, savedCents } from '@/features/goals/goal-math'
import { projectsStore, useContributions, useGoals, useProjects } from '@/features/goals/goals-store'
import { LinkedTasks } from '@/features/goals/linked-tasks'
import { dayOf } from '@/features/planner/days'
import { listColorValue } from '@/features/planner/task-style'
import { useTasks } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

/** Um projeto: tarefas (com subtarefas), período, orçamento e metas ligadas. */
export function ProjectPage() {
  const { id } = useParams()
  const project = useProjects().find((p) => p.id === id)
  const goals = useGoals()
  const contributions = useContributions()
  const tasks = useTasks()
  const [today] = useState(() => dayOf(new Date()))

  if (!project)
    return (
      <div className="space-y-5 pt-5">
        <Back />
        <EmptyState icon={FolderKanban} title="Projeto não encontrado" description="Ele pode ter sido excluído em outro aparelho." />
      </div>
    )

  const p = projectProgress(project, tasks)
  const color = listColorValue[project.color]
  const linkedGoals = goals.filter((g) => g.projectId === project.id)
  const saved = linkedGoals.reduce((s, g) => (g.kind === 'financial' ? s + savedCents(g.id, contributions) : s), 0)
  const late = project.endsOn && project.endsOn < today && !project.completedAt
  const period = project.startsOn && project.endsOn ? `${dayText(project.startsOn, today)} – ${dayText(project.endsOn, today)}` : project.startsOn ? `desde ${dayText(project.startsOn, today)}` : null

  return (
    <div className="space-y-6 pt-5 lg:pt-2">
      <div className="flex items-center justify-between gap-2">
        <Back />
        <button type="button" onClick={() => openProject(project.id)} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-lume-body font-medium text-fg-2 hover:text-fg">
          <Pencil className="size-4" aria-hidden /> Editar
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:gap-10">
        <div className="space-y-6">
          <LumeSurface radius="lg" className="space-y-4 p-5">
            <div className="flex items-start gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-[0.95rem]" style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color }}>
                <FolderKanban className="size-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h1 className="text-lume-title font-semibold leading-tight tracking-[-0.01em]">{project.name}</h1>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-lume-aux text-fg-3">
                  <span>Projeto</span>
                  {period && !project.endsOn ? <span>{period}</span> : null}
                  {project.endsOn && !project.completedAt ? <span className={`inline-flex items-center gap-0.5 ${late ? 'font-medium text-[var(--lume-coral)]' : ''}`}><CalendarDays className="size-3" aria-hidden />{deadlineText(project.endsOn, today).replace('prazo', 'entrega')}</span> : null}
                  {project.completedAt ? <span className="font-medium text-[var(--lume-chart-income)]">Concluído</span> : null}
                  {project.archivedAt ? <span className="font-medium">Pausado</span> : null}
                </p>
              </div>
            </div>
            {project.description ? <p className="text-lume-body text-fg-2">{project.description}</p> : null}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[2rem] font-semibold leading-none tabular-nums">{p.pct}%</span>
                <span className="text-lume-body tabular-nums text-fg-2">{p.total ? `${p.done} de ${p.total} ${p.total === 1 ? 'tarefa' : 'tarefas'}` : 'Sem tarefas ainda'}</span>
              </div>
              <ProgressBar pct={p.pct} color={color} label={`Progresso de ${project.name}`} />
            </div>
            {project.budgetCents || period ? (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-lume-aux text-fg-2">
                {period && project.endsOn ? <span className="inline-flex items-center gap-1"><CalendarDays className="size-3.5" aria-hidden />{period}</span> : null}
                {project.budgetCents ? (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Wallet className="size-3.5" aria-hidden />Orçamento {formatCents(project.budgetCents)}{saved ? ` · guardado ${formatCents(saved)}` : ''}
                  </span>
                ) : null}
              </div>
            ) : null}
          </LumeSurface>

          <section className="space-y-3" aria-label="Metas do projeto">
            <SectionTitle
              action={
                <button type="button" onClick={() => openNewGoal({ projectId: project.id, icon: 'project', color: project.color })} className="inline-flex min-h-9 items-center gap-1 text-lume-aux font-medium text-accent-2 hover:text-fg">
                  <Plus className="size-3.5" aria-hidden /> Nova meta
                </button>
              }>
              Metas
            </SectionTitle>
            {linkedGoals.length ? (
              <div className="space-y-2.5">{linkedGoals.map((g) => <GoalCard key={g.id} goal={g} contributions={contributions} tasks={tasks} today={today} />)}</div>
            ) : (
              <p className="text-lume-body text-fg-3">Precisa juntar dinheiro para o projeto? Crie uma meta financeira ligada a ele.</p>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <LinkedTasks link={{ projectId: project.id }} today={today} />
          {project.notes ? (
            <section className="space-y-2">
              <SectionTitle>Observações</SectionTitle>
              <p className="whitespace-pre-wrap text-lume-body text-fg-2">{project.notes}</p>
            </section>
          ) : null}
          <div className="flex flex-wrap justify-center gap-1 border-t border-line pt-4">
            {project.completedAt ? (
              <LumeButton type="button" variant="link" onClick={() => projectsStore.setCompleted(project.id, false)}><RotateCcw className="size-4" aria-hidden /> Reabrir projeto</LumeButton>
            ) : (
              <LumeButton type="button" variant="link" onClick={() => projectsStore.setCompleted(project.id, true)}><PartyPopper className="size-4" aria-hidden /> Marcar como concluído</LumeButton>
            )}
            <LumeButton type="button" variant="link" onClick={() => projectsStore.setArchived(project.id, !project.archivedAt)}>
              {project.archivedAt ? <><Play className="size-4" aria-hidden /> Retomar</> : <><Pause className="size-4" aria-hidden /> Pausar</>}
            </LumeButton>
          </div>
        </div>
      </div>
    </div>
  )
}

function Back() {
  return (
    <Link to="/metas?ver=projetos" className="-ml-2 inline-flex min-h-10 items-center gap-0.5 rounded-full px-2 text-lume-body font-medium text-fg-2 hover:text-fg">
      <ChevronLeft className="size-5" aria-hidden /> Projetos
    </Link>
  )
}
