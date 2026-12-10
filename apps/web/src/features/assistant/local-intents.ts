import { parseEvent } from '@/features/agenda/parse-event'
import { expenseCategories } from '@/features/finance/categories'
import { toCents } from '@/features/finance/parse-entry'
import type { GoalIcon, GoalInput } from '@/features/goals/goals-store'
import { addDays, dayOf, weekday, weekStart, type Day } from '@/features/planner/days'
import { parseTask, shortDay } from '@/features/planner/parse-task'
import { monthKey, monthName } from '@/features/report/monthly-report'
import { formatCents } from '@/lib/money'

import { prepareEntry, type AssistantAction } from './actions'
import { buildInsights } from './insights'
import { planWeek, topPriorities } from './planning'
import { agenda, billsDue, freeToSpend, goalsView, habitsToday, monthSummary, openTasks, spending, type Sources } from './queries'

/**
 * Respostas sem IA para os pedidos simples (regras determinísticas, como pede a
 * especificação): funcionam offline, na hora e sem enviar nada a ninguém.
 * Quando nenhuma regra reconhece o pedido, devolve null (aí entra a IA, se ligada).
 */
export type Button = { label: string; kind: 'link'; url: string } | { label: string; kind: 'goal-editor'; draft: Partial<GoalInput> }
export type Awaiting = { kind: 'task-title'; dueOn: Day | null; dueTime: string | null }
export type Reply = { text: string; actions?: AssistantAction[]; buttons?: Button[]; awaiting?: Awaiting }
export type LocalContext = { src: Sources; now: Date; monthlyLimitCents: number | null; awaiting?: Awaiting | null }

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
const R = formatCents
const NUMBERS: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, quinze: 15, vinte: 20, trinta: 30, sessenta: 60, noventa: 90 }
const list = (rows: string[], max = 8) => rows.slice(0, max).map((r) => `- ${r}`).join('\n') + (rows.length > max ? `\n- e mais ${rows.length - max}` : '')

/** "próximos 7 dias", "sete dias", "esta semana", "este mês". */
function daysAhead(q: string, fallback = 7) {
  const m = /(\d{1,2}|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quinze|vinte|trinta|sessenta|noventa)\s+dias/.exec(q)
  if (m) return Math.min(90, Math.max(1, NUMBERS[m[1]] ?? Number(m[1])))
  if (/\bsemana\b/.test(q)) return 7
  if (/\bmes\b/.test(q)) return 30
  if (/\bhoje\b/.test(q)) return 0
  if (/\bamanha\b/.test(q)) return 1
  return fallback
}

const CATEGORY_WORDS: [RegExp, string][] = [
  [/\b(alimentacao|comida|comer|restaurantes?|lanches?|delivery|ifood|mercados?|supermercados?)\b/, 'Alimentação'],
  [/\b(transportes?|uber|99|onibus|metro|gasolina|combustivel|estacionamento)\b/, 'Transporte'],
  [/\b(moradia|aluguel|condominio|casa)\b/, 'Moradia'],
  [/\b(contas|luz|agua|internet|telefone|celular)\b/, 'Contas'],
  [/\b(saude|farmacia|remedios?|medicos?|consultas?)\b/, 'Saúde'],
  [/\b(educacao|cursos?|faculdade|escola|livros?)\b/, 'Educação'],
  [/\b(lazer|cinema|shows?|bares?|festas?)\b/, 'Lazer'],
  [/\b(compras|roupas?|shopping)\b/, 'Compras'],
  [/\b(assinaturas?|streaming|netflix|spotify)\b/, 'Assinaturas'],
  [/\b(viagens?|passagens?|hoteis?|hotel)\b/, 'Viagens'],
]

function periodFrom(q: string, now: Date): { from: Day; to: Day; label: string } {
  const today = dayOf(now)
  if (/\bmes passado\b/.test(q)) {
    const from = dayOf(new Date(now.getFullYear(), now.getMonth() - 1, 1))
    return { from, to: dayOf(new Date(now.getFullYear(), now.getMonth(), 0)), label: `em ${monthName(monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1)), false)}` }
  }
  if (/\bsemana passada\b/.test(q)) return { from: addDays(weekStart(today), -7), to: addDays(weekStart(today), -1), label: 'na semana passada' }
  if (/\bsemana\b/.test(q)) return { from: weekStart(today), to: today, label: 'nesta semana' }
  if (/\bontem\b/.test(q)) return { from: addDays(today, -1), to: addDays(today, -1), label: 'ontem' }
  if (/\bhoje\b/.test(q)) return { from: today, to: today, label: 'hoje' }
  if (/\bano\b/.test(q)) return { from: `${today.slice(0, 4)}-01-01`, to: today, label: 'neste ano' }
  return { from: `${today.slice(0, 8)}01`, to: today, label: 'neste mês' }
}

