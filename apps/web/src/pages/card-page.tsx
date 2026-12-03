import { CircleAlert, ChevronLeft, ChevronRight, CreditCard as CardIcon, Pencil, ReceiptText } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { usePaymentMethods } from '@/features/finance/accounts-store'
import { cardStatements, cardSummary, type CardStatement } from '@/features/finance/card-cycle'
import { CardPaymentSheet } from '@/features/finance/card-payment-sheet'
import { PaymentMethodSheet } from '@/features/finance/payment-method-editor'
import { openTransactionEditor } from '@/features/finance/transaction-editor-store'
import { TransactionRow } from '@/features/finance/transaction-row'
import { useTransactions } from '@/features/finance/transactions-store'
import { monthName } from '@/features/report/monthly-report'
import { formatCents } from '@/lib/money'

const shortDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const statusLabel: Record<CardStatement['status'], string> = {
  aberta: 'Aberta',
  fechada: 'Fechada, a vencer',
  vencida: 'Vencida',
  paga: 'Paga',
  futura: 'Próxima fatura',
}

/** Faturas de um cartão pelo ciclo de faturamento: compras, fechamento e vencimento. */
export function CardPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const card = usePaymentMethods().find((m) => m.id === id)
  const txs = useTransactions()
  const [today] = useState(() => new Date())
  const [picked, setPicked] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [paying, setPaying] = useState<CardStatement | null>(null)
  if (!card || card.kind !== 'card') return <Navigate to="/financas" replace />

  const list = cardStatements(card, txs, today)
  const openIdx = list.findIndex((s) => s.status === 'aberta')
  const idx = picked ? Math.max(0, list.findIndex((s) => s.key === picked)) : openIdx
  const st = list[idx]
  const sum = cardSummary(card, txs, today)
  const title = monthName(st.dueOn.slice(0, 7))

  return (
    <div className="space-y-6 pt-5 lg:pt-2">
      <button type="button" onClick={() => navigate('/financas')} className="-mb-3 -ml-2 inline-flex min-h-10 items-center gap-0.5 pr-2 text-lume-body text-fg-2 hover:text-fg">
        <ChevronLeft className="size-5" aria-hidden /> Finanças
      </button>
      <PageHeader
        title={card.name}
        subtitle={`Cartão de crédito · fecha dia ${card.closingDay} · vence dia ${card.dueDay}`}
        action={
          <button type="button" onClick={() => setEditing(true)} aria-label="Editar cartão" className="grid size-11 place-items-center rounded-full border border-line text-fg-2 hover:text-fg">
            <Pencil className="size-4" aria-hidden />
          </button>
        }
      />

      {card.limitCents !== null && sum.availableCents !== null ? (
        <LumeSurface radius="lg" className="space-y-2 p-5">
          <div className="flex items-baseline justify-between text-lume-body">
            <span className="text-fg-2">Limite disponível</span>
            <span className={`font-semibold tabular-nums ${sum.availableCents < 0 ? 'text-[var(--lume-coral)]' : ''}`}>{formatCents(sum.availableCents)}</span>
          </div>
          <span className="block h-1.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <span className="block h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, Math.round((sum.usedCents * 100) / (card.limitCents || 1))))}%`, background: 'var(--lume-grad-bar)' }} />
          </span>
          <p className="text-lume-aux text-fg-3">Usado {formatCents(sum.usedCents)} de {formatCents(card.limitCents)}, contando faturas em aberto e parcelas futuras.</p>
        </LumeSurface>
      ) : null}

      <div className="flex items-center justify-between gap-2 rounded-full border border-line bg-surface p-1">
        <button type="button" disabled={idx <= 0} onClick={() => setPicked(list[idx - 1].key)} aria-label="Fatura anterior" className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2 disabled:opacity-30">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span className="text-lume-card font-semibold" aria-live="polite">Fatura de {title}</span>
        <button type="button" disabled={idx >= list.length - 1} onClick={() => setPicked(list[idx + 1].key)} aria-label="Próxima fatura" className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2 disabled:opacity-30">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      <LumeSurface look="feature" className="px-5 py-5">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-lume-body text-white/80"><CardIcon className="size-4" aria-hidden /> Total da fatura</p>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-lume-aux font-medium">{statusLabel[st.status]}</span>
        </div>
        <p className="mt-1 text-lume-amount font-semibold tracking-tight">{formatCents(st.totalCents)}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-lume-body">
          <div><dt className="text-white/70">Fechamento</dt><dd className="font-semibold">{shortDay(st.closesOn)}</dd></div>
          <div><dt className="text-white/70">Vencimento</dt><dd className="font-semibold">{shortDay(st.dueOn)}</dd></div>
        </dl>
        {st.paidCents ? (
          <p className="mt-4 border-t border-white/15 pt-3 text-lume-body text-white/85">
            Pago {formatCents(st.paidCents)}
            {st.remainingCents ? ` · falta ${formatCents(st.remainingCents)}` : ' · fatura quitada'}
          </p>
        ) : null}
      </LumeSurface>
      {st.status === 'vencida' ? (
        <p role="alert" className="-mt-3 flex items-start gap-2 text-lume-body text-[var(--lume-coral)]">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> Venceu em {shortDay(st.dueOn)} e falta registrar o pagamento de {formatCents(st.remainingCents)}.
        </p>
      ) : null}
      {st.status !== 'futura' && st.remainingCents > 0 ? (
        <LumeButton className="w-full" onClick={() => setPaying(st)}>Registrar pagamento</LumeButton>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lume-section font-semibold">Compras nesta fatura</h2>
        <p className="-mt-1 text-lume-aux text-fg-3">A data de cada linha é a da compra; o pagamento é no vencimento da fatura.</p>
        {st.items.length ? (
          <div className="space-y-2">{st.items.map((t) => <TransactionRow key={t.id} tx={t} onOpen={openTransactionEditor} />)}</div>
        ) : (
          <EmptyState icon={ReceiptText} title="Nenhuma compra nesta fatura" description='Lance, por exemplo, "Uber 32,50 no crédito".' />
        )}
      </section>

      {st.payments.length ? (
        <section className="space-y-3">
          <h2 className="text-lume-section font-semibold">Pagamentos</h2>
          <div className="space-y-2">{st.payments.map((t) => <TransactionRow key={t.id} tx={t} onOpen={openTransactionEditor} />)}</div>
        </section>
      ) : null}

      <CardPaymentSheet card={card} statement={paying} title={title} onClose={() => setPaying(null)} />
      <PaymentMethodSheet target={editing ? { mode: 'edit', id: card.id } : null} onClose={() => setEditing(false)} />
    </div>
  )
}
