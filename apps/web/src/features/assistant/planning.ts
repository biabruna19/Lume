import { agendaByDay } from '@/features/agenda/agenda-items'
import { addDays, daysBetween, type Day } from '@/features/planner/days'
import type { Task } from '@/features/planner/tasks-store'

import type { Sources } from './queries'

/**
 * "Organize minha semana": distribui tarefas atrasadas (e as importantes sem data)
 * pelos dias mais leves dos próximos 7. Só sugere: cada mudança é confirmada.
 */
export function planWeek(src: Sources, today: Day, maxMoves = 7) {
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const load = new Map(week.map((d) => [d, 0]))
  const agenda = agendaByDay(src, today, week[6], today)
  for (const d of week) for (const it of agenda.get(d) ?? []) if (!it.done && (it.source === 'task' || (it.source === 'event' && it.time))) load.set(d, (load.get(d) ?? 0) + 1)
  // tarefas com data mas sem horário também pesam no dia
  for (const t of src.tasks) if (!t.completedAt && t.dueOn && !t.dueTime && load.has(t.dueOn)) load.set(t.dueOn, (load.get(t.dueOn) ?? 0) + 1)

  const open = src.tasks.filter((t) => !t.completedAt && !t.recurrence)
  const overdue = open.filter((t) => t.dueOn && t.dueOn < today).sort((a, b) => b.priority - a.priority || a.dueOn!.localeCompare(b.dueOn!))
  const undated = open.filter((t) => !t.dueOn && t.priority >= 2).sort((a, b) => b.priority - a.priority)
  const before = week.map((d) => ({ day: d, count: load.get(d) ?? 0 }))
  const moves: { task: Task; to: Day }[] = []
  for (const task of [...overdue, ...undated].slice(0, maxMoves)) {
    // dia mais leve; empate: o mais cedo (alta prioridade vai para os primeiros dias)
    const to = week.reduce((best, d) => ((load.get(d) ?? 0) < (load.get(best) ?? 0) ? d : best), week[0])
    load.set(to, (load.get(to) ?? 0) + 1)
    moves.push({ task, to })
  }
  return { load: before, moves, overdue: overdue.length, undated: undated.length }
}

/** "Me ajude com as prioridades": as tarefas que mais pedem atenção, com o motivo. */
export function topPriorities(src: Sources, today: Day, n = 5) {
  return src.tasks
    .filter((t) => !t.completedAt)
    .map((t) => {
      const late = !!t.dueOn && t.dueOn < today
      const dueToday = t.dueOn === today
      const soon = !!t.dueOn && !late && daysBetween(today, t.dueOn) <= 2
      const score = (late ? 30 : dueToday ? 20 : soon ? 10 : 0) + t.priority * 6
      const why = late ? 'atrasada' : dueToday ? 'para hoje' : soon ? 'vence logo' : t.priority === 3 ? 'prioridade alta' : t.priority === 2 ? 'prioridade média' : 'sem prazo'
      return { task: t, score, why }
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (a.task.dueOn ?? '9').localeCompare(b.task.dueOn ?? '9'))
    .slice(0, n)
}
