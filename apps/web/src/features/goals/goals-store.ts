import { useSyncExternalStore } from 'react'

import { isDay, type Day } from '@/features/planner/days'
import { localCollection, newId } from '@/features/planner/local-collection'
import { LIST_COLORS, tasksStore, type ListColor, type Subtask } from '@/features/planner/tasks-store'

/**
 * Metas, projetos e aportes (tabelas `goals`, `projects`, `goal_contributions`).
 * Ficam neste aparelho e, com conta, sobem para o banco (ver goals-sync).
 * Valores sempre em centavos inteiros.
 *
 * - Meta financeira: valor a juntar; o progresso vem dos aportes.
 * - Meta pessoal: o progresso vem das etapas e das tarefas ligadas a ela.
 * - Projeto: agrupa tarefas (com subtarefas), com orçamento e período opcionais.
 */
export type GoalKind = 'financial' | 'personal'
export const GOAL_ICONS = ['trip', 'purchase', 'emergency', 'course', 'move', 'project', 'health', 'other'] as const
export type GoalIcon = (typeof GOAL_ICONS)[number]
export type Step = Subtask

export type Goal = {
  id: string
  name: string
  description: string
  kind: GoalKind
  icon: GoalIcon
  color: ListColor
  /** Financeira: valor a juntar (obrigatório). */
  targetCents: number | null
  /** Pessoal: orçamento previsto (opcional). */
  budgetCents: number | null
  targetOn: Day | null
  steps: Step[]
  notes: string
  projectId: string | null
  completedAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  synced?: boolean
}

export type Project = {
  id: string
  name: string
  description: string
  color: ListColor
  budgetCents: number | null
  startsOn: Day | null
  endsOn: Day | null
  notes: string
  completedAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  synced?: boolean
}

export type Contribution = {
  id: string
  goalId: string
  /** Positivo = aporte; negativo = retirada. */
  amountCents: number
  on: Day
  note: string
  createdAt: string
  updatedAt: string
  synced?: boolean
}

export const GOAL_LIMITS = { name: 80, description: 500, notes: 4000, steps: 50, stepTitle: 200, note: 120, cents: 100_000_000_000 }

const isIso = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
const isName = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.length <= GOAL_LIMITS.name
const isAmount = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= GOAL_LIMITS.cents
const isOptDay = (v: unknown) => v === null || isDay(v)
const isOptIso = (v: unknown) => v === null || isIso(v)
const isOptId = (v: unknown) => v === null || typeof v === 'string'

export function isValidGoal(g: Goal): boolean {
  return (
    typeof g.id === 'string' && isName(g.name) && isText(g.description, GOAL_LIMITS.description) &&
    (g.kind === 'financial' || g.kind === 'personal') &&
    GOAL_ICONS.includes(g.icon) && LIST_COLORS.includes(g.color) &&
    (g.kind === 'financial' ? isAmount(g.targetCents) && g.budgetCents === null : g.targetCents === null && (g.budgetCents === null || isAmount(g.budgetCents))) &&
    isOptDay(g.targetOn) &&
    Array.isArray(g.steps) && g.steps.length <= GOAL_LIMITS.steps &&
    g.steps.every((s) => s && typeof s.id === 'string' && typeof s.title === 'string' && s.title.trim().length > 0 && s.title.length <= GOAL_LIMITS.stepTitle && typeof s.done === 'boolean') &&
    isText(g.notes, GOAL_LIMITS.notes) && isOptId(g.projectId) &&
    isOptIso(g.completedAt) && isOptIso(g.archivedAt) && isIso(g.createdAt) && isIso(g.updatedAt)
  )
}

export function isValidProject(p: Project): boolean {
  return (
    typeof p.id === 'string' && isName(p.name) && isText(p.description, GOAL_LIMITS.description) && LIST_COLORS.includes(p.color) &&
    (p.budgetCents === null || isAmount(p.budgetCents)) &&
    isOptDay(p.startsOn) && isOptDay(p.endsOn) && (!p.startsOn || !p.endsOn || p.endsOn >= p.startsOn) &&
    isText(p.notes, GOAL_LIMITS.notes) &&
    isOptIso(p.completedAt) && isOptIso(p.archivedAt) && isIso(p.createdAt) && isIso(p.updatedAt)
  )
}

export function isValidContribution(c: Contribution): boolean {
  return (
    typeof c.id === 'string' && typeof c.goalId === 'string' &&
    Number.isSafeInteger(c.amountCents) && c.amountCents !== 0 && Math.abs(c.amountCents) <= GOAL_LIMITS.cents &&
    isDay(c.on) && isText(c.note, GOAL_LIMITS.note) && isIso(c.createdAt) && isIso(c.updatedAt)
  )
}

