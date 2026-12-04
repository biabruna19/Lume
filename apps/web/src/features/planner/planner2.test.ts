import { beforeEach, describe, expect, it } from 'vitest'

import { completionRate, describeSchedule, habitLogs, habitsStore, indexLogs, isDue, parseSchedule, scheduleToText, streak, weekCount } from './habits'
import { notesStore, searchNotes } from './notes-store'
import { weekStats } from './productivity'
import { describeDays, isRoutineDay, routineLogs, routineProgress, routinesStore } from './routines'
import { tasksStore } from './tasks-store'
import { weekDays } from './views'

// sexta-feira, 04/12/2026
const T = '2026-12-04'
const created = new Date(2026, 10, 1, 9) // 01/11

beforeEach(() => {
  localStorage.clear()
  habitsStore.reset()
  routinesStore.reset()
  notesStore.reset()
  tasksStore.reset()
})

describe('hábitos: frequência', () => {
  it('lê e escreve', () => {
    expect(parseSchedule('days:5,1,3')).toEqual({ kind: 'days', days: [1, 3, 5] })
    expect(parseSchedule('days:0,1,2,3,4,5,6')).toEqual({ kind: 'daily' })
    expect(parseSchedule('weekly:8')).toBeNull()
    expect(parseSchedule('hourly')).toBeNull()
    expect(scheduleToText({ kind: 'days', days: [3, 1] })).toBe('days:1,3')
    expect(describeSchedule({ kind: 'days', days: [1, 2, 3, 4, 5] })).toBe('Dias úteis')
    expect(describeSchedule({ kind: 'weekly', times: 3 })).toBe('3 vezes por semana')
  })

  it('recusa dados inválidos', () => {
    expect(() => habitsStore.add({ name: ' ', icon: 'water', color: 'azul', schedule: { kind: 'daily' }, target: 1, unit: '' })).toThrow()
    expect(() => habitsStore.add({ name: 'x', icon: 'water', color: 'azul', schedule: { kind: 'daily' }, target: 0, unit: '' })).toThrow()
  })
})

describe('hábitos: registro, sequência e taxa', () => {
  const water = () => habitsStore.add({ name: 'Beber água', icon: 'water', color: 'azul', schedule: { kind: 'daily' }, target: 3, unit: 'copos' }, created)

  it('tocar soma até a meta e depois zera', () => {
    const h = water()
    for (let i = 0; i < 3; i++) habitLogs.tap(h, T)
    expect(habitLogs.value(h.id, T)).toBe(3)
    habitLogs.tap(h, T)
    expect(habitLogs.value(h.id, T)).toBe(0)
  })

  it('sequência diária: hoje ainda não feito não quebra', () => {
    const h = water()
    for (const d of ['2026-12-01', '2026-12-02', '2026-12-03']) habitLogs.set(h.id, d, 3)
    habitLogs.set(h.id, '2026-11-30', 2) // abaixo da meta: não conta
    const idx = indexLogs(habitLogs.list())
    expect(streak(idx, h, T)).toEqual({ count: 3, unit: 'dia' })
    habitLogs.set(h.id, T, 3)
    expect(streak(indexLogs(habitLogs.list()), h, T).count).toBe(4)
  })

  it('dias fixos: dias fora da frequência não quebram a sequência', () => {
    const h = habitsStore.add({ name: 'Estudar', icon: 'study', color: 'verde', schedule: { kind: 'days', days: [1, 3, 5] }, target: 1, unit: '' }, created)
    // seg 30/11, qua 02/12 feitos; sex 04/12 (hoje) ainda não
    habitLogs.set(h.id, '2026-11-30', 1)
    habitLogs.set(h.id, '2026-12-02', 1)
    expect(isDue(h, '2026-12-03')).toBe(false)
    expect(streak(indexLogs(habitLogs.list()), h, T).count).toBe(2)
  })

  it('N vezes por semana: conta semanas cumpridas', () => {
    const h = habitsStore.add({ name: 'Treinar', icon: 'workout', color: 'rosa', schedule: { kind: 'weekly', times: 2 }, target: 1, unit: '' }, created)
    // semana de 22/11: 2x; semana de 29/11: 1x até agora
    for (const d of ['2026-11-23', '2026-11-25', '2026-11-30']) habitLogs.set(h.id, d, 1)
    const idx = indexLogs(habitLogs.list())
    expect(weekCount(idx, h, T)).toBe(1)
    expect(streak(idx, h, T)).toEqual({ count: 1, unit: 'semana' })
    habitLogs.set(h.id, T, 1)
    expect(streak(indexLogs(habitLogs.list()), h, T).count).toBe(2)
  })

  it('taxa dos últimos 30 dias começa na criação', () => {
    const h = habitsStore.add({ name: 'Ler', icon: 'book', color: 'violeta', schedule: { kind: 'daily' }, target: 1, unit: '' }, new Date(2026, 11, 1, 8))
    habitLogs.set(h.id, '2026-12-01', 1)
    habitLogs.set(h.id, '2026-12-02', 1)
    expect(completionRate(indexLogs(habitLogs.list()), h, T)).toEqual({ pct: 50, done: 2, expected: 4 })
  })

  it('marcar dias antes da criação conta na sequência', () => {
    const h = habitsStore.add({ name: 'Ler', icon: 'book', color: 'violeta', schedule: { kind: 'daily' }, target: 1, unit: '' }, new Date(2026, 11, 4, 8))
    habitLogs.set(h.id, '2026-12-02', 1)
    habitLogs.set(h.id, '2026-12-03', 1)
    const idx = indexLogs(habitLogs.list())
    expect(streak(idx, h, T).count).toBe(2)
    expect(completionRate(idx, h, T)).toEqual({ pct: 67, done: 2, expected: 3 })
  })

  it('excluir apaga o histórico; reordenar', () => {
    const a = water()
    const b = habitsStore.add({ name: 'Ler', icon: 'book', color: 'violeta', schedule: { kind: 'daily' }, target: 1, unit: '' })
    habitLogs.set(a.id, T, 1)
    habitsStore.move(b.id, 0)
    expect(habitsStore.list().map((h) => h.name)).toEqual(['Ler', 'Beber água'])
    habitsStore.remove(a.id)
    expect(habitLogs.list()).toHaveLength(0)
  })
})

