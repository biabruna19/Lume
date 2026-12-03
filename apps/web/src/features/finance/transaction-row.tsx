import { Trash2 } from 'lucide-react'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { formatCents } from '@/lib/money'

import { categoryInfo } from './categories'
import type { Transaction } from './transactions-store'

const shortDate = (iso: string) => {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Linha de transação (prancha): ícone da categoria, nome, valor • categoria e data. */
export function TransactionRow({ tx, onDelete }: { tx: Pick<Transaction, 'id' | 'description' | 'amountCents' | 'type' | 'category' | 'occurredAt'>; onDelete?: (id: string) => void }) {
  const { icon: Icon, color } = categoryInfo(tx.category)
  return (
    <LumeSurface radius="md" className="group flex items-center gap-3.5 px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full" style={{ background: `color-mix(in oklab, ${color} 80%, #000)` }}>
        <Icon className="size-[1.1rem] text-white" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-lume-card font-medium">{tx.description}</p>
        <p className="text-lume-aux text-fg-3">
          <span className={tx.type === 'income' ? 'text-[var(--lume-chart-income)]' : 'text-accent-2'}>
            {tx.type === 'income' ? '+' : ''}
            {formatCents(tx.amountCents)}
          </span>{' '}
          • {tx.category}
        </p>
      </div>
      <span className="text-lume-aux tabular-nums text-fg-3">{shortDate(tx.occurredAt)}</span>
      {onDelete ? (
        <button type="button" onClick={() => onDelete(tx.id)} aria-label={`Excluir ${tx.description}`}
          className="-mr-2 grid size-9 place-items-center rounded-full text-fg-3 transition hover:bg-surface-2 hover:text-fg">
          <Trash2 className="size-4" aria-hidden />
        </button>
      ) : null}
    </LumeSurface>
  )
}
