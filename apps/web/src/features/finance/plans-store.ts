import { useSyncExternalStore } from 'react'

import { localCollection, newId } from '@/features/planner/local-collection'

import type { Transaction } from './transactions-store'

/**
 * Orçamento por categoria (limite mensal de gastos). Fica neste aparelho e
 * sincroniza como as metas. Contas fixas: recurring-store.ts.
 * Valores sempre em centavos inteiros.
 */
export type Budget = { id: string; category: string; limitCents: number; createdAt: string; updatedAt: string; synced?: boolean }

export const PLAN_LIMITS = { cents: 100_000_000_000, description: 80, category: 40 }

const isIso = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isCents = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= PLAN_LIMITS.cents
const isText = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max

export const isValidBudget = (b: Budget) => typeof b.id === 'string' && isText(b.category, PLAN_LIMITS.category) && isCents(b.limitCents) && isIso(b.createdAt) && isIso(b.updatedAt)

const sanitizeWith =
  <T,>(ok: (x: T) => boolean) =>
  (raw: unknown): T[] =>
    Array.isArray(raw) ? raw.filter((x): x is T => !!x && typeof x === 'object' && ok(x as T)) : []

const budgets = localCollection<Budget>('lume.budgets.v1', sanitizeWith(isValidBudget), (a, b) => a.category.localeCompare(b.category, 'pt-BR'))

/** Um limite por categoria; se dois aparelhos criaram o mesmo, vale o mais recente. */
export function budgetsByCategory(list: Budget[]): Map<string, Budget> {
  const out = new Map<string, Budget>()
  for (const b of list) {
    const cur = out.get(b.category)
    if (!cur || b.updatedAt > cur.updatedAt) out.set(b.category, b)
  }
  return out
}

export const budgetsStore = {
  ...budgets,
  /** Define (ou troca) o limite mensal da categoria. */
  set(category: string, limitCents: number, now = new Date()): Budget {
    if (!isCents(limitCents)) throw new TypeError('Informe um limite válido.')
    const stamp = now.toISOString()
    const same = budgets.list().filter((b) => b.category === category)
    const cur = budgetsByCategory(same).get(category)
    const next: Budget = cur ? { ...cur, limitCents, updatedAt: stamp } : { id: newId(), category, limitCents, createdAt: stamp, updatedAt: stamp }
    if (!isValidBudget(next)) throw new TypeError('Confira a categoria.')
    budgets.remove(same.filter((b) => b.id !== next.id).map((b) => b.id))
    budgets.patch([next])
    return next
  },
  removeCategory(category: string) {
    budgets.remove(budgets.list().filter((b) => b.category === category).map((b) => b.id))
  },
}

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

export function useBudgets() {
  return useSyncExternalStore(budgets.subscribe, budgets.list, budgets.list)
}

/** Total gasto por categoria no mês (só despesas). */
export function spentByCategory(txs: Transaction[], month: string): Map<string, number> {
  const out = new Map<string, number>()
  for (const t of txs) {
    if (t.type !== 'expense' || monthKey(new Date(t.occurredAt)) !== month) continue
    out.set(t.category, (out.get(t.category) ?? 0) + t.amountCents)
  }
  return out
}

export type BudgetStatus = 'ok' | 'near' | 'over'
/** Até 80% ok; de 80% a 100% perto do limite; acima, estourou. */
export function budgetStatus(spentCents: number, limitCents: number): BudgetStatus {
  if (spentCents > limitCents) return 'over'
  if (spentCents * 5 >= limitCents * 4) return 'near'
  return 'ok'
}
