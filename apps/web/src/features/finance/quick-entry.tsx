import { ArrowDownRight, ArrowUpRight, Check, SendHorizontal, Undo2 } from 'lucide-react'
import { forwardRef, useState, type FormEvent } from 'react'

import { formatCents } from '@/lib/money'

import { parseEntry, type EntryType, type ParsedEntry } from './parse-entry'
import { transactionsStore, type Transaction } from './transactions-store'

/**
 * Lançamento rápido em linguagem natural ("Mc Donalds - 80 reais").
 * Mostra como o texto foi entendido antes de salvar; o tipo pode ser trocado
 * com um toque. `preview` (só na tela de demonstração) não salva nada.
 */
export const QuickEntry = forwardRef<HTMLInputElement, { preview?: boolean; initialText?: string; defaultType?: EntryType; autoFocus?: boolean; onSaved?: (t: Transaction) => void }>(
  function QuickEntry({ preview = false, initialText = '', defaultType, autoFocus, onSaved }, ref) {
    const [text, setText] = useState(initialText)
    const [typeOverride, setTypeOverride] = useState<EntryType | undefined>(defaultType)
    const [saved, setSaved] = useState<Transaction | null>(null)
    const [error, setError] = useState('')
    const parsed = parseEntry(text)
    const entry: ParsedEntry | null = parsed && typeOverride ? { ...parsed, type: typeOverride, category: typeOverride === 'income' && parsed.type === 'expense' ? 'Receitas' : parsed.category } : parsed

    const submit = (e: FormEvent) => {
      e.preventDefault()
      if (!entry) {
        setError('Escreva o que foi e o valor, por exemplo "Uber 23,50".')
        return
      }
      if (preview) {
        setError('Na prévia nada é salvo.')
        return
      }
      const t = transactionsStore.add(entry)
      setSaved(t)
      setText('')
      setTypeOverride(defaultType)
      setError('')
      onSaved?.(t)
    }

    const undo = () => {
      if (saved) transactionsStore.remove(saved.id)
      setSaved(null)
    }

    return (
      <form onSubmit={submit} className="space-y-2">
        <label htmlFor="quick-entry" className="text-lume-aux font-medium uppercase tracking-[0.08em] text-fg-2">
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
            }}
            placeholder='Ex.: "Mc Donalds - 80 reais"'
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
          {saved ? (
            <>
              <span className="inline-flex items-center gap-1 text-fg-2">
                <Check className="size-3.5 text-[var(--lume-chart-income)]" aria-hidden />
                {saved.type === 'expense' ? 'Despesa' : 'Entrada'} lançada: <b className="font-medium text-fg">{saved.description}, {formatCents(saved.amountCents)}</b>
              </span>
              <button type="button" onClick={undo} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-medium text-accent-2 hover:text-fg">
                <Undo2 className="size-3.5" aria-hidden /> Desfazer
              </button>
            </>
          ) : entry ? (
            <>
              <button type="button" onClick={() => setTypeOverride(entry.type === 'expense' ? 'income' : 'expense')} aria-label={`Tipo: ${entry.type === 'expense' ? 'despesa' : 'entrada'}. Tocar para trocar.`}
                className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-surface-2 px-2.5 py-1 text-fg hover:border-accent-mid">
                {entry.type === 'expense' ? <ArrowDownRight className="size-3.5 text-[var(--lume-coral)]" aria-hidden /> : <ArrowUpRight className="size-3.5 text-[var(--lume-chart-income)]" aria-hidden />}
                {entry.type === 'expense' ? 'Despesa' : 'Entrada'}
              </button>
              <Chip>{entry.description}</Chip>
              <Chip strong>{formatCents(entry.amountCents)}</Chip>
              <Chip>{entry.category}</Chip>
            </>
          ) : (
            <span className="text-fg-3">{error || 'Escreva o que gastou e quanto. O LUME entende o resto.'}</span>
          )}
          {entry && error ? <span className="basis-full text-fg-3">{error}</span> : null}
        </div>
      </form>
    )
  },
)

function Chip({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return <span className={`inline-flex items-center rounded-full border border-line bg-surface-2 px-2.5 py-1 ${strong ? 'font-semibold text-fg' : 'text-fg-2'}`}>{children}</span>
}
