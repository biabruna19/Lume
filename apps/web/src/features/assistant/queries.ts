import { agendaByDay } from '@/features/agenda/agenda-items'
import type { MoneyAccount } from '@/features/finance/accounts-store'
import { accountBalanceCents } from '@/features/finance/card-cycle'
import { balanceCents, cardIds, inPeriod, openingTotalCents, spendingByCategory, type Period } from '@/features/finance/selectors'
import { goalProgress, isActive, projectProgress, savingPlan } from '@/features/goals/goal-math'
import { billItems, type NotifySources } from '@/features/notifications/notify-items'
import { addDays, dayOf, daysBetween, isDay, toDate, type Day } from '@/features/planner/days'
import { habitIsDoneOn, isDue, parseSchedule, weekCount } from '@/features/planner/habits'
import type { Task } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

/**
 * Consultas do assistente: sempre sobre os dados deste aparelho (os da própria
 * pessoa), com saída enxuta e valores já formatados em reais.
 */
export type Sources = NotifySources
const R = formatCents
const endOfMonth = (day: Day): Day => dayOf(new Date(toDate(day).getFullYear(), toDate(day).getMonth() + 1, 0))
const periodOf = (from: Day, to: Day): Period => ({ from: toDate(from), to: toDate(addDays(to, 1)) })

/** Saldo como no Início: contas cadastradas (ou o total geral, sem contas). */
export function currentBalance(src: Sources, now: Date) {
  const accounts = src.methods.filter((m): m is MoneyAccount => m.kind === 'account')
  return accounts.length ? accounts.reduce((s, a) => s + accountBalanceCents(a, src.txs, now), 0) : balanceCents(src.txs, now, openingTotalCents(src.methods), cardIds(src.methods))
}

export function monthSummary(src: Sources, month: string, now: Date) {
  const [y, m] = month.split('-').map(Number)
  const p = { from: new Date(y, m - 1, 1), to: new Date(y, m, 1) }
  const txs = inPeriod(src.txs, p).filter((t) => new Date(t.occurredAt) <= now)
  const income = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amountCents, 0)
  const spent = spendingByCategory(txs, p)
  return {
    mes: month,
    saldo_atual: R(currentBalance(src, now)),
    entradas: R(income),
    saidas: R(spent.totalCents),
    resultado: R(income - spent.totalCents),
    por_categoria: spent.rows.slice(0, 10).map((r) => ({ categoria: r.category, valor: R(r.cents), pct: r.pct })),
    lancamentos: txs.length,
  }
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function spending(src: Sources, from: Day, to: Day, now: Date, category?: string, search?: string) {
  const cat = category ? fold(category) : null
  const q = search ? fold(search) : null
  const list = inPeriod(src.txs, periodOf(from, to)).filter(
    (t) => t.type === 'expense' && new Date(t.occurredAt) <= now && (!cat || fold(t.category) === cat) && (!q || fold(t.description).includes(q)),
  )
  const total = list.reduce((s, t) => s + t.amountCents, 0)
  return {
    totalCents: total,
    de: from,
    ate: to,
    total: R(total),
    quantidade: list.length,
    maiores: [...list].sort((a, b) => b.amountCents - a.amountCents).slice(0, 8).map((t) => ({ data: dayOf(new Date(t.occurredAt)), descricao: t.description, valor: R(t.amountCents), categoria: t.category })),
  }
}

export function billsDue(src: Sources, today: Day, days: number) {
  const items = billItems(src, addDays(today, -60), addDays(today, days), today)
  const row = (it: (typeof items)[number]) => ({ dia: it.day, titulo: it.title, valor: it.amountCents ? R(it.amountCents) : null, fatura: it.source === 'statement' })
  const late = items.filter((it) => it.day < today && it.overdue)
  const soon = items.filter((it) => it.day >= today)
  const sum = (l: typeof items) => l.reduce((s, it) => s + (it.amountCents ?? 0), 0)
  return { atrasadas: late.map(row), a_vencer: soon.map(row), total_a_vencer: R(sum(soon)), total_atrasado: R(sum(late)), totalCents: sum(soon) + sum(late), count: late.length + soon.length, lateCount: late.length }
}

/**
 * Quanto dá para gastar até `until`: saldo das contas menos contas (vencimentos da
 * Agenda) não pagas até o fim do mês, dividido igualmente pelos dias que faltam.
 * Compras no cartão só saem do saldo quando a fatura é paga; as faturas em aberto
 * não são descontadas aqui.
 */
