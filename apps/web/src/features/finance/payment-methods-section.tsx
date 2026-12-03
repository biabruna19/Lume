import { ArrowLeftRight, ChevronRight, CreditCard as CardIcon, Plus, Wallet } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { SectionTitle } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { formatCents } from '@/lib/money'

import { accountKindLabel, usePaymentMethods, type CreditCard, type MoneyAccount } from './accounts-store'
import { accountBalanceCents, cardSummary } from './card-cycle'
import { PaymentMethodSheet } from './payment-method-editor'
import { TransferSheet } from './transfer-sheet'
import { accountIcon } from './payment-methods'
import { useTransactions, type Transaction } from './transactions-store'

const shortDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** "Contas e cartões" em Finanças: saldo de cada conta e fatura/limite de cada cartão. */
export function PaymentMethodsSection({ today }: { today: Date }) {
  const methods = usePaymentMethods()
  const txs = useTransactions()
  const [target, setTarget] = useState<{ mode: 'new' } | { mode: 'edit'; id: string } | null>(null)
  const navigate = useNavigate()
  const [transfer, setTransfer] = useState(false)

  return (
    <section className="space-y-3">
      <SectionTitle
        action={
          <button type="button" onClick={() => setTarget({ mode: 'new' })} className="inline-flex min-h-9 items-center gap-1 text-lume-aux font-medium text-accent-2 hover:text-fg">
            <Plus className="size-3.5" aria-hidden /> Adicionar
          </button>
        }>
        Contas e cartões
      </SectionTitle>
      {methods.length ? (
        <div className="space-y-2">
          {methods.map((m) =>
            m.kind === 'account' ? (
              <AccountRow key={m.id} account={m} txs={txs} onOpen={() => setTarget({ mode: 'edit', id: m.id })} />
            ) : (
              <CardRow key={m.id} card={m} txs={txs} today={today} onOpen={() => navigate(`/financas/cartao/${m.id}`)} />
            ),
          )}
          {methods.filter((m) => m.kind === 'account').length >= 2 ? (
            <button type="button" onClick={() => setTransfer(true)} className="inline-flex min-h-10 items-center gap-1.5 px-1 text-lume-body font-medium text-accent-2 hover:text-fg">
              <ArrowLeftRight className="size-4" aria-hidden /> Transferir entre contas
            </button>
          ) : null}
        </div>
      ) : (
        <button type="button" onClick={() => setTarget({ mode: 'new' })} className="block w-full text-left">
          <EmptyState icon={CardIcon} title="Cadastre suas contas e cartões" description="Banco, carteira, dinheiro e cartões de crédito com limite, fechamento e vencimento." />
        </button>
      )}
      <PaymentMethodSheet target={target} onClose={() => setTarget(null)} />
      <TransferSheet open={transfer} onClose={() => setTransfer(false)} />
    </section>
  )
}

function Row({ icon: Icon, title, subtitle, value, valueTone, onOpen, label, children }: {
  label?: string
  icon: typeof Wallet
  title: string
  subtitle: string
  value: string
  valueTone?: 'negative'
  onOpen: () => void
  children?: React.ReactNode
}) {
  return (
    <LumeSurface radius="md" className="transition hover:border-line-strong">
      <button type="button" onClick={onOpen} aria-label={label ?? `Editar ${title}`} className="block w-full px-4 py-3 text-left">
        <span className="flex items-center gap-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-accent-2">
            <Icon className="size-[1.1rem]" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-lume-card font-medium">{title}</span>
            <span className="block truncate text-lume-aux text-fg-3">{subtitle}</span>
          </span>
          <span className={`text-lume-card font-semibold tabular-nums ${valueTone === 'negative' ? 'text-[var(--lume-coral)]' : ''}`}>{value}</span>
          <ChevronRight className="-mr-1 size-4 text-fg-3" aria-hidden />
        </span>
        {children}
      </button>
    </LumeSurface>
  )
}

function AccountRow({ account, txs, onOpen }: { account: MoneyAccount; txs: Transaction[]; onOpen: () => void }) {
  const cents = accountBalanceCents(account, txs)
  return <Row icon={accountIcon[account.accountKind]} title={account.name} subtitle={accountKindLabel[account.accountKind]} value={formatCents(cents)} valueTone={cents < 0 ? 'negative' : undefined} onOpen={onOpen} />
}

function CardRow({ card, txs, today, onOpen }: { card: CreditCard; txs: Transaction[]; today: Date; onOpen: () => void }) {
  const s = cardSummary(card, txs, today)
  const usedPct = card.limitCents ? Math.min(100, Math.max(0, Math.round((s.usedCents * 100) / card.limitCents))) : 0
  return (
    <Row icon={CardIcon} title={card.name} label={`Faturas do cartão ${card.name}`} subtitle="Fatura atual" value={formatCents(s.current.totalCents)} onOpen={onOpen}>
      <span className="mt-2 block pl-[3.375rem] text-lume-aux text-fg-2">
        Fecha {shortDay(s.current.closesOn)} · vence {shortDay(s.current.dueOn)}
      </span>
      {s.overdueCents ? (
        <span className="mt-0.5 block pl-[3.375rem] text-lume-aux font-medium text-[var(--lume-coral)]">Fatura vencida sem pagamento: {formatCents(s.overdueCents)}</span>
      ) : null}
      {s.closedUnpaidCents - s.overdueCents || s.futureCents ? (
        <span className="mt-0.5 block pl-[3.375rem] text-lume-aux text-fg-3">
          {s.closedUnpaidCents - s.overdueCents ? `Fatura fechada a pagar: ${formatCents(s.closedUnpaidCents - s.overdueCents)}` : null}
          {s.closedUnpaidCents - s.overdueCents && s.futureCents ? ' · ' : null}
          {s.futureCents ? `Próximas faturas: ${formatCents(s.futureCents)}` : null}
        </span>
      ) : null}
      {card.limitCents !== null && s.availableCents !== null ? (
        <span className="mt-2.5 block pl-[3.375rem]">
          <span className="block h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Limite usado" aria-valuenow={usedPct} aria-valuemin={0} aria-valuemax={100}>
            <span className="block h-full rounded-full" style={{ width: `${usedPct}%`, background: 'var(--lume-grad-bar)' }} />
          </span>
          <span className="mt-1 block text-lume-aux text-fg-3">
            Disponível <b className={`font-medium ${s.availableCents < 0 ? 'text-[var(--lume-coral)]' : 'text-fg-2'}`}>{formatCents(s.availableCents)}</b> de {formatCents(card.limitCents)}
          </span>
        </span>
      ) : null}
    </Row>
  )
}
