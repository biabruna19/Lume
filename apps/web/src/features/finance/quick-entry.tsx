import { ArrowDownRight, ArrowUpRight, CalendarDays, Check, CreditCard as CardIcon, Pencil, SendHorizontal, Undo2, Wallet } from 'lucide-react'
import { forwardRef, useState, type FormEvent, type ReactNode } from 'react'

import { useFirstUse } from '@/lib/first-use'
import { formatCents } from '@/lib/money'

import { accountsStore, debitAccount, usePaymentMethods } from './accounts-store'
import { statementFor } from './card-cycle'
import { expenseCategories, incomeCategories } from './categories'
import { categoryMemory, useCategoryRules } from './category-memory'
import { isoDate, parseEntry, type EntryType, type ParsedEntry } from './parse-entry'
import { openTransactionEditor } from './transaction-editor-store'
import { transactionsStore, type Transaction } from './transactions-store'

const dayLabel = (date: string, today: Date) => {
  const t = isoDate(today)
  if (date === t) return null
  const y = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (date === isoDate(y)) return 'Ontem'
  const [yy, mm, dd] = date.split('-')
  return `${dd}/${mm}${Number(yy) !== today.getFullYear() ? `/${yy}` : ''}`
}

/**
 * Lançamento rápido em linguagem natural ("Mc Donalds - 80 reais").
 * Mostra como o texto foi entendido; tipo e categoria podem ser trocados com um
 * toque. Só pergunta quando há dúvida de verdade (qual número é o valor).
 * `preview` (só na tela de demonstração) não salva nada.
 */