function goalIcon(name: string): GoalIcon {
  const n = fold(name)
  if (/viage|ferias|passage/.test(n)) return 'trip'
  if (/reserva|emergencia/.test(n)) return 'emergency'
  if (/curso|faculdade|estud/.test(n)) return 'course'
  if (/mudanca|casa|apartamento/.test(n)) return 'move'
  if (/saude|cirurgia|tratamento/.test(n)) return 'health'
  if (/notebook|celular|carro|moto|comprar|tv|computador/.test(n)) return 'purchase'
  return 'other'
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function answerLocally(input: string, ctx: LocalContext): Reply | null {
  const raw = input.trim().replace(/[.!]+$/, '')
  const q = fold(raw)
  const { src, now } = ctx
  const today = dayOf(now)
  if (!q) return null

  // resposta a "qual o nome da tarefa?"
  if (ctx.awaiting?.kind === 'task-title' && q.length <= 200 && !/\?$/.test(raw)) {
    const a = ctx.awaiting
    const parsed = parseTask(raw, { today: now })
    if (parsed) {
      const dueOn = parsed.dueOn ?? a.dueOn
      return { text: 'Preparei a tarefa. Confira e confirme:', actions: [{ kind: 'task', input: { title: parsed.title, dueOn, dueTime: parsed.dueTime ?? a.dueTime, priority: parsed.priority, notes: '', recurrence: parsed.recurrence } }] }
    }
  }

  // ajuda
  if (/^(ajuda|help|o que (voce|vc) (faz|sabe fazer|pode fazer)|como (te )?usar)/.test(q)) return { text: HELP }

  // registrar lançamento: "Registre Mc Donalds - 80 reais", "gastei 50 no uber"
  let m = /^(?:registr(?:e|ar|a)|lanc(?:e|ar|a)|anot(?:e|ar|a)\s+(?:um\s+|uma\s+)?(?:gasto|despesa|entrada)|adicion(?:e|ar)\s+(?:um\s+|uma\s+)?(?:gasto|despesa|entrada))(?:\s+(?:um|uma|o|a)\s+(?:gasto|despesa|entrada|lancamento))?[:\s-]+/.exec(q)
  if (m || /^(gastei|paguei|comprei)\b/.test(q)) {
    const rest = m ? raw.slice(m[0].length) : raw.replace(/^(gastei|paguei)\s+/i, '')
    try {
      return { text: 'Entendi assim. Confira e confirme:', actions: [prepareEntry(rest, now)] }
    } catch (e) {
      return { text: e instanceof Error ? e.message : 'Não entendi o lançamento.' }
    }
  }

  // tarefa: "Adicione uma tarefa para amanhã às 10h"
  m = /^(?:adicion(?:e|ar|a)|cri(?:e|ar|a)|anot(?:e|ar|a)|coloc(?:a|ar|que)|nova)\s+(?:uma\s+)?tarefa\b\s*(?::|-)?\s*/.exec(q) ?? /^(?:me\s+)?lembr(?:e|ar)(?:-me|\s+me)?\s+de\s+/.exec(q)
  if (m) {
    const rest = raw.slice(m[0].length)
    const parsed = rest.trim() ? parseTask(rest, { today: now }) : null
    const onlyWhen = parsed && /^(para|pra)?\s*$/i.test(parsed.title.trim())
    if (parsed && !onlyWhen && !/^(para|pra)$/i.test(parsed.title)) {
      return { text: 'Preparei a tarefa. Confira e confirme:', actions: [{ kind: 'task', input: { title: parsed.title, dueOn: parsed.dueOn, dueTime: parsed.dueTime, priority: parsed.priority, notes: '', recurrence: parsed.recurrence } }] }
    }
    // só disse quando: pergunta o quê
    const when = parseTask(`x ${rest}`, { today: now })
    const dueOn = when?.dueOn ?? null
    const dueTime = when?.dueTime ?? null
    const whenText = dueOn ? ` para ${shortDay(dueOn, today).toLowerCase()}${dueTime ? ` às ${dueTime}` : ''}` : ''
    return { text: `Claro! Qual é a tarefa${whenText}?`, awaiting: { kind: 'task-title', dueOn, dueTime } }
  }

  // compromisso: "Marque dentista sexta 15h"
  m = /^(?:marqu(?:e|ar)|agend(?:e|ar|a)|cri(?:e|ar)\s+(?:um\s+)?compromisso|novo\s+compromisso)\s*(?::|-)?\s*/.exec(q)
  if (m) {
    const ev = parseEvent(raw.slice(m[0].length), { today: now })
    if (!ev) return { text: 'Me diga o compromisso com o dia, por exemplo: "Marque dentista sexta 15h".' }
    return { text: 'Preparei o compromisso. Confira e confirme:', actions: [{ kind: 'event', input: { title: ev.title, kind: ev.kind, startsOn: ev.startsOn, endsOn: ev.startsOn, startTime: ev.startTime, endTime: ev.endTime, recurrence: ev.recurrence, amountCents: ev.amountCents } }] }
  }

  // "Quero economizar para uma viagem" / "juntar 5 mil para um notebook"
  m = /\b(?:economizar|juntar|guardar(?: dinheiro)?|poupar)\b(.*?)\b(?:para|pra)\s+(?:uma?\s+|o\s+|a\s+|minha\s+|meu\s+)?(.+)$/.exec(q)
  if (m) {
    const name = capital(raw.slice(raw.length - m[2].length).trim())
    const amount = /(\d[\d.]*(?:,\d{1,2})?)\s*(mil)?/.exec(m[1] ?? '')
    const cents = amount ? (toCents(amount[1]) ?? 0) * (amount[2] ? 1000 : 1) : 0
    const draft: Partial<GoalInput> = { name, kind: 'financial', icon: goalIcon(name) }
    if (cents > 0) return { text: 'Preparei a meta. Confira e confirme (depois você pode definir o prazo):', actions: [{ kind: 'goal', input: { name, kind: 'financial', targetCents: cents, icon: goalIcon(name) } }] }
    return {
      text: `Ótima ideia! Vamos criar a meta **${name}**. Com o valor e o prazo, o LUME calcula quanto guardar por mês e por semana, e você pode simular outros valores.`,
      buttons: [{ label: `Criar meta ${name}`, kind: 'goal-editor', draft }],
    }
  }

  // contas a vencer
  if (/\b(contas?|boletos?|faturas?|vencimentos?)\b/.test(q) && /\b(venc|pagar|aberto|atrasad|pendente)/.test(q) || /^o que vence\b/.test(q)) {
    const days = daysAhead(q)
    const r = billsDue(src, today, days)
    if (!r.count) return { text: days === 0 ? 'Nenhuma conta vence hoje e nada está atrasado. 🎉' : `Nenhuma conta ou fatura vence nos próximos ${days} dias, e nada está atrasado.`, buttons: [{ label: 'Abrir agenda', kind: 'link', url: '/agenda' }] }
    const rows = [...r.atrasadas.map((b) => `**${b.titulo}**${b.valor ? ` · ${b.valor}` : ''} · atrasada desde ${shortDay(b.dia, today).toLowerCase()}`), ...r.a_vencer.map((b) => `${b.titulo}${b.valor ? ` · ${b.valor}` : ''} · ${shortDay(b.dia, today).toLowerCase()}`)]
    const head = days === 0 ? 'Para hoje:' : `Nos próximos ${days} dias${r.lateCount ? ' (e o que está atrasado)' : ''}:`
    return { text: `${head}\n${list(rows)}\n\nTotal a vencer: **${r.total_a_vencer}**${r.lateCount ? ` · atrasado: **${r.total_atrasado}**` : ''}.`, buttons: [{ label: 'Abrir agenda', kind: 'link', url: '/agenda' }] }
  }

  // quanto posso gastar
  if (/quanto (eu )?(posso|consigo|da (pra|para)) gastar/.test(q)) {
    const wd = weekday(today)
    let until = dayOf(new Date(now.getFullYear(), now.getMonth() + 1, 0))
    let label = 'até o fim do mês'
    if (/fim de semana|fds/.test(q)) {
      until = addDays(today, wd === 0 ? 0 : 7 - wd)
      label = 'neste fim de semana'
    } else if (/\bhoje\b/.test(q)) {
      until = today
      label = 'hoje'
    } else if (/\bsemana\b/.test(q)) {
      until = addDays(today, 6 - wd)
      label = 'nesta semana'
    }
    const r = freeToSpend(src, now, until)
    if (r.balanceCents <= 0) return { text: `Seu saldo registrado está em **${r.saldo}**, então o ideal é segurar os gastos por enquanto. Se faltou registrar alguma entrada, lance para eu recalcular.` }
    const weekendNote = label === 'neste fim de semana' && r.periodDays > 1 ? ` (${r.periodDays} dias)` : ''
    return {
      text: `Para não faltar para as contas do mês, você pode gastar até **${R(r.periodCents)}** ${label}${weekendNote}.\n\n- Saldo nas contas: ${r.saldo}\n- Contas a pagar até o fim do mês: ${r.contas_ate_fim_do_mes}\n- Isso dá ${r.por_dia} por dia até o dia ${r.ate.slice(8)}${r.dias_ate_fim_do_mes > r.periodDays ? ` (${r.dias_ate_fim_do_mes} dias)` : ''}.`,
    }
  }

  // quanto gastei
  if (/quanto (eu )?(gastei|paguei|torrei)|meus gastos (com|de|em)\b|gastos com\b/.test(q)) {
    const cat = CATEGORY_WORDS.find(([re]) => re.test(q))?.[1] ?? expenseCategories.find((c) => q.includes(fold(c)))
    const p = periodFrom(q, now)
    const r = spending(src, p.from, p.to, now, cat)
    const what = cat ? ` com ${cat}` : ''
    if (!r.quantidade) return { text: `Não encontrei gastos${what} ${p.label}.` }
    return { text: `Você gastou **${r.total}**${what} ${p.label} (${r.quantidade} ${r.quantidade === 1 ? 'lançamento' : 'lançamentos'}). Os maiores:\n${list(r.maiores.slice(0, 3).map((t) => `${t.descricao} · ${t.valor} · ${shortDay(t.data, today).toLowerCase()}`))}`, buttons: [{ label: 'Ver extrato', kind: 'link', url: '/financas' }] }
  }

  // organizar a semana
  if (/organiz\w*\s+(a\s+)?(minha\s+)?semana|planej\w*\s+(a\s+)?(minha\s+)?semana/.test(q)) {
    const plan = planWeek(src, today)
    const loadText = plan.load.map((d) => `${shortDay(d.day, today)}: ${d.count === 0 ? 'livre' : `${d.count} ${d.count === 1 ? 'item' : 'itens'}`}`)
    if (!plan.moves.length)
      return { text: `Sua semana já está em ordem: nada atrasado nem pendente de data.\n${list(loadText, 7)}`, buttons: [{ label: 'Abrir Organizar', kind: 'link', url: '/planner?ver=semana' }] }
    return {
      text: `Como está a semana:\n${list(loadText, 7)}\n\nSugiro distribuir ${plan.moves.length === 1 ? 'esta tarefa' : `estas ${plan.moves.length} tarefas`} pelos dias mais leves. Confirme as que fizerem sentido:`,
      actions: plan.moves.map(({ task, to }) => ({ kind: 'task-update', taskId: task.id, title: task.title, patch: { dueOn: to, dueTime: task.dueTime } })),
    }
  }

  // prioridades
  if (/prioridade|o que (eu )?(devo )?fazer primeiro|por onde comec/.test(q)) {
    const top = topPriorities(src, today)
    if (!top.length) return { text: 'Nada urgente agora: nenhuma tarefa atrasada, para hoje ou com prioridade alta. Bom momento para adiantar algo da semana!', buttons: [{ label: 'Abrir Organizar', kind: 'link', url: '/planner' }] }
    return { text: `Comece por estas:\n${list(top.map((t, i) => `${i + 1}. **${t.task.title}** · ${t.why}`))}\n\nDica: marque as mais importantes com prioridade alta para elas subirem na lista.`, buttons: [{ label: 'Abrir Organizar', kind: 'link', url: '/planner' }] }
  }

  // dicas de economia
  if (/\bdicas?\b|\b(como|onde) (eu )?(posso |da (pra|para) )?(economizar|gastar menos|cortar gastos)\b|\banalis\w* (dos )?(meus )?gastos\b/.test(q)) {
    const tips = buildInsights(src.txs, now, ctx.monthlyLimitCents)
    if (!tips.length) return { text: 'Ainda não há lançamentos suficientes para analisar. Registre seus gastos por algumas semanas e eu aponto onde dá para economizar.' }
    return { text: list(tips.map((t) => t.text)) }
  }

  // resumo / saldo
  if (/\b(saldo|resumo|como (estao|vao|anda) (as )?(minhas )?financas|quanto (eu )?tenho)\b/.test(q)) {
    const r = monthSummary(src, monthKey(now), now)
    return { text: `Saldo atual: **${r.saldo_atual}**.\nEm ${monthName(r.mes, false)}: entradas ${r.entradas}, saídas ${r.saidas}.${r.por_categoria[0] ? `\nMaior gasto: ${r.por_categoria[0].categoria} (${r.por_categoria[0].valor}).` : ''}`, buttons: [{ label: 'Abrir Finanças', kind: 'link', url: '/financas' }] }
  }

  // daqui para baixo, só consultas: pedidos para criar/montar algo vão para a IA
  if (/^(cri|adicion|quero (criar|montar|fazer)|fac|monte|montar|planeje|sugira|escreva)/.test(q)) return null

  // agenda de hoje / amanhã
  if (/\b(agenda|compromissos?|o que (eu )?tenho)\b/.test(q)) {
    const day = /\bamanha\b/.test(q) ? addDays(today, 1) : today
    const items = agenda(src, day, day, today).itens.filter((i) => !i.feito)
    const label = day === today ? 'hoje' : 'amanhã'
    if (!items.length) return { text: `Nada marcado para ${label}.`, buttons: [{ label: 'Abrir agenda', kind: 'link', url: `/agenda?dia=${day}` }] }
    return { text: `Para ${label}:\n${list(items.map((i) => `${i.hora ?? 'dia todo'} · ${i.titulo}${i.valor ? ` · ${i.valor}` : ''}`))}`, buttons: [{ label: 'Abrir agenda', kind: 'link', url: `/agenda?dia=${day}` }] }
  }

  // tarefas
  if (/\btarefas?\b/.test(q)) {
    const filter = /atrasad/.test(q) ? 'atrasadas' : /semana/.test(q) ? 'semana' : 'hoje'
    const tasks = openTasks(src, filter, today)
    const label = { hoje: 'para hoje', atrasadas: 'atrasadas', semana: 'nos próximos 7 dias' }[filter]
    if (!tasks.length) return { text: `Nenhuma tarefa ${label}.`, buttons: [{ label: 'Abrir Organizar', kind: 'link', url: '/planner' }] }
    return { text: `Tarefas ${label}:\n${list(tasks.map((t) => `${t.title}${t.dueTime ? ` · ${t.dueTime}` : ''}${filter !== 'hoje' && t.dueOn ? ` · ${shortDay(t.dueOn, today).toLowerCase()}` : ''}`))}`, buttons: [{ label: 'Abrir Organizar', kind: 'link', url: '/planner' }] }
  }

  // hábitos
  if (/\bhabitos?\b/.test(q)) {
    const hs = habitsToday(src, today).filter((h) => h.esperado_hoje)
    if (!hs.length) return { text: 'Nenhum hábito para hoje.', buttons: [{ label: 'Abrir hábitos', kind: 'link', url: '/planner/habitos' }] }
    const done = hs.filter((h) => h.feito_hoje).length
    return { text: `Hoje: ${done} de ${hs.length} hábitos feitos.\n${list(hs.map((h) => `${h.feito_hoje ? '✓' : '○'} ${h.nome}`))}`, buttons: [{ label: 'Abrir hábitos', kind: 'link', url: '/planner/habitos' }] }
  }

  // metas
  if (/\bmetas?\b|\bprojetos?\b/.test(q)) {
    const v = goalsView(src, today)
    if (!v.metas.length && !v.projetos.length) return { text: 'Você ainda não tem metas em andamento.', buttons: [{ label: 'Criar meta', kind: 'goal-editor', draft: {} }] }
    const rows = [
      ...v.metas.map((g) => `**${g.nome}** · ${g.progresso_pct}%${'falta' in g ? ` · faltam ${g.falta}` : ''}${'guardar_por_mes' in g ? ` · guardar ${g.guardar_por_mes}/mês` : ''}`),
      ...v.projetos.map((p) => `Projeto **${p.nome}** · ${p.progresso_pct}% (${p.tarefas_feitas}/${p.tarefas_total} tarefas)`),
    ]
    return { text: list(rows), buttons: [{ label: 'Abrir Metas', kind: 'link', url: '/metas' }] }
  }

  return null
}

export const HELP = `Posso ajudar com:
- **Contas**: "Quais contas vencem nos próximos 7 dias?"
- **Gastos**: "Quanto gastei com alimentação este mês?"
- **Orçamento**: "Quanto posso gastar neste fim de semana?"
- **Lançar**: "Registre Mc Donalds - 80 reais"
- **Tarefas**: "Adicione uma tarefa para amanhã às 10h"
- **Agenda**: "Marque dentista sexta 15h"
- **Semana**: "Organize minha semana" · "Me ajude com as prioridades"
- **Metas**: "Quero economizar para uma viagem"
- **Dicas**: "Me dê dicas de economia"

Antes de salvar qualquer coisa, eu mostro o que entendi e você confirma.`
