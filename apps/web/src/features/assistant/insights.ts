import { merchantKey } from '@/features/finance/parse-entry'
import { monthPeriod, spendingByCategory, type Period } from '@/features/finance/selectors'
import type { Transaction } from '@/features/finance/transactions-store'
import { monthKey } from '@/features/report/monthly-report'
import { formatCents } from '@/lib/money'

/**
 * Dicas de economia calculadas dos lançamentos (sem IA, sem dados de exemplo).
 * Tudo em centavos inteiros; percentuais arredondados só para mostrar.
 */
export type Insight = { key: string; kind: 'increase' | 'decrease' | 'subscriptions' | 'future' | 'saving' | 'limit' | 'top'; text: string }

const NON_ESSENTIAL = new Set(['Lazer', 'Compras', 'Assinaturas', 'Viagens'])
const roundUp = (cents: number, step: number) => Math.ceil(cents / step) * step

/** Mesmo trecho do mês anterior (dia 1 até o mesmo dia), para comparar de forma justa. */
function sameStretchLastMonth(now: Date): Period {
  const from = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const last = new Date(now.getFullYear(), now.getMonth(), 0).getDate()
  return { from, to: new Date(now.getFullYear(), now.getMonth() - 1, Math.min(now.getDate(), last) + 1) }
}

/** Categorias que subiram ou caíram em relação ao mesmo trecho do mês passado. */
export function categoryChanges(txs: Transaction[], now: Date) {
  const cur = spendingByCategory(txs, { from: monthPeriod(now).from, to: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) })
  const prev = new Map(spendingByCategory(txs, sameStretchLastMonth(now)).rows.map((r) => [r.category, r.cents]))
  return cur.rows
    .map((r) => ({ category: r.category, nowCents: r.cents, beforeCents: prev.get(r.category) ?? 0 }))
    .filter((r) => r.beforeCents >= 5000)
    .map((r) => ({ ...r, pct: Math.round(((r.nowCents - r.beforeCents) * 100) / r.beforeCents) }))
    .filter((r) => Math.abs(r.pct) >= 15)
    .sort((a, b) => Math.abs(b.nowCents - b.beforeCents) - Math.abs(a.nowCents - a.beforeCents))
}

/**
 * Assinaturas e cobranças recorrentes: o mesmo estabelecimento em pelo menos 2 dos
 * últimos 3 meses, com valores parecidos (até 20% de diferença), ou a categoria Assinaturas.
 */
export function recurringCharges(txs: Transaction[], now: Date) {
  const from = monthPeriod(now, -3).from
  const groups = new Map<string, { name: string; months: Map<string, number>; category: string }>()
  for (const t of txs) {
    const at = new Date(t.occurredAt)
    if (t.type !== 'expense' || t.installment || at < from || at > now) continue
    const k = merchantKey(t.description)
    if (!k) continue
    const g = groups.get(k) ?? { name: t.description, months: new Map(), category: t.category }
    const m = monthKey(at)
    g.months.set(m, (g.months.get(m) ?? 0) + t.amountCents)
    groups.set(k, g)
  }
  const out: { name: string; monthlyCents: number; category: string }[] = []
  for (const g of groups.values()) {
    const values = [...g.months.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)
    const last = values[values.length - 1]
    const similar = values.length >= 2 && values.every((v) => Math.abs(v - last) * 5 <= last)
    if (similar || (g.category === 'Assinaturas' && values.length >= 1)) out.push({ name: g.name, monthlyCents: last, category: g.category })
  }
  return out.sort((a, b) => b.monthlyCents - a.monthlyCents)
}

/** Parcelas já lançadas para os próximos meses. */
export function futureInstallments(txs: Transaction[], now: Date, months = 3) {
  const out: { month: string; cents: number }[] = []
  for (let i = 1; i <= months; i++) {
    const p = monthPeriod(now, i)
    const cents = txs.filter((t) => t.type === 'expense' && t.installment && new Date(t.occurredAt) >= p.from && new Date(t.occurredAt) < p.to).reduce((s, t) => s + t.amountCents, 0)
    if (cents) out.push({ month: monthKey(p.from), cents })
  }
  return out
}

/** Média mensal dos últimos 3 meses fechados (só meses com gasto). */
export function averageMonthly(txs: Transaction[], now: Date, filter: (category: string) => boolean = () => true) {
  const totals = [1, 2, 3].map((i) => spendingByCategory(txs, monthPeriod(now, -i)).rows.filter((r) => filter(r.category)).reduce((s, r) => s + r.cents, 0))
  const months = totals.filter((t) => t > 0).length
  return months ? Math.round(totals.reduce((a, b) => a + b, 0) / months) : 0
}

export function buildInsights(txs: Transaction[], now: Date, monthlyLimitCents: number | null = null): Insight[] {
  const out: Insight[] = []
  for (const c of categoryChanges(txs, now).slice(0, 2))
    out.push({ key: `chg:${c.category}`, kind: c.pct > 0 ? 'increase' : 'decrease', text: c.pct > 0 ? `Você gastou ${c.pct}% a mais com ${c.category} neste mês, comparando com o mesmo período do mês passado (${formatCents(c.nowCents)} contra ${formatCents(c.beforeCents)}).` : `Seus gastos com ${c.category} caíram ${-c.pct}% em relação ao mesmo período do mês passado.` })

  const subs = recurringCharges(txs, now)
  if (subs.length) {
    const total = subs.reduce((s, x) => s + x.monthlyCents, 0)
    out.push({ key: 'subs', kind: 'subscriptions', text: `Cobranças que se repetem todo mês (${subs.slice(0, 3).map((s) => s.name).join(', ')}${subs.length > 3 ? '…' : ''}) somam ${formatCents(total)} por mês. Confira se todas continuam valendo a pena.` })
  }

  const future = futureInstallments(txs, now, 1)[0]
  if (future) out.push({ key: 'future', kind: 'future', text: `Já há ${formatCents(future.cents)} em parcelas para o mês que vem.` })

  const extra = averageMonthly(txs, now, (c) => NON_ESSENTIAL.has(c))
  if (extra >= 20000) {
    const cut = Math.max(5000, roundUp(Math.round(extra / 10), 1000))
    out.push({ key: 'saving', kind: 'saving', text: `Se reduzir ${formatCents(cut)} por mês em lazer, compras e assinaturas, você junta ${formatCents(cut * 12)} em um ano.` })
  }

  const avg = averageMonthly(txs, now)
  if (!monthlyLimitCents && avg > 0) out.push({ key: 'limit', kind: 'limit', text: `Nos últimos meses você gastou em média ${formatCents(avg)} por mês. Um limite realista para começar: ${formatCents(roundUp(avg, 5000))} (defina em Perfil → Notificações).` })

  if (!out.length) {
    const top = spendingByCategory(txs, monthPeriod(now)).rows[0]
    if (top) out.push({ key: 'top', kind: 'top', text: `Seu maior gasto do mês é ${top.category}: ${formatCents(top.cents)} (${top.pct}% do total).` })
  }
  return out
}
