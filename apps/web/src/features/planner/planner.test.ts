import { beforeEach, describe, expect, it } from 'vitest'

import { addDays, addMonthsClamped, weekStart } from './days'
import { parseTask, shortDay } from './parse-task'
import { describeRecurrence, firstOccurrence, nextOccurrence, parseRRule, toRRule } from './recurrence'
import { listsStore, tasksStore } from './tasks-store'

// quinta-feira, 03/12/2026
const today = new Date(2026, 11, 3, 10)
const T = '2026-12-03'

describe('datas do planner', () => {
  it('soma dias e meses sem errar em meses curtos', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonthsClamped('2026-02-28', 1, 31)).toBe('2026-03-31')
    expect(weekStart(T)).toBe('2026-11-29')
  })
})

describe('recorrência', () => {
  it('lê e escreve a regra', () => {
    const r = { freq: 'weekly' as const, interval: 2, byDay: [3, 1] }
    expect(toRRule(r)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE')
    expect(parseRRule('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE')).toEqual({ freq: 'weekly', interval: 2, byDay: [1, 3] })
    expect(parseRRule('FREQ=HOURLY')).toBeNull()
    expect(parseRRule('FREQ=DAILY;BYDAY=XX')).toBeNull()
    expect(parseRRule('FREQ=DAILY;INTERVAL=0')).toBeNull()
  })

  it('calcula a próxima ocorrência', () => {
    expect(nextOccurrence({ freq: 'daily', interval: 1 }, T)).toBe('2026-12-04')
    expect(nextOccurrence({ freq: 'daily', interval: 3 }, T)).toBe('2026-12-06')
    // quinta → próxima seg/qua
    expect(nextOccurrence({ freq: 'weekly', interval: 1, byDay: [1, 3] }, T)).toBe('2026-12-07')
    expect(nextOccurrence({ freq: 'weekly', interval: 1, byDay: [1, 3] }, '2026-12-07')).toBe('2026-12-09')
    // semanal sem dias: mesmo dia da semana
    expect(nextOccurrence({ freq: 'weekly', interval: 1 }, T)).toBe('2026-12-10')
    // a cada 2 semanas, segunda: pula uma semana
    expect(nextOccurrence({ freq: 'weekly', interval: 2, byDay: [1] }, '2026-12-07')).toBe('2026-12-21')
    // dia útil: sexta → segunda
    expect(nextOccurrence({ freq: 'weekly', interval: 1, byDay: [1, 2, 3, 4, 5] }, '2026-12-04')).toBe('2026-12-07')
    // mensal dia 31 volta ao 31 depois de fevereiro
    expect(nextOccurrence({ freq: 'monthly', interval: 1, byMonthDay: 31 }, '2027-01-31')).toBe('2027-02-28')
    expect(nextOccurrence({ freq: 'monthly', interval: 1, byMonthDay: 31 }, '2027-02-28')).toBe('2027-03-31')
    expect(nextOccurrence({ freq: 'yearly', interval: 1 }, '2028-02-29')).toBe('2029-02-28')
  })

  it('primeira ocorrência e descrição', () => {
    expect(firstOccurrence({ freq: 'weekly', interval: 1, byDay: [1] }, T)).toBe('2026-12-07')
    expect(firstOccurrence({ freq: 'weekly', interval: 1, byDay: [4] }, T)).toBe(T)
    expect(describeRecurrence({ freq: 'weekly', interval: 1, byDay: [1, 2, 3, 4, 5] })).toBe('Dias úteis')
    expect(describeRecurrence({ freq: 'weekly', interval: 1, byDay: [6] })).toBe('Todo sábado')
    expect(describeRecurrence({ freq: 'weekly', interval: 1, byDay: [1, 3] })).toBe('Toda semana (seg, qua)')
    expect(describeRecurrence({ freq: 'monthly', interval: 1 }, '2026-12-10')).toBe('Todo mês, dia 10')
    expect(describeRecurrence({ freq: 'daily', interval: 2 })).toBe('A cada 2 dias')
  })
})

describe('criar tarefa escrevendo', () => {
  const p = (s: string, lists: { id: string; name: string }[] = []) => parseTask(s, { today, lists })

  it('só o título', () => {
    expect(p('Comprar pão')).toEqual({ title: 'Comprar pão', dueOn: null, dueTime: null, recurrence: null, priority: 0, listId: null })
    expect(p('   ')).toBeNull()
  })

  it('datas faladas', () => {
    expect(p('Ligar para o banco amanhã às 15h')).toMatchObject({ title: 'Ligar para o banco', dueOn: '2026-12-04', dueTime: '15:00' })
    expect(p('Entregar relatório hoje')).toMatchObject({ title: 'Entregar relatório', dueOn: T })
    expect(p('Dentista depois de amanhã 9h30')).toMatchObject({ title: 'Dentista', dueOn: '2026-12-05', dueTime: '09:30' })
    expect(p('Reunião na segunda 14:00')).toMatchObject({ title: 'Reunião', dueOn: '2026-12-07', dueTime: '14:00' })
    // hoje é quinta: "quinta" é hoje; "próxima quinta" é daqui a 7 dias
    expect(p('Pilates quinta')).toMatchObject({ dueOn: T })
    expect(p('Pilates próxima quinta')).toMatchObject({ dueOn: '2026-12-10' })
    expect(p('Pagar IPVA dia 15')).toMatchObject({ title: 'Pagar IPVA', dueOn: '2026-12-15' })
    expect(p('Renovar CNH dia 2')).toMatchObject({ dueOn: '2027-01-02' })
    expect(p('Aniversário da Ana 20/01')).toMatchObject({ title: 'Aniversário da Ana', dueOn: '2027-01-20' })
    expect(p('Prova 10/12')).toMatchObject({ dueOn: '2026-12-10' })
    expect(p('Viagem 31/02')).toMatchObject({ title: 'Viagem 31/02', dueOn: null })
  })

  it('horário sem data é para hoje', () => {
    expect(p('Tomar remédio 22h')).toMatchObject({ title: 'Tomar remédio', dueOn: T, dueTime: '22:00' })
    expect(p('Buscar o Pedro às 18')).toMatchObject({ title: 'Buscar o Pedro', dueTime: '18:00' })
  })

  it('números que não são horário ficam no título', () => {
    expect(p('Comprar 2 pacotes de café')).toMatchObject({ title: 'Comprar 2 pacotes de café', dueTime: null })
    expect(p('Ler 30 páginas')).toMatchObject({ title: 'Ler 30 páginas', dueOn: null })
  })

  it('repetição', () => {
    expect(p('Academia toda segunda e quarta 7h')).toMatchObject({ title: 'Academia', recurrence: 'FREQ=WEEKLY;BYDAY=MO,WE', dueOn: '2026-12-07', dueTime: '07:00' })
    expect(p('Beber água todo dia')).toMatchObject({ title: 'Beber água', recurrence: 'FREQ=DAILY', dueOn: T })
    expect(p('Pagar aluguel todo dia 10')).toMatchObject({ title: 'Pagar aluguel', recurrence: 'FREQ=MONTHLY;BYMONTHDAY=10', dueOn: '2026-12-10' })
    expect(p('Fatura todo dia 1')).toMatchObject({ recurrence: 'FREQ=MONTHLY;BYMONTHDAY=1', dueOn: '2027-01-01' })
    expect(p('Revisar metas toda semana')).toMatchObject({ recurrence: 'FREQ=WEEKLY;BYDAY=TH', dueOn: T })
    expect(p('Planejar a semana todo domingo')).toMatchObject({ recurrence: 'FREQ=WEEKLY;BYDAY=SU', dueOn: '2026-12-06' })
    expect(p('Responder e-mails dias úteis')).toMatchObject({ title: 'Responder e-mails', recurrence: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' })
    expect(p('Trocar filtro a cada 3 meses')).toMatchObject({ recurrence: 'FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=3', dueOn: T })
  })

  it('prioridade e lista', () => {
    const lists = [{ id: 'l1', name: 'Casa' }, { id: 'l2', name: 'Trabalho Novo' }]
    expect(p('Pagar boleto !alta', lists)).toMatchObject({ title: 'Pagar boleto', priority: 3 })
    expect(p('Pagar boleto urgente', lists)).toMatchObject({ title: 'Pagar boleto', priority: 3 })
    expect(p('Ver e-mail !!', lists)).toMatchObject({ title: 'Ver e-mail', priority: 2 })
    expect(p('Comprar pão #casa', lists)).toMatchObject({ title: 'Comprar pão', listId: 'l1' })
    expect(p('Enviar proposta #trabalhonovo amanhã', lists)).toMatchObject({ title: 'Enviar proposta', listId: 'l2', dueOn: '2026-12-04' })
    // lista que não existe fica no texto
    expect(p('Ver série #lazer', lists)).toMatchObject({ title: 'Ver série #lazer', listId: null })
  })

  it('rótulo curto do dia', () => {
    expect(shortDay(T, T)).toBe('Hoje')
    expect(shortDay('2026-12-04', T)).toBe('Amanhã')
    expect(shortDay('2026-12-07', T)).toBe('seg, 07/12')
    expect(shortDay('2026-12-25', T)).toBe('25/12')
    expect(shortDay('2027-01-02', T)).toBe('02/01/2027')
  })
})

describe('tarefas', () => {
  beforeEach(() => {
    localStorage.clear()
    tasksStore.reset()
  })

  it('cria, edita, conclui e exclui', () => {
    const t = tasksStore.add({ title: '  Estudar  ', priority: 2 }, today)
    expect(t).toMatchObject({ title: 'Estudar', dueOn: null, completedAt: null })
    tasksStore.update(t.id, { dueOn: T, dueTime: '08:00', notes: 'cap. 3' })
    expect(tasksStore.get(t.id)).toMatchObject({ dueOn: T, dueTime: '08:00', notes: 'cap. 3', synced: false })
    tasksStore.toggleDone(t.id, today)
    expect(tasksStore.get(t.id)?.completedAt).toBeTruthy()
    tasksStore.toggleDone(t.id, today)
    expect(tasksStore.get(t.id)?.completedAt).toBeNull()
    tasksStore.remove(t.id)
    expect(tasksStore.list()).toHaveLength(0)
  })

  it('recusa dados inválidos', () => {
    expect(() => tasksStore.add({ title: '   ' })).toThrow()
    expect(() => tasksStore.add({ title: 'x', dueOn: '2026-02-30' })).toThrow()
    // horário sem data é descartado
    expect(tasksStore.add({ title: 'x', dueTime: '10:00' }).dueTime).toBeNull()
  })

  it('repetir sem data começa hoje', () => {
    const t = tasksStore.add({ title: 'Ler', recurrence: 'FREQ=DAILY' }, today)
    expect(t.dueOn).toBe(T)
  })

  it('concluir recorrente cria a próxima; desmarcar desfaz', () => {
    const t = tasksStore.add({ title: 'Academia', dueOn: T, recurrence: 'FREQ=WEEKLY;BYDAY=MO,TH', subtasks: [{ id: 's', title: 'Alongar', done: true }] }, today)
    tasksStore.toggleDone(t.id, today)
    const done = tasksStore.get(t.id)!
    const next = tasksStore.get(done.nextId)!
    expect(next).toMatchObject({ title: 'Academia', dueOn: '2026-12-07', completedAt: null, recurrence: t.recurrence })
    expect(next.subtasks[0].done).toBe(false)
    // concluir de novo não duplica
    tasksStore.toggleDone(t.id, today)
    tasksStore.toggleDone(t.id, today)
    expect(tasksStore.list().filter((x) => x.title === 'Academia')).toHaveLength(2)
    tasksStore.toggleDone(t.id, today)
    expect(tasksStore.list()).toHaveLength(1)
  })

  it('recorrente atrasada: a próxima já é futura', () => {
    const t = tasksStore.add({ title: 'Remédio', dueOn: '2026-11-25', recurrence: 'FREQ=DAILY' }, today)
    tasksStore.toggleDone(t.id, today)
    expect(tasksStore.get(tasksStore.get(t.id)!.nextId)?.dueOn).toBe('2026-12-04')
  })

  it('reabrir mantém a próxima se ela já foi mexida', () => {
    const t = tasksStore.add({ title: 'Relatório', dueOn: T, recurrence: 'FREQ=MONTHLY' }, today)
    tasksStore.toggleDone(t.id, today)
    const nextId = tasksStore.get(t.id)!.nextId!
    tasksStore.update(nextId, { notes: 'anexar planilha' }, new Date(2026, 11, 3, 11))
    tasksStore.toggleDone(t.id, today)
    expect(tasksStore.get(nextId)).toBeTruthy()
  })

  it('reagenda em lote', () => {
    const a = tasksStore.add({ title: 'A', dueOn: '2026-12-01', dueTime: '09:00' })
    const b = tasksStore.add({ title: 'B', dueOn: '2026-12-02', recurrence: 'FREQ=DAILY' })
    tasksStore.reschedule([a.id, b.id], T)
    expect(tasksStore.get(a.id)).toMatchObject({ dueOn: T, dueTime: '09:00' })
    // sem data: perde horário e repetição
    tasksStore.reschedule([b.id], null)
    expect(tasksStore.get(b.id)).toMatchObject({ dueOn: null, recurrence: null })
  })

  it('subtarefas', () => {
    const t = tasksStore.add({ title: 'Mudança', subtasks: [{ id: 'a', title: 'Caixas', done: false }, { id: 'b', title: '  ', done: false }] })
    expect(t.subtasks).toHaveLength(1)
    tasksStore.toggleSubtask(t.id, 'a')
    expect(tasksStore.get(t.id)?.subtasks[0].done).toBe(true)
  })

  it('listas: excluir deixa as tarefas sem lista', () => {
    const l = listsStore.add('  Casa  ', 'verde')
    expect(l.name).toBe('Casa')
    const t = tasksStore.add({ title: 'Lavar louça', listId: l.id })
    expect(t.listId).toBe(l.id)
    listsStore.remove(l.id)
    expect(tasksStore.get(t.id)?.listId).toBeNull()
    expect(listsStore.list()).toHaveLength(0)
    // lista que não existe não é aceita
    expect(tasksStore.add({ title: 'x', listId: 'nada' }).listId).toBeNull()
  })

  it('ordena por data, horário e prioridade', () => {
    tasksStore.add({ title: 'sem data' })
    tasksStore.add({ title: 'tarde', dueOn: T, dueTime: '15:00' })
    tasksStore.add({ title: 'baixa', dueOn: T, priority: 1 })
    tasksStore.add({ title: 'alta', dueOn: T, priority: 3 })
    tasksStore.add({ title: 'manhã', dueOn: T, dueTime: '08:00' })
    tasksStore.add({ title: 'ontem', dueOn: '2026-12-02' })
    expect(tasksStore.list().map((t) => t.title)).toEqual(['ontem', 'manhã', 'tarde', 'alta', 'baixa', 'sem data'])
  })

  it('lápide só para o que já estava no banco', () => {
    const t = tasksStore.add({ title: 'a' })
    tasksStore.remove(t.id)
    expect(tasksStore.pendingDeletes()).toEqual([])
    tasksStore.replaceFromServer([{ ...t, id: 'srv' }])
    tasksStore.remove('srv')
    expect(tasksStore.pendingDeletes()).toEqual(['srv'])
    tasksStore.replaceFromServer([{ ...t, id: 'srv' }])
    expect(tasksStore.list()).toHaveLength(0)
  })
})