describe('rotinas', () => {
  it('cria, marca passos e calcula progresso', () => {
    const r = routinesStore.add({ name: 'Manhã', time: '06:30', days: [5, 1, 1], steps: [{ title: 'Alongar' }, { title: ' ' }, { title: 'Café' }], color: 'rosa' })
    expect(r.days).toEqual([1, 5])
    expect(r.steps.map((s) => s.title)).toEqual(['Alongar', 'Café'])
    expect(isRoutineDay(r, T)).toBe(true)
    expect(isRoutineDay(r, '2026-12-05')).toBe(false)
    routineLogs.toggle(r.id, r.steps[0].id, T)
    expect(routineProgress(r, routineLogs.done(r.id, T))).toEqual({ done: 1, total: 2, complete: false })
    routineLogs.toggle(r.id, r.steps[1].id, T)
    expect(routineProgress(r, routineLogs.done(r.id, T)).complete).toBe(true)
    // um passo removido não conta mais
    routinesStore.update(r.id, { steps: [r.steps[0], { title: 'Meditar' }] })
    expect(routineProgress(routinesStore.get(r.id)!, routineLogs.done(r.id, T))).toMatchObject({ done: 1, total: 2 })
  })

  it('exige passos e dias; pausada sai do dia', () => {
    expect(() => routinesStore.add({ name: 'x', time: null, days: [1], steps: [], color: 'rosa' })).toThrow('passo')
    expect(() => routinesStore.add({ name: 'x', time: null, days: [], steps: [{ title: 'a' }], color: 'rosa' })).toThrow('dia')
    const r = routinesStore.add({ name: 'Noite', time: null, days: [0, 1, 2, 3, 4, 5, 6], steps: [{ title: 'Ler' }], color: 'azul' })
    routinesStore.setArchived(r.id, true)
    expect(isRoutineDay(routinesStore.get(r.id)!, T)).toBe(false)
    expect(describeDays([1, 2, 3, 4, 5])).toBe('Dias úteis')
    expect(describeDays([1, 3])).toBe('seg, qua')
  })
})

describe('notas', () => {
  it('cria, fixa, busca sem acento e não aceita vazia', () => {
    notesStore.add({ title: 'Mercado', body: 'pão, café' }, new Date(2026, 11, 1))
    const b = notesStore.add({ body: 'Ideias para a viagem a Floripa' }, new Date(2026, 11, 2))
    expect(notesStore.list().map((n) => n.title || n.body.slice(0, 6))).toEqual(['Ideias', 'Mercado'])
    notesStore.togglePin(notesStore.list()[1].id)
    expect(notesStore.list()[0].title).toBe('Mercado')
    expect(searchNotes(notesStore.list(), 'CAFE')).toHaveLength(1)
    expect(searchNotes(notesStore.list(), 'floripa')[0].id).toBe(b.id)
    expect(() => notesStore.add({ title: ' ', body: '  ' })).toThrow()
  })
})

describe('tarefas: reordenar e produtividade', () => {
  it('prioridade decide onde a nova entra; arrastar muda a ordem', () => {
    const a = tasksStore.add({ title: 'A', dueOn: T })
    const b = tasksStore.add({ title: 'B', dueOn: T })
    const c = tasksStore.add({ title: 'C', dueOn: T, priority: 3 })
    const order = () => tasksStore.list().map((t) => t.title)
    expect(order()).toEqual(['C', 'A', 'B'])
    tasksStore.reorder([b.id, c.id, a.id])
    expect(order()).toEqual(['B', 'C', 'A'])
    // com horário, a hora manda
    tasksStore.update(a.id, { dueTime: '08:00' })
    expect(order()).toEqual(['A', 'B', 'C'])
  })

  it('resumo da semana', () => {
    const now = (d: string, h = 10) => new Date(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)), h)
    const t1 = tasksStore.add({ title: 'no prazo', dueOn: '2026-12-02' })
    const t2 = tasksStore.add({ title: 'atrasada', dueOn: '2026-12-01' })
    const t3 = tasksStore.add({ title: 'semana passada', dueOn: '2026-11-25' })
    tasksStore.toggleDone(t1.id, now('2026-12-02'))
    tasksStore.toggleDone(t2.id, now('2026-12-03'))
    tasksStore.toggleDone(t3.id, now('2026-11-25'))
    const h = habitsStore.add({ name: 'Ler', icon: 'book', color: 'violeta', schedule: { kind: 'daily' }, target: 1, unit: '' }, created)
    habitLogs.set(h.id, '2026-12-01', 1)
    const s = weekStats(tasksStore.list(), habitsStore.list(), indexLogs(habitLogs.list()), weekDays(T), T)
    expect(s.done).toBe(2)
    expect(s.previous).toBe(1)
    expect(s.onTimePct).toBe(50)
    // 6 dias (dom 29/11 a sex 04/12), 1 feito
    expect(s.habitsPct).toBe(17)
    expect(s.days.find((d) => d.day === '2026-12-03')?.count).toBe(1)
  })
})
