import type { Transaction } from '@/features/finance/transactions-store'

import type { MonthKey, Ranked } from './monthly-report'

/** Um mês do painel anual (centavos inteiros). */
export type YearMonth = { month: MonthKey; incomeCents: number; expenseCents: number }
export type YearSummary = {
  year: number
  months: YearMonth[]
  incomeCents: number
  expenseCents: number
  /** Entradas − saídas. */
  resultCents: number
  /** Quanto das entradas sobrou (%, inteiro); null sem entradas. */
  savedPct: number | null
  /** Média de gastos nos meses que já começaram. */
  avgExpenseCents: number
  categories: Ranked[]
  /** Mês com mais gastos (null se não houve gasto). */
  topMonth: YearMonth | null
}

/** Resumo do ano: entradas e saídas por mês e onde foi o dinheiro. Transferências e faturas não contam. */
export function buildYearSummary(txs: Transaction[], year: number, now = new Date()): YearSummary {
  const months: YearMonth[] = Array.from({ length: 12 }, (_, i) => ({ month: `${year}-${String(i + 1).padStart(2, '0')}`, incomeCents: 0, expenseCents: 0 }))
  const cats = new Map<string, Ranked>()
  for (const t of txs) {
    if (t.type !== 'income' && t.type !== 'expense') continue
    const d = new Date(t.occurredAt)
    if (d.getFullYear() !== year) continue
    const m = months[d.getMonth()]
    if (t.type === 'income') m.incomeCents += t.amountCents
    else {
      m.expenseCents += t.amountCents
      const r = cats.get(t.category) ?? { key: t.category, label: t.category, cents: 0, count: 0 }
      r.cents += t.amountCents
      r.count += 1
      cats.set(t.category, r)
    }
  }
  const incomeCents = months.reduce((s, m) => s + m.incomeCents, 0)
  const expenseCents = months.reduce((s, m) => s + m.expenseCents, 0)
  const elapsed = year < now.getFullYear() ? 12 : year > now.getFullYear() ? 0 : now.getMonth() + 1
  const top = months.reduce<YearMonth | null>((best, m) => (m.expenseCents > (best?.expenseCents ?? 0) ? m : best), null)
  return {
    year,
    months,
    incomeCents,
    expenseCents,
    resultCents: incomeCents - expenseCents,
    savedPct: incomeCents > 0 ? Math.round(((incomeCents - expenseCents) * 100) / incomeCents) : null,
    avgExpenseCents: elapsed ? Math.round(expenseCents / elapsed) : 0,
    categories: [...cats.values()].sort((a, b) => b.cents - a.cents || a.label.localeCompare(b.label, 'pt-BR')),
    topMonth: top,
  }
}

/** Anos com lançamentos (mais o atual), do mais novo para o mais antigo. */
export function yearsWithData(txs: Transaction[], now = new Date()): number[] {
  const set = new Set<number>([now.getFullYear()])
  for (const t of txs) if (t.type === 'income' || t.type === 'expense') set.add(new Date(t.occurredAt).getFullYear())
  return [...set].sort((a, b) => b - a)
}
