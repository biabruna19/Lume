import { useSyncExternalStore } from 'react'

/**
 * Preferências de notificação (antecedência e frequência de cada tipo de aviso).
 * Ficam neste aparelho e, com conta, na tabela `notification_settings` (uma linha
 * por pessoa), para valerem em todos os aparelhos.
 */
export type NotificationSettings = {
  /** Contas a pagar e faturas: N dias antes, no horário; atrasadas, com repetição. */
  bills: { on: boolean; daysBefore: number; time: string; overdue: 'daily' | 'every3' | 'once' | 'off' }
  /** Compromissos: N minutos antes (1440 = um dia antes). Dia inteiro: no horário dos avisos de contas. */
  events: { on: boolean; minutesBefore: number }
  /** Tarefas com horário: N minutos antes. */
  tasks: { on: boolean; minutesBefore: number }
  /** Hábitos do dia ainda não feitos: no horário escolhido. */
  habits: { on: boolean; time: string }
  /** Metas com prazo: N dias antes e no dia. */
  goals: { on: boolean; daysBefore: number }
  /** Limite de gastos do mês (opcional) e uso do limite dos cartões. */
  spending: { on: boolean; monthlyLimitCents: number | null; cardPct: number }
  /** Resumo semanal: dia (0 = domingo) e horário. */
  weekly: { on: boolean; weekday: number; time: string }
  /** Fechamento mensal: dia 1, no horário. */
  monthly: { on: boolean; time: string }
  /** A conta quer avisos no celular (algum aparelho aceitou). Sem isso, nada é agendado no servidor. */
  delivery: { push: boolean }
  updatedAt: string
}

export const OPTIONS = {
  billDays: [0, 1, 2, 3, 5, 7],
  eventMinutes: [0, 10, 15, 30, 60, 120, 1440],
  taskMinutes: [0, 10, 30, 60],
  goalDays: [3, 7, 14, 30],
  cardPct: [70, 80, 90],
  overdue: ['daily', 'every3', 'once', 'off'] as const,
}

export const DEFAULT_SETTINGS: NotificationSettings = {
  bills: { on: true, daysBefore: 1, time: '09:00', overdue: 'daily' },
  events: { on: true, minutesBefore: 30 },
  tasks: { on: true, minutesBefore: 10 },
  habits: { on: true, time: '20:00' },
  goals: { on: true, daysBefore: 7 },
  spending: { on: true, monthlyLimitCents: null, cardPct: 80 },
  weekly: { on: true, weekday: 0, time: '19:00' },
  monthly: { on: true, time: '09:00' },
  delivery: { push: false },
  updatedAt: new Date(0).toISOString(),
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const time = (v: unknown, d: string) => (typeof v === 'string' && TIME.test(v) ? v : d)
const pick = <T,>(v: unknown, list: readonly T[], d: T) => (list.includes(v as T) ? (v as T) : d)
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/** Nunca confia no que veio do armazenamento ou do banco: inválido volta ao padrão. */
export function sanitizeSettings(raw: unknown): NotificationSettings {
  const r = obj(raw)
  const d = DEFAULT_SETTINGS
  const b = obj(r.bills), e = obj(r.events), t = obj(r.tasks), h = obj(r.habits), g = obj(r.goals), s = obj(r.spending), w = obj(r.weekly), m = obj(r.monthly), dl = obj(r.delivery)
  const limit = s.monthlyLimitCents
  return {
    bills: { on: bool(b.on, d.bills.on), daysBefore: pick(b.daysBefore, OPTIONS.billDays, d.bills.daysBefore), time: time(b.time, d.bills.time), overdue: pick(b.overdue, OPTIONS.overdue, d.bills.overdue) },
    events: { on: bool(e.on, d.events.on), minutesBefore: pick(e.minutesBefore, OPTIONS.eventMinutes, d.events.minutesBefore) },
    tasks: { on: bool(t.on, d.tasks.on), minutesBefore: pick(t.minutesBefore, OPTIONS.taskMinutes, d.tasks.minutesBefore) },
    habits: { on: bool(h.on, d.habits.on), time: time(h.time, d.habits.time) },
    goals: { on: bool(g.on, d.goals.on), daysBefore: pick(g.daysBefore, OPTIONS.goalDays, d.goals.daysBefore) },
    spending: {
      on: bool(s.on, d.spending.on),
      monthlyLimitCents: Number.isSafeInteger(limit) && (limit as number) > 0 && (limit as number) <= 100_000_000_000 ? (limit as number) : null,
      cardPct: pick(s.cardPct, OPTIONS.cardPct, d.spending.cardPct),
    },
    weekly: { on: bool(w.on, d.weekly.on), weekday: pick(w.weekday, [0, 1, 2, 3, 4, 5, 6], d.weekly.weekday), time: time(w.time, d.weekly.time) },
    monthly: { on: bool(m.on, d.monthly.on), time: time(m.time, d.monthly.time) },
    delivery: { push: bool(dl.push, d.delivery.push) },
    updatedAt: typeof r.updatedAt === 'string' && !Number.isNaN(Date.parse(r.updatedAt)) ? new Date(r.updatedAt).toISOString() : d.updatedAt,
  }
}

const KEY = 'lume.notification-settings.v1'
const DIRTY = 'lume.notification-settings.dirty'
let cache: NotificationSettings | null = null
const listeners = new Set<() => void>()

function read(): NotificationSettings {
  try {
    return sanitizeSettings(JSON.parse(localStorage.getItem(KEY) ?? 'null'))
  } catch {
    return DEFAULT_SETTINGS
  }
}
function write(s: NotificationSettings, dirty: boolean) {
  cache = s
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
    if (dirty) localStorage.setItem(DIRTY, '1')
    else localStorage.removeItem(DIRTY)
  } catch {
    // sem armazenamento: vale nesta sessão
  }
  listeners.forEach((l) => l())
}

type Patch = { [K in keyof Omit<NotificationSettings, 'updatedAt'>]?: Partial<NotificationSettings[K]> }

export const settingsStore = {
  get: () => (cache ??= read()),
  /** Muda um ou mais grupos (o resto fica como está). */
  update(patch: Patch, now = new Date()) {
    const cur = settingsStore.get()
    const next = { ...cur } as Record<string, unknown>
    for (const [k, v] of Object.entries(patch)) next[k] = { ...(cur[k as keyof NotificationSettings] as object), ...v }
    write(sanitizeSettings({ ...next, updatedAt: now.toISOString() }), true)
  },
  /** Mudou aqui e ainda não foi para a conta. */
  dirty: () => {
    try {
      return localStorage.getItem(DIRTY) === '1'
    } catch {
      return false
    }
  },
  /** O que veio da conta passa a valer (ou confirma que o envio deu certo). */
  replaceFromServer(raw: unknown) {
    write(sanitizeSettings(raw), false)
  },
  markSent() {
    write(settingsStore.get(), false)
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  clear() {
    try {
      localStorage.removeItem(KEY)
      localStorage.removeItem(DIRTY)
    } catch {
      // nada
    }
    cache = null
    listeners.forEach((l) => l())
  },
  /** Só para testes. */
  reset() {
    cache = null
  },
}

export const useNotificationSettings = () => useSyncExternalStore(settingsStore.subscribe, settingsStore.get, settingsStore.get)
