import type { Transaction } from './transactions-store'

/** Tudo em centavos inteiros (soma de inteiros não perde precisão). */
/**
 * Efeito no saldo (dinheiro/débito). Compra no crédito não mexe no saldo: ele só
 * diminui quando a fatura é paga. Transferência só troca o dinheiro de lugar.
 */
const signed = (t: Transaction, cards: ReadonlySet<string>) => {
  if (t.type === 'payment') return t.toMethodId && cards.has(t.toMethodId) ? -t.amountCents : 0
  if (t.type === 'transfer' || (t.methodId && cards.has(t.methodId))) return 0
  return t.type === 'income' ? t.amountCents : -t.amountCents
}

export const cardIds = (methods: { id: string; kind: string }[]): ReadonlySet<string> =>
  new Set(methods.filter((m) => m.kind === 'card').map((m) => m.id))

/**
 * Saldo até `until` (padrão: agora). Parcelas futuras não entram no saldo de hoje.
 * `openingCents`: soma dos saldos iniciais das contas cadastradas.
 */
export function balanceCents(txs: Transaction[], until: Date = new Date(), openingCents = 0, cards: ReadonlySet<string> = new Set()): number {
  return txs.filter((t) => new Date(t.occurredAt) <= until).reduce((s, t) => s + signed(t, cards), openingCents)
}

export type Period = { from: Date; to: Date } // [from, to)

export function monthPeriod(ref: Date, offset = 0): Period {
  return { from: new Date(ref.getFullYear(), ref.getMonth() + offset, 1), to: new Date(ref.getFullYear(), ref.getMonth() + offset + 1, 1) }
}
export function yearPeriod(ref: Date): Period {
  return { from: new Date(ref.getFullYear(), 0, 1), to: new Date(ref.getFullYear() + 1, 0, 1) }
}

export function inPeriod(txs: Transaction[], p: Period) {
  return txs.filter((t) => {
    const d = new Date(t.occurredAt)
    return d >= p.from && d < p.to
  })
}

/** Gastos do período por categoria, do maior para o menor, com percentual inteiro que soma 100. */
export function spendingByCategory(txs: Transaction[], p: Period) {
  const totals = new Map<string, number>()
  for (const t of inPeriod(txs, p)) if (t.type === 'expense') totals.set(t.category, (totals.get(t.category) ?? 0) + t.amountCents)
  const total = [...totals.values()].reduce((a, b) => a + b, 0)
  const rows = [...totals.entries()].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents)
  // percentuais por maiores restos (inteiros, somando 100)
  const raw = rows.map((r) => (total ? (r.cents * 100) / total : 0))
  const pct = raw.map(Math.floor)
  let left = total ? 100 - pct.reduce((a, b) => a + b, 0) : 0
  raw
    .map((v, i) => [v - Math.floor(v), i] as const)
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left > 0) {
        pct[i] += 1
        left -= 1
      }
    })
  return { totalCents: total, rows: rows.map((r, i) => ({ ...r, pct: pct[i] })) }
}

/** Gastos de cada um dos últimos `n` meses (o último é o mês atual). */
export function monthlyExpenses(txs: Transaction[], ref: Date, n = 8): number[] {
  return Array.from({ length: n }, (_, i) =>
    inPeriod(txs, monthPeriod(ref, i - n + 1)).reduce((s, t) => s + (t.type === 'expense' ? t.amountCents : 0), 0),
  )
}

/**
 * Variação do saldo neste mês em relação ao saldo no fim do mês passado,
 * em pontos percentuais inteiros. `null` quando não há base de comparação.
 */
export function balanceTrendPct(txs: Transaction[], ref: Date, openingCents = 0, cards: ReadonlySet<string> = new Set()): number | null {
  const base = balanceCents(txs, new Date(monthPeriod(ref).from.getTime() - 1), openingCents, cards)
  if (base <= 0) return null
  const now = balanceCents(txs, ref, openingCents, cards)
  return Math.round(((now - base) * 100) / base)
}

const byDateDesc = (a: Transaction, b: Transaction) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt)

/** Os mais recentes que já aconteceram (parcelas futuras ficam de fora). */
export function recentTransactions(txs: Transaction[], now: Date, n = 3): Transaction[] {
  return txs.filter((t) => new Date(t.occurredAt) <= now).sort(byDateDesc).slice(0, n)
}

/** Lançamentos do período, do mais recente para o mais antigo. */
export function periodTransactions(txs: Transaction[], p: Period): Transaction[] {
  return inPeriod(txs, p).sort(byDateDesc)
}

/** Soma dos saldos iniciais das contas (cartões não têm saldo). */
export function openingTotalCents(methods: { kind: string; openingBalanceCents?: number }[]): number {
  return methods.reduce((s, m) => s + (m.kind === 'account' ? (m.openingBalanceCents ?? 0) : 0), 0)
}