export const QuickEntry = forwardRef<HTMLInputElement, { preview?: boolean; initialText?: string; defaultType?: EntryType; autoFocus?: boolean; onSaved?: (t: Transaction[]) => void }>(
  function QuickEntry({ preview = false, initialText = '', defaultType, autoFocus, onSaved }, ref) {
    const rules = useCategoryRules()
    const methods = usePaymentMethods()
    const [methodOverride, setMethodOverride] = useState<string | undefined>()
    const [text, setText] = useState(initialText)
    const [typeOverride, setTypeOverride] = useState<EntryType | undefined>(defaultType)
    const [categoryOverride, setCategoryOverride] = useState<string | undefined>()
    const [amountPick, setAmountPick] = useState<number | undefined>()
    const [saved, setSaved] = useState<Transaction[] | null>(null)
    const [error, setError] = useState('')
    const [firstUse, markUsed] = useFirstUse('quick-entry')
    const [today] = useState(() => new Date())

    const lastMethodId = accountsStore.lastUsed()
    const parsed = parseEntry(text, { today, learnedRules: rules, methods, lastMethodId })
    let entry: ParsedEntry | null = parsed
    if (entry && typeOverride && typeOverride !== entry.type)
      entry = { ...entry, type: typeOverride, category: typeOverride === 'income' ? 'Receitas' : 'Outros' }
    if (entry && categoryOverride) entry = { ...entry, category: categoryOverride }
    if (entry && amountPick !== undefined) entry = { ...entry, amountCents: amountPick }
    if (entry) {
      // forma de pagamento: a escolhida aqui > a citada no texto > o débito. Crédito só quando dito.
      const fallback = debitAccount(methods)?.id
      const methodId = methodOverride !== undefined ? methodOverride || undefined : (entry.methodId ?? fallback)
      const { methodId: _parsed, ...rest } = entry
      void _parsed
      entry = methodId ? { ...rest, methodId } : rest
    }
    const method = methods.find((m) => m.id === entry?.methodId)
    const mustAsk = !!entry?.amountOptions && amountPick === undefined

    const reset = () => {
      setText('')
      setTypeOverride(defaultType)
      setCategoryOverride(undefined)
      setAmountPick(undefined)
      setMethodOverride(undefined)
    }

    const submit = (e: FormEvent) => {
      e.preventDefault()
      if (!entry) return setError('Escreva o que foi e o valor, por exemplo "Uber 23,50".')
      if (mustAsk) return setError('Qual destes é o valor?')
      if (preview) return setError('Na prévia nada é salvo.')
      // a pessoa corrigiu a categoria sugerida: aprende para a próxima vez
      if (categoryOverride && parsed && categoryOverride !== parsed.category) categoryMemory.learn(entry.place ?? entry.description, categoryOverride)
      const created = transactionsStore.addEntry(entry)
      if (entry.methodId) accountsStore.setLastUsed(entry.methodId)
      setSaved(created)
      markUsed()
      reset()
      setError('')
      onSaved?.(created)
    }

    const undo = () => {
      if (saved) transactionsStore.removeMany(saved.map((t) => t.id))
      setSaved(null)
    }

    const categories = entry?.type === 'income' ? incomeCategories : expenseCategories
    const when = entry ? dayLabel(entry.date, today) : null

    return (
      <form onSubmit={submit} className="space-y-3">
        <label htmlFor="quick-entry" className="block text-lume-aux font-medium uppercase tracking-[0.08em] text-fg-2">
          Lançamento rápido
        </label>
        <div className="flex items-center gap-2 rounded-[var(--lume-radius-md)] border border-[color-mix(in_oklab,var(--accent-mid)_35%,transparent)] bg-surface p-1.5 pl-4 shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_10%,transparent)] transition focus-within:border-accent-mid">
          <input
            ref={ref}
            id="quick-entry"
            value={text}
            autoFocus={autoFocus}
            onChange={(e) => {
              setText(e.target.value)
              setError('')
              setSaved(null)
              setAmountPick(undefined)
            }}
            placeholder={firstUse ? 'Ex.: "Mc Donalds - 80 reais"' : undefined}
            autoComplete="off"
            enterKeyHint="send"
            className="min-w-0 flex-1 bg-transparent text-lume-card text-fg placeholder:text-fg-3 focus:outline-none"
          />
          <button type="submit" aria-label="Lançar" disabled={!text.trim()}
            className="lume-grad-button grid size-10 shrink-0 place-items-center rounded-[0.8rem] text-white shadow-[var(--lume-shadow-glow)] transition active:scale-95 disabled:opacity-40 disabled:shadow-none">
            <SendHorizontal className="size-[1.1rem]" aria-hidden />
          </button>
        </div>
        <div className="flex min-h-8 flex-wrap items-center gap-1.5 text-lume-aux" aria-live="polite">
          {saved?.length ? (
            <>
              <span className="inline-flex items-center gap-1 text-fg-2">
                <Check className="size-3.5 text-success" aria-hidden />
                {saved[0].type === 'expense' ? 'Despesa' : 'Entrada'} lançada:{' '}
                <b className="font-medium text-fg">
                  {saved[0].description},{' '}
                  {saved.length > 1 ? `${saved.length}x de ${formatCents(saved[saved.length - 1].amountCents)}` : formatCents(saved[0].amountCents)}
                </b>
              </span>
              <button type="button" onClick={undo} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-medium text-accent-2 hover:text-fg">
                <Undo2 className="size-3.5" aria-hidden /> Desfazer
              </button>
              <button type="button" onClick={() => openTransactionEditor(saved[0].id)} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-medium text-accent-2 hover:text-fg">
                <Pencil className="size-3.5" aria-hidden /> Editar
              </button>
            </>
          ) : entry ? (
            <>
              <button type="button" onClick={() => { setTypeOverride(entry.type === 'expense' ? 'income' : 'expense'); setCategoryOverride(undefined) }}
                aria-label={`Tipo: ${entry.type === 'expense' ? 'despesa' : 'entrada'}. Tocar para trocar.`}
                className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-2 px-2.5 py-1 text-fg hover:border-accent-mid">
                {entry.type === 'expense' ? <ArrowDownRight className="size-3.5 text-[var(--lume-coral)]" aria-hidden /> : <ArrowUpRight className="size-3.5 text-[var(--lume-chart-income)]" aria-hidden />}
                {entry.type === 'expense' ? 'Despesa' : 'Entrada'}
              </button>
              <Chip>{entry.description}</Chip>
              {entry.place ? <Chip>Lugar: {entry.place}</Chip> : null}
              {mustAsk ? null : (
                <Chip strong>
                  {entry.installments
                    ? `${entry.installments.length}x de ${formatCents(entry.installments[entry.installments.length - 1])} (${formatCents(entry.amountCents)})`
                    : formatCents(entry.amountCents)}
                </Chip>
              )}
              <span className="relative inline-flex items-center rounded-full border border-line bg-surface-2 py-1 pl-2.5 pr-6 text-fg-2 focus-within:border-accent-mid hover:border-accent-mid">
                {entry.category}
                <span aria-hidden className="pointer-events-none absolute right-2 text-[0.6rem]">▾</span>
                <select aria-label="Categoria" value={entry.category} onChange={(e) => setCategoryOverride(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
                  {(categories.includes(entry.category) ? categories : [entry.category, ...categories]).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </span>
              {methods.length ? (
                <span className="relative inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 py-1 pl-2.5 pr-6 text-fg-2 focus-within:border-accent-mid hover:border-accent-mid">
                  {method?.kind === 'card' ? <CardIcon className="size-3.5" aria-hidden /> : <Wallet className="size-3.5" aria-hidden />}
                  {method ? method.name : 'Sem conta'}
                  {method?.kind === 'card' ? <span className="text-fg-3">· vence {shortDay(statementFor(method, entry.date).dueOn)}</span> : null}
                  <span aria-hidden className="pointer-events-none absolute right-2 text-[0.6rem]">▾</span>
                  <select aria-label="Forma de pagamento" value={method?.id ?? ''} onChange={(e) => setMethodOverride(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
                    <option value="">Sem conta ou cartão</option>
                    {methods.map((m) => (
                      <option key={m.id} value={m.id}>{m.kind === 'card' ? `Cartão ${m.name}` : m.name}</option>
                    ))}
                  </select>
                </span>
              ) : null}
              {when ? (
                <Chip>
                  <CalendarDays className="mr-1 size-3.5" aria-hidden />
                  {when}
                </Chip>
              ) : null}
              {mustAsk ? (
                <span className="flex basis-full flex-wrap items-center gap-1.5 pt-1" role="group" aria-label="Qual é o valor?">
                  <span className="text-fg">Qual é o valor?</span>
                  {entry.amountOptions!.map((c) => (
                    <button key={c} type="button" onClick={() => { setAmountPick(c); setError('') }}
                      className="rounded-full border border-accent-mid bg-accent-soft px-2.5 py-1 font-semibold text-fg hover:bg-accent hover:text-on-accent">
                      {formatCents(c)}
                    </button>
                  ))}
                </span>
              ) : null}
            </>
          ) : (
            error ? <span className="text-fg-3">{error}</span> : null
          )}
          {entry && error && !mustAsk ? <span className="basis-full text-fg-3">{error}</span> : null}
        </div>
      </form>
    )
  },
)

const shortDay = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

function Chip({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return <span className={`inline-flex items-center rounded-full border border-line bg-surface-2 px-2.5 py-1 ${strong ? 'font-semibold text-fg' : 'text-fg-2'}`}>{children}</span>
}