export function freeToSpend(src: Sources, now: Date, until: Day) {
  const today = dayOf(now)
  const monthEnd = endOfMonth(today)
  const end = until < today ? today : until > monthEnd ? monthEnd : until
  const balance = currentBalance(src, now)
  const bills = billItems(src, addDays(today, -60), monthEnd, today).filter((it) => it.source === 'event')
  const committed = bills.reduce((s, it) => s + (it.amountCents ?? 0), 0)
  const available = Math.max(0, balance - committed)
  const daysLeft = daysBetween(today, monthEnd) + 1
  const perDay = Math.floor(available / daysLeft)
  const periodDays = daysBetween(today, end) + 1
  return {
    balanceCents: balance,
    committedCents: committed,
    perDayCents: perDay,
    periodCents: perDay * periodDays,
    periodDays,
    saldo: R(balance),
    contas_ate_fim_do_mes: R(committed),
    contas: bills.map((b) => ({ dia: b.day, titulo: b.title, valor: b.amountCents ? R(b.amountCents) : null })),
    dias_ate_fim_do_mes: daysLeft,
    por_dia: R(perDay),
    ate: end,
    dias_no_periodo: periodDays,
    pode_gastar_no_periodo: R(perDay * periodDays),
    observacao: until > monthEnd ? 'O cálculo vai até o fim deste mês (o próximo mês depende das entradas).' : undefined,
  }
}

export function agenda(src: Sources, from: Day, to: Day, today: Day) {
  const last = daysBetween(from, to) > 30 ? addDays(from, 30) : to
  const out: { dia: Day; hora: string | null; titulo: string; tipo: string; valor?: string; feito: boolean; atrasado: boolean }[] = []
  for (const [d, list] of agendaByDay(src, from, last, today))
    for (const it of list) if ((it.part?.n ?? 1) === 1) out.push({ dia: d, hora: it.time, titulo: it.title, tipo: it.kind, ...(it.amountCents ? { valor: R(it.amountCents) } : {}), feito: it.done, atrasado: it.overdue })
  return { de: from, ate: last, itens: out.slice(0, 120) }
}

export type TaskFilter = 'hoje' | 'atrasadas' | 'semana' | 'sem_data' | 'todas'
const PRIORITY = ['nenhuma', 'baixa', 'média', 'alta']

export function openTasks(src: Sources, filter: TaskFilter, today: Day): Task[] {
  const open = src.tasks.filter((t) => !t.completedAt)
  const week = addDays(today, 6)
  const pick: Record<TaskFilter, (t: Task) => boolean> = {
    hoje: (t) => t.dueOn === today,
    atrasadas: (t) => !!t.dueOn && t.dueOn < today,
    semana: (t) => !!t.dueOn && t.dueOn >= today && t.dueOn <= week,
    sem_data: (t) => !t.dueOn,
    todas: () => true,
  }
  return open.filter(pick[filter]).sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999') || b.priority - a.priority)
}

export const taskRow = (t: Task) => ({ id: t.id, titulo: t.title, data: t.dueOn, hora: t.dueTime, prioridade: PRIORITY[t.priority], repete: !!t.recurrence })

export function habitsToday(src: Sources, today: Day) {
  return src.habits
    .filter((h) => !h.archivedAt)
    .map((h) => {
      const s = parseSchedule(h.schedule)
      return { nome: h.name, esperado_hoje: isDue(h, today), feito_hoje: habitIsDoneOn(src.habitIdx, h, today), nesta_semana: weekCount(src.habitIdx, h, today), meta_semanal: s?.kind === 'weekly' ? s.times : undefined }
    })
}

export function goalsView(src: Sources, today: Day) {
  const goals = src.goals.filter(isActive).map((g) => {
    const p = goalProgress(g, src.contributions, src.tasks)
    const plan = p.remainingCents !== undefined ? savingPlan(p.remainingCents, today, g.targetOn) : null
    return {
      nome: g.name,
      tipo: g.kind === 'financial' ? 'financeira' : 'pessoal',
      progresso_pct: p.pct,
      ...(g.kind === 'financial' ? { guardado: R(p.savedCents ?? 0), objetivo: R(g.targetCents ?? 0), falta: R(p.remainingCents ?? 0) } : { etapas_feitas: p.done, etapas_total: p.total }),
      prazo: g.targetOn,
      ...(plan?.status === 'ok' ? { guardar_por_mes: R(plan.perMonthCents), guardar_por_semana: R(plan.perWeekCents) } : plan?.status === 'late' ? { atrasada_ha_dias: plan.days } : {}),
    }
  })
  const projects = (src.projects ?? []).filter(isActive).map((p) => {
    const pr = projectProgress(p, src.tasks)
    return { nome: p.name, progresso_pct: pr.pct, tarefas_feitas: pr.done, tarefas_total: pr.total, entrega: p.endsOn }
  })
  return { metas: goals, projetos: projects }
}

/** Valida datas vindas de fora (IA ou texto). */
export const validDay = (v: unknown): v is Day => isDay(v)
