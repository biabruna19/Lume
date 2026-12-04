import { beforeEach, describe, expect, it } from 'vitest'

import { agendaByDay, upcoming } from '@/features/agenda/agenda-items'
import { tasksStore } from '@/features/planner/tasks-store'

import { contributionsInMonth, goalProgress, monthsBetween, pctOf, projectProgress, recentMonthlyPace, savingPlan, simulate } from './goal-math'
import { contributionsStore, goalsStore, projectsStore } from './goals-store'

// sexta-feira, 04/12/2026
const T = '2026-12-04'
const now = new Date(2026, 11, 4, 10)

beforeEach(() => {
  localStorage.clear()
  goalsStore.reset()
  tasksStore.reset()
})

describe('contas das metas (centavos inteiros)', () => {
  it('porcentagem inteira que só chega a 100 quando completa', () => {
    expect(pctOf(0, 500000)).toBe(0)
    expect(pctOf(499999, 500000)).toBe(99)
    expect(pctOf(500000, 500000)).toBe(100)
    expect(pctOf(600000, 500000)).toBe(100)
    expect(pctOf(-100, 500000)).toBe(0)
    expect(pctOf(1, 0)).toBe(0)
  })

  it('meses inteiros entre dois dias', () => {
    expect(monthsBetween('2026-12-04', '2027-12-04')).toBe(12)
    expect(monthsBetween('2026-12-04', '2027-12-03')).toBe(11)
    expect(monthsBetween('2026-12-04', '2026-12-20')).toBe(0)
    expect(monthsBetween('2026-01-31', '2026-02-28')).toBe(0)
  })

  it('quanto guardar por mês e por semana arredonda para cima', () => {
    // R$ 5.000 em 12 meses = 416,666… → 416,67 (12 × 416,67 ≥ 5.000)
    const plan = savingPlan(500000, T, '2027-12-04')
    expect(plan).toMatchObject({ status: 'ok', months: 12, weeks: 52, perMonthCents: 41667, perWeekCents: 9616 })
    if (plan?.status === 'ok') {
      expect(plan.perMonthCents * plan.months).toBeGreaterThanOrEqual(500000)
      expect(Number.isInteger(plan.perWeekCents)).toBe(true)
    }
    // prazo em menos de um mês: tudo neste mês
    expect(savingPlan(10000, T, '2026-12-10')).toMatchObject({ months: 1, weeks: 1, perMonthCents: 10000 })
    expect(savingPlan(10000, T, '2026-11-30')).toEqual({ status: 'late', days: 4 })
    expect(savingPlan(10000, T, null)).toBeNull()
    expect(savingPlan(0, T, '2027-01-01')).toBeNull()
  })

  it('simulação: quantas vezes e quando chega, e se cabe no prazo', () => {
    expect(simulate(400000, 50000, 'month', T, '2027-12-04')).toEqual({ periods: 8, finishOn: '2027-08-04', meetsDeadline: true })
    expect(simulate(400000, 30000, 'month', T, '2027-06-04')).toMatchObject({ periods: 14, meetsDeadline: false })
    expect(simulate(100000, 25000, 'week', T)).toEqual({ periods: 4, finishOn: '2027-01-01', meetsDeadline: null })
    expect(simulate(100000, 0, 'week', T)).toBeNull()
    expect(simulate(100000_00, 1, 'month', T)).toBeNull()
  })
})

