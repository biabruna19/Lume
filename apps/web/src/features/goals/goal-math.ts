import { addDays, addMonthsClamped, daysBetween, type Day } from '@/features/planner/days'
import type { Task } from '@/features/planner/tasks-store'

import type { Contribution, Goal, Project } from './goals-store'

/**
 * Contas das metas. Tudo em centavos inteiros (nunca float): divisões
 * arredondam para cima, para que guardar o valor sugerido sempre alcance a meta.
 */
const ceilDiv = (a: number, b: number) => Math.floor((a + b - 1) / b)

export const savedCents = (goalId: string, contributions: Contribution[]) =>
  contributions.reduce((sum, c) => (c.goalId === goalId ? sum + c.amountCents : sum), 0)

/** Porcentagem inteira, de 0 a 100 (só chega a 100 quando completa). */
export function pctOf(done: number, total: number) {
  if (total <= 0) return 0
  if (done >= total) return 100
  return Math.max(0, Math.floor((done * 100) / total))
}

export type GoalProgress = {
  pct: number
  /** Financeira: guardado, falta. */
  savedCents?: number
  remainingCents?: number
  /** Pessoal: etapas + tarefas concluídas / total. */
  done?: number
  total?: number
  /** Chegou ao valor ou foi marcada como concluída. */
  reached: boolean
}

export function goalProgress(goal: Goal, contributions: Contribution[], tasks: Task[]): GoalProgress {
  const linked = tasks.filter((t) => t.goalId === goal.id)
  if (goal.kind === 'financial') {
    const saved = savedCents(goal.id, contributions)
    const target = goal.targetCents ?? 0
    return { pct: pctOf(saved, target), savedCents: saved, remainingCents: Math.max(0, target - saved), reached: saved >= target || !!goal.completedAt }
  }
  const total = goal.steps.length + linked.length
  const done = goal.steps.filter((s) => s.done).length + linked.filter((t) => t.completedAt).length
  return { pct: goal.completedAt ? 100 : pctOf(done, total), done, total, reached: !!goal.completedAt }
}

export function projectProgress(project: Project, tasks: Task[]) {
  const linked = tasks.filter((t) => t.projectId === project.id)
  const done = linked.filter((t) => t.completedAt).length
  return { pct: project.completedAt ? 100 : pctOf(done, linked.length), done, total: linked.length }
}

/** Meses inteiros entre dois dias (12/01 → 12/03 = 2; 12/01 → 11/03 = 1). */
export function monthsBetween(from: Day, to: Day) {
  const [fy, fm, fd] = from.split('-').map(Number)
  const [ty, tm, td] = to.split('-').map(Number)
  return (ty - fy) * 12 + (tm - fm) - (td < fd ? 1 : 0)
}

export type SavingPlan =
  | { status: 'late'; days: number }
  | { status: 'ok'; days: number; weeks: number; months: number; perWeekCents: number; perMonthCents: number }

/**
 * Quanto guardar até o prazo. Semanas e meses que faltam contam pelo menos 1
 * (prazo daqui a 10 dias = guardar tudo neste mês). Sem prazo ou já alcançada: null.
 */
export function savingPlan(remainingCents: number, today: Day, targetOn: Day | null): SavingPlan | null {
  if (!targetOn || remainingCents <= 0) return null
  const days = daysBetween(today, targetOn)
  if (days < 0) return { status: 'late', days: -days }
  const weeks = Math.max(1, Math.floor(days / 7))
  const months = Math.max(1, monthsBetween(today, targetOn))
  return { status: 'ok', days, weeks, months, perWeekCents: ceilDiv(remainingCents, weeks), perMonthCents: ceilDiv(remainingCents, months) }
}

export type Simulation = { periods: number; finishOn: Day; meetsDeadline: boolean | null }

/** "Se eu guardar X por semana/mês": quantas vezes e quando chego lá. */
export function simulate(remainingCents: number, amountCents: number, every: 'week' | 'month', today: Day, targetOn: Day | null = null): Simulation | null {
  if (remainingCents <= 0 || !Number.isSafeInteger(amountCents) || amountCents <= 0) return null
  const periods = ceilDiv(remainingCents, amountCents)
  if (periods > 1200) return null
  const finishOn = every === 'week' ? addDays(today, periods * 7) : addMonthsClamped(today, periods)
  return { periods, finishOn, meetsDeadline: targetOn ? finishOn <= targetOn : null }
}

/**
 * Ritmo recente (média por mês), para comparar com o prazo. Só existe com pelo
 * menos 2 meses de histórico de aportes: um aporte isolado não é um ritmo.
 * Janela: até os últimos 90 dias (média = soma × 30 / dias da janela).
 */
export function recentMonthlyPace(goalId: string, contributions: Contribution[], today: Day) {
  const mine = contributions.filter((c) => c.goalId === goalId && c.on <= today)
  if (!mine.length) return 0
  const first = mine.reduce((m, c) => (c.on < m ? c.on : m), today)
  const span = Math.min(90, daysBetween(first, today))
  if (span < 60) return 0
  const from = addDays(today, -span)
  const sum = mine.reduce((s, c) => (c.on >= from ? s + c.amountCents : s), 0)
  return sum > 0 ? Math.floor((sum * 30) / span) : 0
}

/** Aportes do mês (AAAA-MM), por meta — para o fechamento mensal. */
export function contributionsInMonth(month: string, contributions: Contribution[]) {
  const map = new Map<string, number>()
  for (const c of contributions) if (c.on.startsWith(month)) map.set(c.goalId, (map.get(c.goalId) ?? 0) + c.amountCents)
  return map
}

/** Ativas = não concluídas nem arquivadas. */
export const isActive = (x: { completedAt: string | null; archivedAt: string | null }) => !x.completedAt && !x.archivedAt
