import { describe, expect, it } from 'vitest'

import type { CalendarEvent } from '@/features/agenda/events-store'
import type { Recurring } from '@/features/finance/recurring-store'

import { autoRoutine } from './auto-routine'
import type { Task } from './tasks-store'

const T = '2026-12-10' // quinta
const at = '2026-12-01T10:00:00.000Z'
const ev = (o: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e', title: 'Evento', kind: 'appointment', startsOn: '2026-12-01', startTime: null, endsOn: '2026-12-01', endTime: null,
  location: '', notes: '', recurrence: null, amountCents: null, doneDates: [], createdAt: at, updatedAt: at, ...o,
})
const fx = (o: Partial<Recurring>): Recurring => ({
  id: 'f', description: 'Salário', amountCents: 450000, type: 'income', category: 'Salário', methodId: null, day: 5,
  startsOn: '2026-01-01', endsOn: null, generatedThrough: null, createdAt: at, updatedAt: at, ...o,
})
const tk = (o: Partial<Task>) => ({ id: 't', title: 'Regar plantas', dueOn: T, dueTime: null, recurrence: 'FREQ=WEEKLY', completedAt: null, ...o }) as Task

describe('rotina automática (se repete sozinho)', () => {
  it('junta compromissos que repetem, contas fixas e tarefas que repetem', () => {
    const items = autoRoutine({
      events: [
        ev({ id: 'e1', title: 'Vale-transporte', startsOn: '2026-11-10', endsOn: '2026-11-10', recurrence: 'FREQ=MONTHLY' }),
        ev({ id: 'e2', title: 'Consulta única' }), // não repete: fica fora
      ],
      fixed: [fx({ id: 'f1' }), fx({ id: 'f2', description: 'Academia antiga', type: 'expense', endsOn: '2026-06-30' })],
      tasks: [tk({ id: 't1' }), tk({ id: 't2', title: 'Uma vez', recurrence: null })],
      today: T,
    })
    expect(items.map((i) => i.title)).toEqual(['Regar plantas', 'Vale-transporte', 'Salário'])
    expect(items[1]).toMatchObject({ source: 'event', label: 'Compromisso', when: 'Todo mês, dia 10', today: true })
    expect(items[2]).toMatchObject({ source: 'fixed', label: 'Entrada fixa', when: 'Todo mês, dia 5', amountCents: 450000, today: false })
    expect(items[0]).toMatchObject({ source: 'task', today: true })
  })

})
