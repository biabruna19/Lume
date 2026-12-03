import { ArrowDownRight, ArrowUpRight, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field, SelectField } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'

import { usePaymentMethods } from './accounts-store'
import { categoryInfo, expenseCategories, incomeCategories } from './categories'
import { categoryMemory } from './category-memory'
import { centsToInput, parseMoneyInput } from './money-input'
import { isoDate, type EntryType } from './parse-entry'
import { closeTransactionEditor, useOpenTransactionId } from './transaction-editor-store'
import { occurredAtFor, transactionsStore, useTransactions, type Transaction } from './transactions-store'

/** Editor de lançamento (edição posterior, como pede a especificação). Fica no AppShell. */
export function TransactionEditorHost() {
  const id = useOpenTransactionId()
  const txs = useTransactions()
  const tx = id ? txs.find((t) => t.id === id) : undefined
  return (
    <Sheet open={!!tx} onClose={() => closeTransactionEditor()} title="Editar lançamento">
      {tx ? <EditorForm key={tx.id} tx={tx} siblings={tx.installment ? txs.filter((t) => t.installment?.group === tx.installment!.group) : []} onDone={() => closeTransactionEditor()} /> : null}
    </Sheet>
  )
}

function EditorForm({ tx, siblings, onDone }: { tx: Transaction; siblings: Transaction[]; onDone: () => void }) {
  const [description, setDescription] = useState(tx.description)
  const [amount, setAmount] = useState(centsToInput(tx.amountCents))
  const [type, setType] = useState<EntryType>(tx.type)
  const [category, setCategory] = useState(tx.category)
  const [date, setDate] = useState(isoDate(new Date(tx.occurredAt)))
  const methods = usePaymentMethods()
  const [methodId, setMethodId] = useState(tx.methodId && methods.some((m) => m.id === tx.methodId) ? tx.methodId : '')
  const parsedCents = parseMoneyInput(amount)
  const cents = parsedCents && parsedCents > 0 ? parsedCents : null
  const options = type === 'income' ? incomeCategories : expenseCategories
  const valid = !!cents && description.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    const desc = description.trim().slice(0, 120)
    const sameDay = date === isoDate(new Date(tx.occurredAt))
    transactionsStore.update(tx.id, {
      description: desc,
      amountCents: cents!,
      type,
      category,
      methodId: methodId || undefined,
      ...(sameDay ? {} : { occurredAt: occurredAtFor(date) }),
    })
    // aprende: na próxima vez, este estabelecimento já cai nesta categoria
    if (category !== tx.category) categoryMemory.learn(desc, category)
    onDone()
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface-2 p-1">
        {(['expense', 'income'] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={type === t}
            onClick={() => {
              setType(t)
              if (t === 'income' && !incomeCategories.includes(category)) setCategory('Receitas')
              if (t === 'expense' && !expenseCategories.includes(category)) setCategory('Outros')
            }}
            className={`flex min-h-10 items-center justify-center gap-1.5 rounded-full text-lume-body font-medium transition ${type === t ? 'bg-accent text-on-accent' : 'text-fg-2'}`}>
            {t === 'expense' ? <ArrowDownRight className="size-4" aria-hidden /> : <ArrowUpRight className="size-4" aria-hidden />}
            {t === 'expense' ? 'Despesa' : 'Entrada'}
          </button>
        ))}
      </div>
      <Field label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={120} required />
      <div className="grid grid-cols-2 gap-3">
        <Field label={tx.installment ? `Valor da parcela ${tx.installment.number}/${tx.installment.count}` : 'Valor (R$)'} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required
          hint={cents ? undefined : 'Ex.: 80 ou 23,50'} />
        <Field label="Data" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      </div>
      {methods.length ? (
        <SelectField label={type === 'income' ? 'Recebido em' : 'Pago com'} value={methodId} onChange={(e) => setMethodId(e.target.value)}>
          <option value="">Não informado</option>
          {methods.map((m) => (
            <option key={m.id} value={m.id}>{m.kind === 'card' ? `Cartão ${m.name}` : m.name}</option>
          ))}
        </SelectField>
      ) : null}
      <fieldset>
        <legend className="mb-2 text-lume-body font-medium">Categoria</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((c) => {
            const { icon: Icon, color } = categoryInfo(c)
            const on = c === category
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => setCategory(c)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-lume-body transition ${on ? 'border-accent bg-accent-soft text-fg' : 'border-line text-fg-2 hover:text-fg'}`}>
                <Icon className="size-4" style={{ color }} aria-hidden />
                {c}
              </button>
            )
          })}
        </div>
      </fieldset>
      <LumeButton type="submit" className="w-full" disabled={!valid}>Salvar</LumeButton>
      <div className="flex flex-wrap justify-center gap-1">
        <LumeButton variant="link" onClick={() => { transactionsStore.remove(tx.id); onDone() }}>
          <Trash2 className="size-4" aria-hidden /> {tx.installment ? 'Excluir esta parcela' : 'Excluir lançamento'}
        </LumeButton>
        {siblings.length > 1 ? (
          <LumeButton variant="link" onClick={() => { transactionsStore.removeMany(siblings.map((s) => s.id)); onDone() }}>
            Excluir as {siblings.length} parcelas
          </LumeButton>
        ) : null}
      </div>
    </form>
  )
}
