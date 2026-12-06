import { Check, CheckCheck, Clock, EyeOff, Link2, Plus, RotateCcw } from 'lucide-react'
import { useMemo, useState } from 'react'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { expenseCategories, incomeCategories } from '@/features/finance/categories'
import { useCategoryRules } from '@/features/finance/category-memory'
import { useTransactions } from '@/features/finance/transactions-store'
import { dayOf } from '@/features/planner/days'
import { formatCents } from '@/lib/money'

import { ignoredImports, useIgnoredImports } from './import-store'
import { applyDecisions, review, suggested, type Decision, type ImportedTx, type ReviewItem } from './reconcile'

type Open = Extract<ReviewItem, { state: 'review' }>
const ddmm = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`
const PAGE = 30

/**
 * Revisão das movimentações importadas: cada uma chega com uma sugestão (conciliar com
 * um lançamento feito à mão, importar como novo ou ignorar). Nada vira lançamento sem
 * a pessoa tocar no botão.
 */
export function ReviewList({ items, emptyText }: { items: ImportedTx[]; emptyText: string }) {
  const txs = useTransactions()
  const ignored = useIgnoredImports()
  const rules = useCategoryRules()
  const [categories, setCategories] = useState<Record<string, string>>({})
  const [shown, setShown] = useState(PAGE)
  const [done, setDone] = useState<string | null>(null)

  const all = useMemo(() => review(items, txs, ignored, rules), [items, txs, ignored, rules])
  const open = all.filter((r): r is Open => r.state === 'review')
  const counts = { done: all.filter((r) => r.state === 'done').length, ignored: all.filter((r) => r.state === 'ignored').length, pending: all.filter((r) => r.state === 'pending').length }

  const withCategory = (d: Decision): Decision => (d.action === 'import' && categories[d.item.key] ? { ...d, category: categories[d.item.key] } : d)
  const apply = (decisions: Decision[]) => {
    const r = applyDecisions(decisions.map(withCategory), ignoredImports.add)
    const parts = [r.imported && `${r.imported} importada${r.imported > 1 ? 's' : ''}`, r.linked && `${r.linked} conciliada${r.linked > 1 ? 's' : ''}`, r.ignored && `${r.ignored} ignorada${r.ignored > 1 ? 's' : ''}`].filter(Boolean)
    setDone(parts.length ? `Pronto: ${parts.join(', ')}.` : null)
  }

  if (!all.length) return <p className="text-lume-body text-fg-3">{emptyText}</p>

  return (
    <div className="space-y-3">
      {open.length ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-lume-body text-fg-2">
            <b className="font-semibold text-fg">{open.length}</b> {open.length === 1 ? 'movimentação para revisar' : 'movimentações para revisar'}
          </p>
          <button type="button" onClick={() => apply(open.map(suggested))}
            className="lume-grad-button inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-lume-body font-medium text-white shadow-[var(--lume-shadow-glow)]">
            <CheckCheck className="size-4" aria-hidden /> Aplicar sugestões ({open.length})
          </button>
        </div>
      ) : (
        <p className="flex items-center gap-2 text-lume-body text-fg-2"><Check className="size-4 text-accent-2" aria-hidden /> Tudo revisado.</p>
      )}
      {done ? <p role="status" className="text-lume-body text-accent-2">{done}</p> : null}

      <ul className="space-y-2">
        {open.slice(0, shown).map((r) => (
          <li key={r.key}>
            <Row item={r} category={categories[r.key]} onCategory={(c) => setCategories((m) => ({ ...m, [r.key]: c }))} onDecide={(d) => apply([d])} />
          </li>
        ))}
      </ul>
      {open.length > shown ? (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="min-h-10 w-full rounded-full border border-line text-lume-body text-fg-2 hover:text-fg">
          Mostrar mais ({open.length - shown})
        </button>
      ) : null}

      <div className="space-y-1 text-lume-aux text-fg-3">
        {counts.done ? <p>{counts.done} já {counts.done === 1 ? 'está' : 'estão'} no LUME (importadas ou conciliadas).</p> : null}
        {counts.pending ? <p className="flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden /> {counts.pending} aguardando o banco processar: aparecem para revisar depois.</p> : null}
        {counts.ignored ? (
          <p className="flex flex-wrap items-center gap-1.5">
            {counts.ignored} {counts.ignored === 1 ? 'ignorada' : 'ignoradas'}.
            <button type="button" className="inline-flex items-center gap-1 text-accent-2" onClick={() => all.filter((r) => r.state === 'ignored').forEach((r) => ignoredImports.remove(r.key))}>
              <RotateCcw className="size-3.5" aria-hidden /> Revisar de novo
            </button>
          </p>
        ) : null}
      </div>
    </div>
  )
}

function Row({ item, category, onCategory, onDecide }: { item: Open; category?: string; onCategory: (c: string) => void; onDecide: (d: Decision) => void }) {
  const s = item.suggestion
  const asNew = (): Decision => {
    const type = item.direction === 'debit' ? 'expense' : 'income'
    const base = s.kind === 'new' ? s : { description: item.description.slice(0, 120), category: type === 'income' ? 'Receitas' : 'Outros' }
    return { item, action: 'import', type, description: base.description, category: category ?? base.category }
  }
  const credit = item.direction === 'credit'
  const dates = item.purchaseOn === item.postedOn ? ddmm(item.postedOn) : `compra ${ddmm(item.purchaseOn)} · processado ${ddmm(item.postedOn)}`

  return (
    <LumeSurface radius="md" className="space-y-3 px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lume-card font-medium">{item.description}</p>
          <p className="truncate text-lume-aux text-fg-3">{item.accountName} · {dates}</p>
        </div>
        <p className={`shrink-0 text-lume-card font-semibold tabular-nums ${credit ? 'text-[var(--lume-chart-income)]' : ''}`}>
          {credit ? '+' : '−'}{formatCents(item.amountCents)}
        </p>
      </div>

      {s.kind === 'match' ? (
        <p className="flex items-center gap-2 rounded-[var(--lume-radius-sm)] bg-accent-soft px-3 py-2 text-lume-body">
          <Link2 className="size-4 shrink-0 text-accent-2" aria-hidden />
          <span className="min-w-0">Você já lançou <b className="font-semibold">{s.tx.description}</b> em {ddmm(dayOf(new Date(s.tx.occurredAt)))}. É o mesmo gasto?</span>
        </p>
      ) : s.kind === 'skip' ? (
        <p className="flex items-center gap-2 rounded-[var(--lume-radius-sm)] bg-surface-2 px-3 py-2 text-lume-body text-fg-2">
          <EyeOff className="size-4 shrink-0" aria-hidden /> {s.reason}
        </p>
      ) : (
        <div className="space-y-2 text-lume-body text-fg-2">
          <p>Entra como <b className="font-semibold text-fg">{s.description}</b></p>
          <label className="flex items-center gap-2">
            <span className="shrink-0">Categoria</span>
            <select value={category ?? s.category} onChange={(e) => onCategory(e.target.value)}
              className="min-h-9 min-w-0 flex-1 rounded-full border border-line bg-surface px-3 text-lume-body text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light] sm:flex-none">
              {(s.type === 'income' ? incomeCategories : expenseCategories).map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {s.kind === 'match' ? (
          <>
            <Action primary icon={Link2} label="Conciliar" onClick={() => onDecide({ item, action: 'link', txId: s.tx.id })} />
            <Action icon={Plus} label="É outro gasto" onClick={() => onDecide(asNew())} />
          </>
        ) : s.kind === 'new' ? (
          <Action primary icon={Plus} label="Importar" onClick={() => onDecide(asNew())} />
        ) : (
          <>
            <Action primary icon={EyeOff} label="Ignorar" onClick={() => onDecide({ item, action: 'ignore' })} />
            <Action icon={Plus} label="Importar mesmo assim" onClick={() => onDecide(asNew())} />
          </>
        )}
        {s.kind !== 'skip' ? <Action icon={EyeOff} label="Ignorar" onClick={() => onDecide({ item, action: 'ignore' })} /> : null}
      </div>
    </LumeSurface>
  )
}

function Action({ icon: Icon, label, onClick, primary }: { icon: typeof Plus; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-lume-body font-medium transition ${primary ? 'bg-accent text-on-accent' : 'border border-line text-fg-2 hover:text-fg'}`}>
      <Icon className="size-4" aria-hidden /> {label}
    </button>
  )
}
