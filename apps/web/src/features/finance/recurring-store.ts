import { useSyncExternalStore } from 'react'

import { localCollection, newId } from '@/features/planner/local-collection'

import { isoDate } from './parse-entry'
import { monthKey, PLAN_LIMITS } from './plans-store'
import { occurredAtFor, transactionsStore, type Transaction } from './transactions-store'

/**
 * Contas fixas e assinaturas (aluguel, streaming, salário...): viram lançamento
 * sozinhas no dia de cada mês. Ficam neste aparelho e sincronizam como as metas.
 * Valores sempre em centavos inteiros.
 */
export type Recurring = {
  id: string
  description: string
  amountCents: number
  type: 'expense' | 'income'
  category: string
  methodId: string | null
  /** Dia do mês (1–31; em meses mais curtos, o último dia). */
  day: number
  startsOn: string
  endsOn: string | null
  /** Último mês (AAAA-MM) cujo lançamento já foi criado. */
  generatedThrough: string | null
  createdAt: string
  updatedAt: string
  synced?: boolean
}

const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const isMonth = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
const isIso = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isCents = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= PLAN_LIMITS.cents
const isText = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max

export const isValidRecurring = (r: Recurring) =>
  typeof r.id === 'string' &&
  isText(r.description, PLAN_LIMITS.description) &&
  isCents(r.amountCents) &&
  (r.type === 'expense' || r.type === 'income') &&
  isText(r.category, PLAN_LIMITS.category) &&
  (r.methodId === null || typeof r.methodId === 'string') &&
  Number.isInteger(r.day) && r.day >= 1 && r.day <= 31 &&
  isDay(r.startsOn) && (r.endsOn === null || (isDay(r.endsOn) && r.endsOn >= r.startsOn)) &&
  (r.generatedThrough === null || isMonth(r.generatedThrough)) &&
  isIso(r.createdAt) && isIso(r.updatedAt)

const sanitize = (raw: unknown): Recurring[] => (Array.isArray(raw) ? raw.filter((x): x is Recurring => !!x && typeof x === 'object' && isValidRecurring(x as Recurring)) : [])
const recurring = localCollection<Recurring>('lume.recurring.v1', sanitize, (a, b) => a.day - b.day || a.description.localeCompare(b.description, 'pt-BR'))

export type RecurringInput = Pick<Recurring, 'description' | 'amountCents' | 'type' | 'category' | 'day'> & Partial<Pick<Recurring, 'methodId' | 'startsOn' | 'endsOn'>>

function buildRecurring(r: Recurring): Recurring {
  const out: Recurring = { ...r, description: r.description.trim().slice(0, PLAN_LIMITS.description) }
  if (!isValidRecurring(out)) {
    if (!out.description) throw new TypeError('Dê um nome à conta fixa.')
    if (!isCents(out.amountCents)) throw new TypeError('Informe o valor.')
    if (out.endsOn && out.endsOn < out.startsOn) throw new TypeError('O fim precisa ser depois do início.')
    throw new TypeError('Confira os campos da conta fixa.')
  }
  return out
}

const nextMonth = (m: string) => {
  const [y, mo] = m.split('-').map(Number)
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`
}
/** Dia da conta fixa no mês (dia 31 em fevereiro cai no último dia). */
export function dueDate(month: string, day: number): string {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return `${month}-${String(Math.min(day, last)).padStart(2, '0')}`
}

/**
 * Id do lançamento de uma conta fixa num mês: sempre o mesmo, em qualquer
 * aparelho (o banco junta lançamentos pelo id, então não duplica).
 */
export function occurrenceId(recurringId: string, month: string): string {
  const text = `${recurringId}:${month}`
  const h = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b]
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    for (let k = 0; k < 4; k++) h[k] = Math.imul(h[k] ^ (c + k * 31), 0x01000193 + k * 0x9e37) >>> 0
  }
  for (let k = 0; k < 4; k++) {
    h[k] = Math.imul(h[k] ^ (h[k] >>> 16), 0x85ebca6b) >>> 0
    h[k] = Math.imul(h[k] ^ (h[k] >>> 13), 0xc2b2ae35 + k) >>> 0
    h[k] = (h[k] ^ (h[k] >>> 16) ^ h[(k + 1) % 4]) >>> 0
  }
  const hex = h.map((x) => x.toString(16).padStart(8, '0')).join('')
  // formato de UUID (versão 5, variante RFC 4122), aceito pela coluna uuid do banco
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${((parseInt(hex[16], 16) & 3) | 8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

/** Meses (AAAA-MM) cujo lançamento já deveria existir hoje e ainda não foi criado. No máximo 12. */
export function dueMonths(r: Recurring, now = new Date()): string[] {
  const today = isoDate(now)
  const out: string[] = []
  let m = r.generatedThrough ? nextMonth(r.generatedThrough) : r.startsOn.slice(0, 7)
  const current = monthKey(now)
  while (m <= current && out.length < 12) {
    const date = dueDate(m, r.day)
    if (date > today || (r.endsOn && date > r.endsOn)) break
    if (date >= r.startsOn) out.push(m)
    m = nextMonth(m)
  }
  return out
}

export const recurringStore = {
  ...recurring,
  add(input: RecurringInput, now = new Date()): Recurring {
    const stamp = now.toISOString()
    const r = buildRecurring({ methodId: null, startsOn: isoDate(now), endsOn: null, ...input, id: newId(), generatedThrough: null, createdAt: stamp, updatedAt: stamp })
    recurring.patch([r])
    recurringStore.generate(now)
    return recurringStore.get(r.id) ?? r
  },
  update(id: string, input: Partial<RecurringInput>, now = new Date()) {
    const r = recurring.get(id)
    if (!r) return
    recurring.patch([buildRecurring({ ...r, ...input, updatedAt: now.toISOString() })])
    recurringStore.generate(now)
  },
  /** Para de criar lançamentos a partir de hoje (os já criados continuam). */
  stop(id: string, now = new Date()) {
    const r = recurring.get(id)
    if (!r) return
    const today = isoDate(now)
    recurring.patch([{ ...r, endsOn: today < r.startsOn ? r.startsOn : today, updatedAt: now.toISOString() }])
  },
  /**
   * Cria os lançamentos das contas fixas que já venceram. Roda ao abrir o app e
   * depois de sincronizar. Um lançamento apagado à mão não volta.
   */
  generate(now = new Date()): Transaction[] {
    const created: Transaction[] = []
    const changed: Recurring[] = []
    const existing = new Set(transactionsStore.list().map((t) => t.id))
    for (const r of recurring.list()) {
      const months = dueMonths(r, now)
      if (!months.length) continue
      for (const m of months) {
        const id = occurrenceId(r.id, m)
        if (existing.has(id)) continue
        existing.add(id)
        created.push({
          id,
          description: r.description,
          amountCents: r.amountCents,
          type: r.type,
          category: r.category,
          ...(r.methodId ? { methodId: r.methodId } : {}),
          occurredAt: occurredAtFor(dueDate(m, r.day), now),
          createdAt: now.toISOString(),
        })
      }
      changed.push({ ...r, generatedThrough: months[months.length - 1], updatedAt: now.toISOString() })
    }
    if (created.length) transactionsStore.addMany(created)
    recurring.patch(changed)
    return created
  },
}

export function useRecurring() {
  return useSyncExternalStore(recurring.subscribe, recurring.list, recurring.list)
}
