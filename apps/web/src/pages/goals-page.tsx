import { ChevronDown, FolderKanban, Plus, Target } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { GoalCard, ProjectCard } from '@/features/goals/goal-cards'
import { openNewGoal, openNewProject } from '@/features/goals/goal-editor-store'
import { goalProgress, isActive } from '@/features/goals/goal-math'
import { useContributions, useGoals, useProjects } from '@/features/goals/goals-store'
import { dayOf } from '@/features/planner/days'
import { useTasks } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

type Tab = 'metas' | 'projetos'

/** Metas (financeiras e pessoais) e projetos. Cada um abre a sua página com os detalhes. */
export function GoalsPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('ver') === 'projetos' ? 'projetos' : 'metas'
  const [today] = useState(() => dayOf(new Date()))
  const goals = useGoals()
  const projects = useProjects()
  const contributions = useContributions()
  const tasks = useTasks()

  const activeGoals = goals.filter(isActive)
  const activeProjects = projects.filter(isActive)
  const financial = activeGoals.filter((g) => g.kind === 'financial')
  const saved = financial.reduce((s, g) => s + (goalProgress(g, contributions, tasks).savedCents ?? 0), 0)
  const target = financial.reduce((s, g) => s + (g.targetCents ?? 0), 0)

  return (
    <div className="space-y-5">
      <PageHeader title="Metas" subtitle="Planeje seus sonhos e acompanhe o progresso."
        action={
          <button type="button" onClick={() => (tab === 'metas' ? openNewGoal() : openNewProject())}
            className="lume-grad-button inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-4 text-lume-body font-medium text-white shadow-[var(--lume-shadow-glow)]">
            <Plus className="size-4" aria-hidden /> {tab === 'metas' ? 'Nova meta' : 'Novo projeto'}
          </button>
        }
      />

      <div role="tablist" aria-label="Metas ou projetos" className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1 lg:max-w-md">
        {(['metas', 'projetos'] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setParams(t === 'metas' ? {} : { ver: t }, { replace: true })}
            className={`min-h-10 rounded-full text-lume-body font-medium transition ${tab === t ? 'bg-accent text-on-accent shadow-[var(--lume-shadow-glow)]' : 'text-fg-2 hover:text-fg'}`}>
            {t === 'metas' ? `Metas${activeGoals.length ? ` (${activeGoals.length})` : ''}` : `Projetos${activeProjects.length ? ` (${activeProjects.length})` : ''}`}
          </button>
        ))}
      </div>

      {tab === 'metas' ? (
        <>
          {financial.length ? (
            <p className="text-lume-body text-fg-2">
              Guardado nas metas financeiras: <b className="font-semibold tabular-nums text-fg">{formatCents(saved)}</b> de <span className="tabular-nums">{formatCents(target)}</span>
            </p>
          ) : null}
          <Grouped
            items={goals}
            empty={<EmptyState icon={Target} title="Nenhuma meta ainda" description="Crie um objetivo, como uma viagem, um notebook ou a reserva de emergência. O LUME calcula quanto guardar por mês." />}
            render={(g) => <GoalCard key={g.id} goal={g} contributions={contributions} tasks={tasks} today={today} />}
            doneLabel="Concluídas e pausadas"
          />
        </>
      ) : (
        <Grouped
          items={projects}
          empty={<EmptyState icon={FolderKanban} title="Nenhum projeto ainda" description="Agrupe tarefas e subtarefas de algo maior, como uma mudança ou uma reforma, com orçamento e data de entrega." />}
          render={(p) => <ProjectCard key={p.id} project={p} tasks={tasks} today={today} />}
          doneLabel="Concluídos e pausados"
        />
      )}
    </div>
  )
}

function Grouped<T extends { id: string; completedAt: string | null; archivedAt: string | null }>({ items, empty, render, doneLabel }: { items: T[]; empty: React.ReactNode; render: (x: T) => React.ReactNode; doneLabel: string }) {
  const [showDone, setShowDone] = useState(false)
  const active = items.filter(isActive)
  const rest = items.filter((x) => !isActive(x))
  return (
    <div className="space-y-4">
      {active.length ? <div className="grid gap-2.5 lg:grid-cols-2">{active.map(render)}</div> : rest.length ? null : empty}
      {rest.length ? (
        <section className="space-y-2.5">
          <button type="button" onClick={() => setShowDone(!showDone)} aria-expanded={showDone} className="inline-flex min-h-10 items-center gap-1 text-lume-body font-medium text-fg-2 hover:text-fg">
            <ChevronDown className={`size-4 transition ${showDone ? 'rotate-180' : ''}`} aria-hidden /> {doneLabel} ({rest.length})
          </button>
          {showDone ? <div className="grid gap-2.5 lg:grid-cols-2">{rest.map(render)}</div> : null}
        </section>
      ) : null}
    </div>
  )
}
