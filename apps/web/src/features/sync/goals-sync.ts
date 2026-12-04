import type { Contribution, Goal, GoalIcon, GoalKind, Project } from '@/features/goals/goals-store'
import type { ListColor, Subtask } from '@/features/planner/tasks-store'

import type { CloudApi, CloudContribution, CloudGoal, CloudProject } from './cloud-api'

type Collection<T> = {
  pending(): T[]
  pendingDeletes(): string[]
  markDeletesSent(ids: string[]): void
  replaceFromServer(rows: Omit<T, 'synced'>[], sent?: T[]): void
}
export type GoalStores = { projects: Collection<Project>; goals: Collection<Goal>; contributions: Collection<Contribution> }

const iso = (v: string) => new Date(v).toISOString()
const isoOrNull = (v: string | null) => (v ? iso(v) : null)
const num = (v: number | string | null) => (v === null ? null : Number(v))

export const toCloudProject = (p: Project): CloudProject => ({
  id: p.id, name: p.name, description: p.description, color: p.color, budget_cents: p.budgetCents, starts_on: p.startsOn, ends_on: p.endsOn,
  notes: p.notes, completed_at: p.completedAt, archived_at: p.archivedAt, created_at: p.createdAt, updated_at: p.updatedAt,
})
export const fromCloudProject = (r: CloudProject): Omit<Project, 'synced'> => ({
  id: r.id, name: r.name, description: r.description ?? '', color: r.color as ListColor, budgetCents: num(r.budget_cents), startsOn: r.starts_on, endsOn: r.ends_on,
  notes: r.notes ?? '', completedAt: isoOrNull(r.completed_at), archivedAt: isoOrNull(r.archived_at), createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
})

export const toCloudGoal = (g: Goal): CloudGoal => ({
  id: g.id, project_id: g.projectId, name: g.name, description: g.description, kind: g.kind, icon: g.icon, color: g.color,
  target_cents: g.targetCents, budget_cents: g.budgetCents, target_on: g.targetOn, steps: g.steps, notes: g.notes,
  completed_at: g.completedAt, archived_at: g.archivedAt, created_at: g.createdAt, updated_at: g.updatedAt,
})
export const fromCloudGoal = (r: CloudGoal): Omit<Goal, 'synced'> => ({
  id: r.id, projectId: r.project_id, name: r.name, description: r.description ?? '', kind: r.kind as GoalKind, icon: r.icon as GoalIcon, color: r.color as ListColor,
  targetCents: num(r.target_cents), budgetCents: num(r.budget_cents), targetOn: r.target_on, steps: Array.isArray(r.steps) ? (r.steps as Subtask[]) : [], notes: r.notes ?? '',
  completedAt: isoOrNull(r.completed_at), archivedAt: isoOrNull(r.archived_at), createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
})

export const toCloudContribution = (c: Contribution): CloudContribution => ({
  id: c.id, goal_id: c.goalId, amount_cents: c.amountCents, contributed_on: c.on, note: c.note, created_at: c.createdAt, updated_at: c.updatedAt,
})
export const fromCloudContribution = (r: CloudContribution): Omit<Contribution, 'synced'> => ({
  id: r.id, goalId: r.goal_id, amountCents: Number(r.amount_cents), on: r.contributed_on, note: r.note ?? '', createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
})

/**
 * Metas e projetos: envia projetos (as metas apontam para eles), metas e aportes,
 * depois as exclusões; baixa tudo. Roda antes das tarefas, que apontam para metas
 * e projetos. Aportes de uma meta excluída ficam no banco, mas não voltam.
 */
export async function syncGoals(api: CloudApi, s: GoalStores) {
  const sent = { projects: s.projects.pending(), goals: s.goals.pending(), contributions: s.contributions.pending() }
  await api.upsertPlanner('projects', sent.projects.map(toCloudProject))
  await api.upsertPlanner('goals', sent.goals.map(toCloudGoal))
  await api.upsertPlanner('goal_contributions', sent.contributions.map(toCloudContribution))

  for (const [table, store] of [['goal_contributions', s.contributions], ['goals', s.goals], ['projects', s.projects]] as const) {
    const ids = store.pendingDeletes()
    await api.deletePlanner(table, ids)
    store.markDeletesSent(ids)
  }

  const [projects, goals, contributions] = await Promise.all([api.listPlanner('projects'), api.listPlanner('goals'), api.listPlanner('goal_contributions')])
  const projectIds = new Set(projects.map((p) => p.id))
  const goalIds = new Set(goals.map((g) => g.id))
  s.projects.replaceFromServer(projects.map(fromCloudProject), sent.projects)
  s.goals.replaceFromServer(goals.map((g) => ({ ...fromCloudGoal(g), projectId: g.project_id && projectIds.has(g.project_id) ? g.project_id : null })), sent.goals)
  s.contributions.replaceFromServer(contributions.filter((c) => goalIds.has(c.goal_id)).map(fromCloudContribution), sent.contributions)
}
