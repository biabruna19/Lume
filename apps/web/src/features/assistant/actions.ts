import { eventsStore, EVENT_KINDS, type EventInput, type EventKind } from '@/features/agenda/events-store'
import { inferKind } from '@/features/agenda/parse-event'
import { accountsStore } from '@/features/finance/accounts-store'
import { categoryMemory } from '@/features/finance/category-memory'
import { parseEntry, type ParsedEntry } from '@/features/finance/parse-entry'
import { transactionsStore } from '@/features/finance/transactions-store'
import { GOAL_ICONS, goalsStore, type GoalIcon, type GoalInput } from '@/features/goals/goals-store'
import { dayOf, isDay, type Day } from '@/features/planner/days'
import { shortDay } from '@/features/planner/parse-task'
import { tasksStore, type Priority } from '@/features/planner/tasks-store'
import { formatCents } from '@/lib/money'

/**
 * Ações que o assistente pode PREPARAR. Nada é gravado até a pessoa tocar em
 * "Confirmar"; aí a ação usa os mesmos stores das telas (mesmas validações,
 * sincroniza igual).
 */
export type AssistantAction =
  | { kind: 'transaction'; entry: ParsedEntry }
  | { kind: 'task'; input: { title: string; dueOn: Day | null; dueTime: string | null; priority: Priority; notes: string; recurrence?: string | null } }
  | { kind: 'event'; input: EventInput }
  | { kind: 'goal'; input: GoalInput }
  | { kind: 'task-update'; taskId: string; title: string; patch: { dueOn?: Day; dueTime?: string | null; priority?: Priority } }

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const optDay = (v: unknown, field: string): Day | null => {
  if (v === undefined || v === null || v === '') return null
  if (!isDay(v)) throw new Error(`${field} inválida (use AAAA-MM-DD).`)
  return v
}
const optTime = (v: unknown): string | null => {
  if (v === undefined || v === null || v === '') return null
  if (typeof v !== 'string' || !TIME.test(v)) throw new Error('Horário inválido (use HH:MM).')
  return v
}
const optPriority = (v: unknown): Priority | undefined => {
  if (v === undefined || v === null) return undefined
  if (v !== 0 && v !== 1 && v !== 2 && v !== 3) throw new Error('Prioridade inválida (0 a 3).')
  return v
}
const optCents = (v: unknown): number | null => {
  if (v === undefined || v === null) return null
  if (!Number.isSafeInteger(v) || (v as number) <= 0 || (v as number) > 100_000_000_000) throw new Error('Valor inválido.')
  return v as number
}

/** Lançamento a partir de uma frase, pelo mesmo interpretador do lançamento rápido. */
export function prepareEntry(text: string, now: Date): AssistantAction {
  const lastMethodId = accountsStore.lastUsed()
  const entry = parseEntry(text, { today: now, learnedRules: categoryMemory.rules(), methods: accountsStore.list(), lastMethodId })
  if (!entry) throw new Error('Não encontrei um valor nessa frase. Ex.: "Mercado 120" ou "Salário 3.500".')
  if (entry.amountOptions) throw new Error(`Há mais de um número possível para o valor (${entry.amountOptions.map(formatCents).join(' ou ')}). Pergunte qual é.`)
  const methodId = entry.methodId ?? (entry.type === 'expense' ? lastMethodId : undefined)
  return { kind: 'transaction', entry: methodId ? { ...entry, methodId } : entry }
}

/** Converte a chamada de uma ferramenta de ação numa ação validada (ou erro com o motivo). */
export function prepareAction(name: string, input: Record<string, unknown>, now: Date): AssistantAction {
  const today = dayOf(now)
  switch (name) {
    case 'registrar_lancamento': {
      const text = str(input.texto, 200)
      if (!text) throw new Error('Informe o texto do lançamento.')
      return prepareEntry(text, now)
    }
    case 'criar_tarefa': {
      const title = str(input.titulo, 200)
      if (!title) throw new Error('A tarefa precisa de um título.')
      const dueTime = optTime(input.hora)
      const dueOn = optDay(input.data, 'Data') ?? (dueTime ? today : null)
      return { kind: 'task', input: { title, dueOn, dueTime, priority: optPriority(input.prioridade) ?? 0, notes: str(input.observacoes, 1000) } }
    }
    case 'criar_compromisso': {
      const title = str(input.titulo, 200)
      if (!title) throw new Error('O compromisso precisa de um título.')
      const startsOn = optDay(input.data, 'Data')
      if (!startsOn) throw new Error('Informe a data do compromisso.')
      const startTime = optTime(input.hora_inicio)
      const endTime = startTime ? optTime(input.hora_fim) : null
      if (startTime && endTime && endTime <= startTime) throw new Error('O fim precisa ser depois do início.')
      const kind: EventKind = EVENT_KINDS.includes(input.tipo as EventKind) ? (input.tipo as EventKind) : inferKind(title)
      const amountCents = kind === 'bill' ? optCents(input.valor_centavos) : null
      return { kind: 'event', input: { title, kind, startsOn, endsOn: startsOn, startTime, endTime, location: str(input.local, 200), amountCents } }
    }
    case 'criar_meta': {
      const name = str(input.nome, 120)
      if (!name) throw new Error('A meta precisa de um nome.')
      const financial = input.tipo !== 'pessoal'
      const targetCents = optCents(input.valor_centavos)
      if (financial && !targetCents) throw new Error('Meta financeira precisa do valor a juntar. Pergunte quanto.')
      const targetOn = optDay(input.prazo, 'Prazo')
      if (targetOn && targetOn <= today) throw new Error('O prazo precisa ser depois de hoje.')
      const icon: GoalIcon = GOAL_ICONS.includes(input.categoria as GoalIcon) ? (input.categoria as GoalIcon) : 'other'
      return { kind: 'goal', input: { name, kind: financial ? 'financial' : 'personal', targetCents: financial ? targetCents : null, targetOn, icon } }
    }
    case 'ajustar_tarefa': {
      const task = typeof input.tarefa_id === 'string' ? tasksStore.get(input.tarefa_id) : undefined
      if (!task || task.completedAt) throw new Error('Tarefa não encontrada (ou já concluída). Consulte a lista de tarefas de novo.')
      const patch: Extract<AssistantAction, { kind: 'task-update' }>['patch'] = {}
      const dueOn = optDay(input.data, 'Data')
      const dueTime = optTime(input.hora)
      const priority = optPriority(input.prioridade)
      if (dueOn) patch.dueOn = dueOn
      if (dueTime) patch.dueTime = dueTime
      else if (dueOn && dueOn !== task.dueOn) patch.dueTime = task.dueTime
      if (priority !== undefined) patch.priority = priority
      if (!Object.keys(patch).length) throw new Error('Diga o que mudar: data, horário ou prioridade.')
      if (patch.dueTime && !patch.dueOn && !task.dueOn) patch.dueOn = today
      return { kind: 'task-update', taskId: task.id, title: task.title, patch }
    }
  }
  throw new Error('Ação desconhecida.')
}

