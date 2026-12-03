import { ChevronRight } from 'lucide-react'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { formatCents } from '@/lib/money'

import { usePaymentMethods } from './accounts-store'
import { categoryInfo } from './categories'
import type { Transaction } from './transactions-store'

const shortDate = (iso: string) => {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

type RowTx = Pick<Transaction, 'id' | 'description' | 'amountCents' | 'type' | 'category' | 'occurredAt' | 'installment' | 'methodId' | 'toMethodId'>

/** Linha de transação (prancha): ícone da categoria, nome, valor • categoria e data. Tocar abre a edição. */
export function TransactionRow({ tx, onOpen }: { tx: RowTx; onOpen?: (id: string) => void }) {
  const { icon: Icon, color } = categoryInfo(tx.category)
  const methods = usePaymentMethods()
  const method = methods.find((m) => m.id === tx.methodId)
  const target = methods.find((m) => m.id === tx.toMethodId)
  const movement = tx.type === 'transfer' || tx.type === 'payment'
  const content = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${color} 80%, #000)` }}>
        <Icon className="size-[1.1rem] text-white" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-lume-card font-medium">{tx.description}</span>
          {tx.installment ? (
            <span className="shrink-0 rounded-full bg-accent-soft px-1.5 py-px text-[0.6875rem] font-semibold tabular-nums text-accent-2">
              {tx.installment.number}/{tx.installment.count}
            </span>
          ) : null}
        </span>
        <span className="block truncate text-lume-aux text-fg-3">
          <span className={tx.type === 'income' ? 'text-[var(--lume-chart-income)]' : movement ? 'text-fg-2' : 'text-accent-2'}>
            {tx.type === 'income' ? '+' : ''}
            {formatCents(tx.amountCents)}
          </span>{' '}
          {tx.type === 'transfer'
            ? ` • ${method?.name ?? '?'} → ${target?.name ?? '?'}`
            : tx.type === 'payment'
              ? ` • fatura paga${method ? ` com ${method.name}` : ''}`
              : ` • ${tx.category}${method ? ` • ${method.name}` : ''}`}
        </span>
      </span>
      <span className="text-lume-aux tabular-nums text-fg-3">{shortDate(tx.occurredAt)}</span>
      {onOpen ? <ChevronRight className="-mr-1 size-4 text-fg-3" aria-hidden /> : null}
    </>
  )
  return (
    <LumeSurface radius="md" className="transition hover:border-line-strong">
      {onOpen ? (
        <button type="button" onClick={() => onOpen(tx.id)} aria-label={`Editar ${tx.description}, ${formatCents(tx.amountCents)}`}
          className="flex w-full items-center gap-3.5 px-4 py-3 text-left">
          {content}
        </button>
      ) : (
        <div className="flex items-center gap-3.5 px-4 py-3">{content}</div>
      )}
    </LumeSurface>
  )
}
