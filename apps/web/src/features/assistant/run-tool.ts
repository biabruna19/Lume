import { addDays, dayOf, isDay } from '@/features/planner/days'
import { monthKey } from '@/features/report/monthly-report'
import { formatCents } from '@/lib/money'

import { ACTION_NAMES, READ_NAMES } from '../../../../../supabase/functions/_shared/assistant-tools'
import { prepareAction, type AssistantAction } from './actions'
import { buildInsights, futureInstallments, recurringCharges } from './insights'
import { agenda, billsDue, freeToSpend, goalsView, habitsToday, monthSummary, openTasks, spending, taskRow, type Sources, type TaskFilter } from './queries'

export type ToolContext = { src: Sources; now: Date; monthlyLimitCents: number | null }
export type ToolOutcome = { kind: 'data'; data: unknown } | { kind: 'action'; action: AssistantAction } | { kind: 'error'; message: string }

const FILTERS: TaskFilter[] = ['hoje', 'atrasadas', 'semana', 'sem_data', 'todas']
const need = (v: unknown, field: string) => {
  if (!isDay(v)) throw new Error(`${field} inválida (use AAAA-MM-DD).`)
  return v
}

function read(name: string, input: Record<string, unknown>, { src, now, monthlyLimitCents }: ToolContext): unknown {
  const today = dayOf(now)
  switch (name) {
    case 'resumo_financeiro': {
      const mes = typeof input.mes === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(input.mes) ? input.mes : monthKey(now)
      return monthSummary(src, mes, now)
    }
    case 'gastos': {
      const de = need(input.de, 'Data inicial')
      const ate = need(input.ate, 'Data final')
      if (ate < de) throw new Error('A data final vem antes da inicial.')
      const r = spending(src, de, ate, now, typeof input.categoria === 'string' ? input.categoria : undefined, typeof input.busca === 'string' ? input.busca : undefined)
      return { de: r.de, ate: r.ate, total: r.total, quantidade: r.quantidade, maiores: r.maiores }
    }
    case 'contas_a_vencer': {
      const dias = Number.isInteger(input.dias) ? Math.min(90, Math.max(1, input.dias as number)) : 7
      const r = billsDue(src, today, dias)
      return { dias, atrasadas: r.atrasadas, a_vencer: r.a_vencer, total_a_vencer: r.total_a_vencer, total_atrasado: r.total_atrasado }
    }
    case 'quanto_posso_gastar': {
      const r = freeToSpend(src, now, need(input.ate, 'Data'))
      return { saldo: r.saldo, contas_ate_fim_do_mes: r.contas_ate_fim_do_mes, contas: r.contas, dias_ate_fim_do_mes: r.dias_ate_fim_do_mes, por_dia: r.por_dia, ate: r.ate, dias_no_periodo: r.dias_no_periodo, pode_gastar_no_periodo: r.pode_gastar_no_periodo, observacao: r.observacao }
    }
    case 'agenda': {
      const de = need(input.de, 'Data inicial')
      const ate = need(input.ate, 'Data final')
      if (ate < de) throw new Error('A data final vem antes da inicial.')
      return agenda(src, de, ate, today)
    }
    case 'tarefas': {
      const filtro = FILTERS.includes(input.filtro as TaskFilter) ? (input.filtro as TaskFilter) : 'todas'
      const list = openTasks(src, filtro, today)
      return { filtro, total: list.length, tarefas: list.slice(0, 40).map(taskRow) }
    }
    case 'habitos':
      return { hoje: today, habitos: habitsToday(src, today) }
    case 'metas':
      return goalsView(src, today)
    case 'dicas_de_economia':
      return {
        dicas: buildInsights(src.txs, now, monthlyLimitCents).map((i) => i.text),
        cobrancas_recorrentes: recurringCharges(src.txs, now).slice(0, 10).map((r) => ({ nome: r.name, por_mes: formatCents(r.monthlyCents) })),
        parcelas_futuras: futureInstallments(src.txs, now).map((f) => ({ mes: f.month, valor: formatCents(f.cents) })),
        proximos_30_dias: (({ total_a_vencer, a_vencer }) => ({ total_a_vencer, quantidade: a_vencer.length }))(billsDue(src, today, 30)),
        semana_que_vem: addDays(today, 7),
      }
  }
  throw new Error('Ferramenta desconhecida.')
}

/** Executa uma ferramenta pedida pela IA. Ações só são preparadas (nunca gravadas aqui). */
export function runTool(name: string, rawInput: unknown, ctx: ToolContext): ToolOutcome {
  const input = rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput) ? (rawInput as Record<string, unknown>) : {}
  try {
    if (READ_NAMES.has(name)) return { kind: 'data', data: read(name, input, ctx) }
    if (ACTION_NAMES.has(name)) return { kind: 'action', action: prepareAction(name, input, ctx.now) }
    return { kind: 'error', message: 'Ferramenta desconhecida.' }
  } catch (e) {
    return { kind: 'error', message: e instanceof Error ? e.message : 'Não foi possível consultar.' }
  }
}
