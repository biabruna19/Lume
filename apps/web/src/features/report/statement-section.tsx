import { Download, FileText, ReceiptText } from 'lucide-react'
import { useState } from 'react'

import { SelectField } from '@/components/ui/field'
import { EmptyState } from '@/components/ui/empty-state'
import type { PaymentMethod } from '@/features/finance/accounts-store'
import { expenseCategories, incomeCategories } from '@/features/finance/categories'
import { isoDate } from '@/features/finance/parse-entry'
import { openTransactionEditor } from '@/features/finance/transaction-editor-store'
import { TransactionRow } from '@/features/finance/transaction-row'
import { isMovement, type Transaction } from '@/features/finance/transactions-store'
import { formatCents } from '@/lib/money'

import { downloadText, statementCsv } from './export-csv'

const WEEK = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const dayTitle = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return `${WEEK[new Date(y, m - 1, d).getDay()]}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

/** Extrato detalhado por data, com filtros por categoria, conta/cartão e tipo, e exportação. */
export function StatementSection({ txs, methods, fileBase, onPdf }: { txs: Transaction[]; methods: PaymentMethod[]; fileBase: string; onPdf: () => void }) {
  const [category, setCategory] = useState('')
  const [method, setMethod] = useState('')
  const [type, setType] = useState('')
  const list = txs.filter(
    (t) => (!category || t.category === category) && (!method || (method === '-' ? !t.methodId : t.methodId === method || t.toMethodId === method)) && (!type || (type === 'movement' ? isMovement(t) : t.type === type)),
  )
  const groups = new Map<string, Transaction[]>()
  for (const t of list) {
    const day = isoDate(new Date(t.occurredAt))
    groups.set(day, [...(groups.get(day) ?? []), t])
  }
  // transferências e pagamentos de fatura não entram no resultado
  const net = list.reduce((s, t) => s + (t.type === 'income' ? t.amountCents : t.type === 'expense' ? -t.amountCents : 0), 0)

  return (
    <section className="space-y-4" aria-labelledby="extrato">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="extrato" className="text-lume-section font-semibold">Extrato</h2>
        <div className="lume-no-print flex gap-2">
          <button type="button" disabled={!list.length} onClick={() => downloadText(`${fileBase}.csv`, statementCsv(list, methods))}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-lume-aux font-medium text-fg hover:bg-surface-2 disabled:opacity-40">
            <Download className="size-3.5" aria-hidden /> CSV
          </button>
          <button type="button" onClick={onPdf}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line-strong px-3 text-lume-aux font-medium text-fg hover:bg-surface-2">
            <FileText className="size-3.5" aria-hidden /> PDF
          </button>
        </div>
      </div>
      <div className="lume-no-print grid grid-cols-1 gap-3 sm:grid-cols-3">
        <SelectField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Todas</option>
          {[...expenseCategories, ...incomeCategories, 'Transferência', 'Pagamento de fatura'].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </SelectField>
        <SelectField label="Conta ou cartão" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">Todos</option>
          {methods.map((m) => (
            <option key={m.id} value={m.id}>{m.kind === 'card' ? `Cartão ${m.name}` : m.name}</option>
          ))}
          <option value="-">Não informado</option>
        </SelectField>
        <SelectField label="Tipo" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Entradas e despesas</option>
          <option value="expense">Só despesas</option>
          <option value="income">Só entradas</option>
          <option value="movement">Transferências e faturas pagas</option>
        </SelectField>
      </div>
      {list.length ? (
        <>
          <p className="text-lume-aux text-fg-3">
            {list.length} lançamento{list.length > 1 ? 's' : ''} · resultado <b className="font-medium text-fg-2 tabular-nums">{formatCents(net)}</b>
          </p>
          <div className="space-y-4">
            {[...groups.entries()].map(([day, items]) => (
              <div key={day} className="lume-print-avoid space-y-2">
                <h3 className="text-lume-aux font-medium uppercase tracking-[0.08em] text-fg-3">{dayTitle(day)}</h3>
                {items.map((t) => (
                  <TransactionRow key={t.id} tx={t} onOpen={openTransactionEditor} />
                ))}
              </div>
            ))}
          </div>
        </>
      ) : (
        <EmptyState icon={ReceiptText} title="Nenhum lançamento" description={txs.length ? 'Nada com esses filtros.' : 'Nenhum lançamento neste mês.'} />
      )}
    </section>
  )
}