const PRIORITY = ['sem prioridade', 'prioridade baixa', 'prioridade média', 'prioridade alta']
const when = (day: Day | null | undefined, time: string | null | undefined, today: Day) => (day ? `${shortDay(day, today)}${time ? ` às ${time}` : ''}` : 'sem data')

/** Como a ação aparece no cartão de confirmação. */
export function describeAction(a: AssistantAction, now: Date): { title: string; lines: string[] } {
  const today = dayOf(now)
  switch (a.kind) {
    case 'transaction': {
      const e = a.entry
      const method = e.methodId ? accountsStore.list().find((m) => m.id === e.methodId)?.name : undefined
      return {
        title: e.type === 'income' ? 'Registrar entrada' : 'Registrar despesa',
        lines: [
          `${e.description} · ${formatCents(e.amountCents)}${e.installments && e.installments.length > 1 ? ` em ${e.installments.length}x` : ''}`,
          [e.category, shortDay(e.date, today), method].filter(Boolean).join(' · '),
        ],
      }
    }
    case 'task':
      return { title: 'Criar tarefa', lines: [a.input.title, [when(a.input.dueOn, a.input.dueTime, today), a.input.recurrence ? 'repete' : '', a.input.priority ? PRIORITY[a.input.priority] : ''].filter(Boolean).join(' · ')] }
    case 'event':
      return {
        title: a.input.kind === 'bill' ? 'Criar vencimento' : 'Criar compromisso',
        lines: [a.input.title, [when(a.input.startsOn, a.input.startTime, today) + (a.input.endTime ? `–${a.input.endTime}` : ''), a.input.location, a.input.amountCents ? formatCents(a.input.amountCents) : ''].filter(Boolean).join(' · ')],
      }
    case 'goal':
      return {
        title: a.input.kind === 'financial' ? 'Criar meta financeira' : 'Criar meta pessoal',
        lines: [a.input.name, [a.input.targetCents ? formatCents(a.input.targetCents) : '', a.input.targetOn ? `até ${shortDay(a.input.targetOn, today).toLowerCase()}` : ''].filter(Boolean).join(' · ')].filter(Boolean),
      }
    case 'task-update': {
      const p = a.patch
      const parts = [p.dueOn ? `para ${when(p.dueOn, p.dueTime, today).toLowerCase()}` : p.dueTime ? `às ${p.dueTime}` : '', p.priority !== undefined ? PRIORITY[p.priority] : ''].filter(Boolean)
      return { title: 'Ajustar tarefa', lines: [a.title, parts.join(' · ')] }
    }
  }
}

/** Executa (depois da confirmação). Devolve o texto do "feito" e a tela para abrir. */
export function executeAction(a: AssistantAction, now = new Date()): { text: string; url: string } {
  switch (a.kind) {
    case 'transaction': {
      const [t] = transactionsStore.addEntry(a.entry, now)
      if (a.entry.methodId) accountsStore.setLastUsed(a.entry.methodId)
      return { text: `${t.type === 'income' ? 'Entrada' : 'Despesa'} registrada: ${t.description}.`, url: '/financas' }
    }
    case 'task': {
      const t = tasksStore.add({ title: a.input.title, dueOn: a.input.dueOn, dueTime: a.input.dueTime, priority: a.input.priority, notes: a.input.notes, recurrence: a.input.recurrence ?? null }, now)
      return { text: `Tarefa criada: ${t.title}.`, url: '/planner' }
    }
    case 'event': {
      const e = eventsStore.add(a.input, now)
      return { text: `${e.kind === 'bill' ? 'Vencimento' : 'Compromisso'} criado: ${e.title}.`, url: `/agenda?dia=${e.startsOn}` }
    }
    case 'goal': {
      const g = goalsStore.add(a.input, now)
      return { text: `Meta criada: ${g.name}.`, url: `/metas/${g.id}` }
    }
    case 'task-update': {
      if (!tasksStore.get(a.taskId)) throw new Error('Essa tarefa não existe mais.')
      tasksStore.update(a.taskId, a.patch, now)
      return { text: `Tarefa ajustada: ${a.title}.`, url: '/planner' }
    }
  }
}
