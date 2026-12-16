import { ChevronRight, CreditCard as CardIcon } from 'lucide-react'
import { Link } from 'react-router'

import { SectionTitle, SeeAll } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { formatCents } from '@/lib/money'

import { usePaymentMethods, type CreditCard } from './accounts-store'
import { cardSummary } from './card-cycle'
import { useTransactions } from './transactions-store'

const shortDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Cartões de crédito no Início: fatura atual, faturas a pagar e limite livre. */
export function CardsSummary({ today, hidden }: { today: Date; hidden: boolean }) {
  const cards = usePaymentMethods().filter((m): m is CreditCard => m.kind === 'card')
  const txs = useTransactions()
  if (!cards.length) return null
  const money = (c: number) => (hidden ? 'R$ ••••' : formatCents(c))

  return (
    <section className="animate-rise space-y-3">
      <SectionTitle action={<SeeAll to="/financas" label="Ver todos" />}>Cartão de crédito</SectionTitle>
      {cards.map((card) => {
        const s = cardSummary(card, txs, today)
        return (
          <LumeSurface key={card.id} radius="md">
            <Link to={`/financas/cartao/${card.id}`} className="flex items-center gap-3.5 px-4 py-3">
              <CardIcon className="size-5 shrink-0 text-accent-2" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lume-card font-medium">{card.name}</span>
                <span className="block text-lume-aux text-fg-3">
                  Fatura atual vence {shortDay(s.current.dueOn)}
                  {s.availableCents === null ? '' : ` • livre ${money(s.availableCents)}`}
                </span>
                {s.closedUnpaidCents > 0 ? (
                  <span className={`block text-lume-aux ${s.overdueCents ? 'text-[var(--lume-danger)]' : 'text-fg-2'}`}>
                    {s.overdueCents ? 'Fatura vencida' : 'Fatura fechada a pagar'}: {money(s.closedUnpaidCents)}
                  </span>
                ) : null}
              </span>
              <span className="text-lume-card font-semibold tabular-nums">{money(s.current.remainingCents)}</span>
              <ChevronRight className="-mr-1 size-4 text-fg-3" aria-hidden />
            </Link>
          </LumeSurface>
        )
      })}
    </section>
  )
}