const sanitizeWith =
  <T,>(ok: (x: T) => boolean) =>
  (raw: unknown): T[] =>
    Array.isArray(raw) ? raw.filter((x): x is T => !!x && typeof x === 'object' && ok(x as T)) : []

/** Em andamento primeiro; depois pelo prazo (sem prazo no fim) e pela criação. */
const byDeadline = <T extends { createdAt: string }>(deadline: (x: T) => Day | null) => (a: T, b: T) => {
  const da = deadline(a)
  const db = deadline(b)
  if (da !== db) return da === null ? 1 : db === null ? -1 : da < db ? -1 : 1
  return a.createdAt.localeCompare(b.createdAt)
}

const goals = localCollection<Goal>('lume.goals.v1', sanitizeWith(isValidGoal), byDeadline((g) => g.targetOn))
const projects = localCollection<Project>('lume.projects.v1', sanitizeWith(isValidProject), byDeadline((p) => p.endsOn))
const contributions = localCollection<Contribution>('lume.goal-contributions.v1', sanitizeWith(isValidContribution), (a, b) => b.on.localeCompare(a.on) || b.createdAt.localeCompare(a.createdAt))

const clean = (s: string, max: number) => s.trim().slice(0, max)

function buildGoal(g: Goal): Goal {
  const out: Goal = {
    ...g,
    name: clean(g.name, GOAL_LIMITS.name),
    description: clean(g.description, GOAL_LIMITS.description),
    notes: g.notes.replace(/\s+$/, '').slice(0, GOAL_LIMITS.notes),
    targetCents: g.kind === 'financial' ? g.targetCents : null,
    budgetCents: g.kind === 'personal' ? g.budgetCents : null,
    steps: g.steps.map((s) => ({ ...s, title: clean(s.title, GOAL_LIMITS.stepTitle) })).filter((s) => s.title).slice(0, GOAL_LIMITS.steps),
    projectId: g.projectId && projects.get(g.projectId) ? g.projectId : null,
  }
  if (!isValidGoal(out)) {
    if (!out.name) throw new TypeError('Dê um nome à meta.')
    if (out.kind === 'financial' && !isAmount(out.targetCents)) throw new TypeError('Informe quanto quer juntar.')
    throw new TypeError('Confira os campos da meta.')
  }
  return out
}

function buildProject(p: Project): Project {
  const out: Project = {
    ...p,
    name: clean(p.name, GOAL_LIMITS.name),
    description: clean(p.description, GOAL_LIMITS.description),
    notes: p.notes.replace(/\s+$/, '').slice(0, GOAL_LIMITS.notes),
  }
  if (!isValidProject(out)) {
    if (!out.name) throw new TypeError('Dê um nome ao projeto.')
    if (out.startsOn && out.endsOn && out.endsOn < out.startsOn) throw new TypeError('O fim precisa ser depois do início.')
    throw new TypeError('Confira os campos do projeto.')
  }
  return out
}

type Stamps = 'id' | 'createdAt' | 'updatedAt' | 'synced'
export type GoalInput = Partial<Omit<Goal, Stamps>> & { name: string; kind: GoalKind }
export type ProjectInput = Partial<Omit<Project, Stamps>> & { name: string }

/** Desliga as tarefas de uma meta ou de um projeto que foi excluído (elas continuam no Planner). */
function unlinkTasks(field: 'goalId' | 'projectId', id: string) {
  for (const t of tasksStore.list()) if (t[field] === id) tasksStore.update(t.id, { [field]: null })
}