describe('metas, projetos e aportes', () => {
  it('meta financeira exige valor; aportes e retiradas somam no progresso', () => {
    expect(() => goalsStore.add({ name: 'Viagem', kind: 'financial' })).toThrow('quanto quer juntar')
    expect(() => goalsStore.add({ name: '  ', kind: 'personal' })).toThrow('nome')
    const g = goalsStore.add({ name: ' Reserva de emergência ', kind: 'financial', targetCents: 1200000, icon: 'emergency' }, now)
    expect(g.name).toBe('Reserva de emergência')
    contributionsStore.add({ goalId: g.id, amountCents: 300000, on: '2026-10-10' })
    contributionsStore.add({ goalId: g.id, amountCents: 150000, on: '2026-11-10' })
    contributionsStore.add({ goalId: g.id, amountCents: -50000, on: '2026-12-01', note: 'Conserto do carro' })
    expect(() => contributionsStore.add({ goalId: g.id, amountCents: 0, on: T })).toThrow()
    const p = goalProgress(goalsStore.get(g.id)!, contributionsStore.list(), [])
    expect(p).toMatchObject({ savedCents: 400000, remainingCents: 800000, pct: 33, reached: false })
    // ritmo: histórico desde 10/10 (55 dias) ainda é curto demais
    expect(recentMonthlyPace(g.id, contributionsStore.list(), T)).toBe(0)
    contributionsStore.add({ goalId: g.id, amountCents: 100000, on: '2026-09-20' })
    // janela de 75 dias (20/09 a 04/12): 500.000 × 30 / 75
    expect(recentMonthlyPace(g.id, contributionsStore.list(), T)).toBe(200000)
    expect(contributionsInMonth('2026-12', contributionsStore.list()).get(g.id)).toBe(-50000)
    expect(goalProgress(goalsStore.get(g.id)!, contributionsStore.list(), []).savedCents).toBe(500000)
    // com aportes, não vira pessoal
    expect(() => goalsStore.update(g.id, { kind: 'personal' })).toThrow('aportes')
  })

  it('meta pessoal: progresso por etapas e tarefas ligadas; aporte é recusado', () => {
    const g = goalsStore.add({ name: 'Curso de inglês', kind: 'personal', icon: 'course', budgetCents: 180000, steps: [{ id: 'a', title: 'Escolher escola', done: true }, { id: 'b', title: 'Matrícula', done: false }] })
    expect(() => contributionsStore.add({ goalId: g.id, amountCents: 100, on: T })).toThrow('financeiras')
    tasksStore.add({ title: 'Teste de nível', goalId: g.id })
    const t = tasksStore.add({ title: 'Comprar livro', goalId: g.id })
    tasksStore.toggleDone(t.id)
    expect(goalProgress(goalsStore.get(g.id)!, [], tasksStore.list())).toMatchObject({ done: 2, total: 4, pct: 50 })
    goalsStore.setCompleted(g.id, true)
    expect(goalProgress(goalsStore.get(g.id)!, [], tasksStore.list()).pct).toBe(100)
  })

  it('projeto: progresso pelas tarefas; excluir não apaga tarefas nem metas', () => {
    expect(() => projectsStore.add({ name: 'Reforma', startsOn: '2027-01-10', endsOn: '2027-01-01' })).toThrow('fim')
    const p = projectsStore.add({ name: 'Reforma', budgetCents: 250000, endsOn: '2027-01-31' })
    const g = goalsStore.add({ name: 'Juntar para a reforma', kind: 'financial', targetCents: 250000, projectId: p.id })
    const a = tasksStore.add({ title: 'Orçar pintor', projectId: p.id })
    tasksStore.add({ title: 'Comprar tinta', projectId: p.id, subtasks: [{ id: 's', title: 'Branco gelo', done: false }] })
    tasksStore.toggleDone(a.id)
    expect(projectProgress(projectsStore.get(p.id)!, tasksStore.list())).toEqual({ pct: 50, done: 1, total: 2 })
    projectsStore.remove(p.id)
    expect(tasksStore.list().filter((t) => t.projectId)).toHaveLength(0)
    expect(tasksStore.list()).toHaveLength(2)
    expect(goalsStore.get(g.id)!.projectId).toBeNull()
  })

  it('tarefas salvas antes das metas continuam válidas', () => {
    localStorage.setItem('lume.tasks.v1', JSON.stringify([{ id: 'old', title: 'Antiga', notes: '', listId: null, priority: 0, dueOn: null, dueTime: null, recurrence: null, subtasks: [], completedAt: null, nextId: null, position: 1, createdAt: now.toISOString(), updatedAt: now.toISOString() }]))
    tasksStore.reset()
    expect(tasksStore.get('old')).toMatchObject({ projectId: null, goalId: null })
  })
})

describe('na Agenda, sem copiar', () => {
  it('prazo da meta e início/entrega do projeto; pausados ficam de fora', () => {
    const g = goalsStore.add({ name: 'Viagem ao Chile', kind: 'financial', targetCents: 800000, targetOn: '2026-12-08', color: 'verde' })
    const p = projectsStore.add({ name: 'Mudança', startsOn: '2026-12-05', endsOn: '2026-12-09' })
    const paused = goalsStore.add({ name: 'Pausada', kind: 'personal', targetOn: '2026-12-07' })
    goalsStore.setArchived(paused.id, true)
    const src = { events: [], tasks: [], methods: [], txs: [], goals: goalsStore.list(), projects: projectsStore.list() }
    const map = agendaByDay(src, T, '2026-12-10', T)
    expect(map.get('2026-12-08')!.map((i) => [i.source, i.kind, i.title])).toEqual([['goal', 'goal', 'Viagem ao Chile']])
    expect(map.get('2026-12-05')![0]).toMatchObject({ source: 'project', kind: 'project_start', refId: p.id })
    expect(map.get('2026-12-09')![0]).toMatchObject({ kind: 'project_end' })
    expect(map.get('2026-12-07')).toHaveLength(0)
    expect(upcoming(src, T).map((i) => i.title)).toEqual(['Mudança', 'Viagem ao Chile', 'Mudança'])
    goalsStore.setCompleted(g.id, true)
    const after = agendaByDay({ ...src, goals: goalsStore.list() }, T, '2026-12-10', T)
    expect(after.get('2026-12-08')![0].done).toBe(true)
  })
})
