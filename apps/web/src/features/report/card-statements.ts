import type { CreditCard } from '@/features/finance/accounts-store'
import { statementFor, type Statement } from '@/features/finance/card-cycle'
import { isoDate } from '@/features/finance/parse-entry'
import type { Transaction } from '@/features/finance/transactions-store'

export type CardStatement = Statement & { items: Transaction[]; totalCents: number; status: 'aberta' | 'fechada' | 'vencida' | 'futura' }

/**
 * Faturas do cartão pelo ciclo de faturamento (não pelo mês da compra).
 * Na tela, cada fatura leva o nome do mês do vencimento, como fazem os bancos.
 */
export function cardStatements(card: CreditCard, txs: Transaction[], today: Date): CardStatement[] {
  const todayIso = isoDate(today)
  const current = statementFor(card, todayIso).key
  const map = new Map<string, CardStatement>()
  for (const t of txs) {
    if (t.methodId !== card.id) continue
    const s = statementFor(card, isoDate(new Date(t.occurredAt)))
    const st = map.get(s.key) ?? { ...s, items: [], totalCents: 0, status: 'futura' as const }
    st.items.push(t)
    st.totalCents += t.type === 'expense' ? t.amountCents : -t.amountCents
    map.set(s.key, st)
  }
  // a fatura aberta aparece mesmo sem compras
  if (!map.has(current)) map.set(current, { ...statementFor(card, todayIso), items: [], totalCents: 0, status: 'aberta' })
  return [...map.values()]
    .map((s) => ({
      ...s,
      items: s.items.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
      status: s.key === current ? ('aberta' as const) : s.key > current ? ('futura' as const) : s.dueOn >= todayIso ? ('fechada' as const) : ('vencida' as const),
    }))
    .sort((a, b) => a.key.localeCompare(b.key))
}