export const goalsStore = {
  list: goals.list,
  get: goals.get,
  add(input: GoalInput, now = new Date()): Goal {
    const stamp = now.toISOString()
    const g = buildGoal({
      description: '', icon: 'other', color: 'violeta', targetCents: null, budgetCents: null, targetOn: null, steps: [], notes: '', projectId: null, completedAt: null, archivedAt: null,
      ...input, id: newId(), createdAt: stamp, updatedAt: stamp,
    })
    goals.patch([g])
    return g
  },
  update(id: string, input: Partial<Omit<Goal, Stamps>>, now = new Date()) {
    const g = goals.get(id)
    if (!g) return
    // meta com aportes não deixa de ser financeira (os aportes perderiam o sentido)
    if (input.kind === 'personal' && g.kind === 'financial' && contributions.list().some((c) => c.goalId === id)) throw new TypeError('Esta meta tem aportes: ela continua financeira.')
    goals.patch([buildGoal({ ...g, ...input, updatedAt: now.toISOString() })])
  },
  toggleStep(id: string, stepId: string) {
    const g = goals.get(id)
    if (g) goals.patch([{ ...g, steps: g.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)), updatedAt: new Date().toISOString() }])
  },
  setCompleted(id: string, done: boolean, now = new Date()) {
    const g = goals.get(id)
    if (g) goals.patch([{ ...g, completedAt: done ? now.toISOString() : null, updatedAt: now.toISOString() }])
  },
  setArchived(id: string, archived: boolean, now = new Date()) {
    const g = goals.get(id)
    if (g) goals.patch([{ ...g, archivedAt: archived ? now.toISOString() : null, updatedAt: now.toISOString() }])
  },
  /** Excluir a meta apaga os aportes dela; as tarefas ficam no Planner, sem a meta. */
  remove(id: string) {
    unlinkTasks('goalId', id)
    contributions.remove(contributions.list().filter((c) => c.goalId === id).map((c) => c.id))
    goals.remove([id])
  },
  pending: goals.pending,
  pendingDeletes: goals.pendingDeletes,
  markDeletesSent: goals.markDeletesSent,
  replaceFromServer: goals.replaceFromServer,
  subscribe: goals.subscribe,
  clear() {
    goals.clear()
    projects.clear()
    contributions.clear()
  },
  reset() {
    goals.reset()
    projects.reset()
    contributions.reset()
  },
}

export const projectsStore = {
  list: projects.list,
  get: projects.get,
  add(input: ProjectInput, now = new Date()): Project {
    const stamp = now.toISOString()
    const p = buildProject({
      description: '', color: 'azul', budgetCents: null, startsOn: null, endsOn: null, notes: '', completedAt: null, archivedAt: null,
      ...input, id: newId(), createdAt: stamp, updatedAt: stamp,
    })
    projects.patch([p])
    return p
  },
  update(id: string, input: Partial<Omit<Project, Stamps>>, now = new Date()) {
    const p = projects.get(id)
    if (p) projects.patch([buildProject({ ...p, ...input, updatedAt: now.toISOString() })])
  },
  setCompleted(id: string, done: boolean, now = new Date()) {
    const p = projects.get(id)
    if (p) projects.patch([{ ...p, completedAt: done ? now.toISOString() : null, updatedAt: now.toISOString() }])
  },
  setArchived(id: string, archived: boolean, now = new Date()) {
    const p = projects.get(id)
    if (p) projects.patch([{ ...p, archivedAt: archived ? now.toISOString() : null, updatedAt: now.toISOString() }])
  },
  /** Excluir o projeto não apaga tarefas nem metas: elas ficam sem projeto. */
  remove(id: string) {
    unlinkTasks('projectId', id)
    const stamp = new Date().toISOString()
    goals.patch(goals.list().flatMap((g) => (g.projectId === id ? [{ ...g, projectId: null, updatedAt: stamp }] : [])))
    projects.remove([id])
  },
  pending: projects.pending,
  pendingDeletes: projects.pendingDeletes,
  markDeletesSent: projects.markDeletesSent,
  replaceFromServer: projects.replaceFromServer,
  subscribe: projects.subscribe,
}

export const contributionsStore = {
  list: contributions.list,
  get: contributions.get,
  add(input: { goalId: string; amountCents: number; on: Day; note?: string }, now = new Date()): Contribution {
    const g = goals.get(input.goalId)
    if (!g || g.kind !== 'financial') throw new TypeError('Aportes só em metas financeiras.')
    const stamp = now.toISOString()
    const c: Contribution = { id: newId(), goalId: input.goalId, amountCents: input.amountCents, on: input.on, note: clean(input.note ?? '', GOAL_LIMITS.note), createdAt: stamp, updatedAt: stamp }
    if (!isValidContribution(c)) throw new TypeError(c.amountCents ? 'Confira a data.' : 'Informe um valor.')
    contributions.patch([c])
    return c
  },
  remove(id: string) {
    contributions.remove([id])
  },
  pending: contributions.pending,
  pendingDeletes: contributions.pendingDeletes,
  markDeletesSent: contributions.markDeletesSent,
  replaceFromServer: contributions.replaceFromServer,
  subscribe: contributions.subscribe,
}

export const useGoals = () => useSyncExternalStore(goals.subscribe, goals.list, goals.list)
export const useProjects = () => useSyncExternalStore(projects.subscribe, projects.list, projects.list)
export const useContributions = () => useSyncExternalStore(contributions.subscribe, contributions.list, contributions.list)
