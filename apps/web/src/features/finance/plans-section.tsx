import { Plus, Repeat, Target, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { EmptyState } from '@/components/ui/empty-state'
import { Field, SelectField } from '@/components/ui/field'
import { SectionTitle } from '@/components/ui/page-header'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { formatCents } from '@/lib/money'

import { usePaymentMethods } from './accounts-store'
import { categoryInfo, expenseCategories, incomeCategories } from './categories'
import { parseMoneyInput } from './money-input'
import { isoDate } from './parse-entry'
import { budgetsByCategory, budgetStatus, budgetsStore, monthKey, spentByCategory, useBudgets, type BudgetStatus } from './plans-store'
import { dueDate, recurringStore, useRecurring, type Recurring } from './recurring-store'
import { useTransactions } from './transactions-store'

const centsToInput = (c: number) => (c / 100).toFixed(2).replace('.', ',')

function AddButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="inline-flex min-h-9 items-center gap-1 text-lume-aux font-medium text-accent-2 hover:text-fg">
      <Plus className="size-3.5" aria-hidden /> Adicionar
    </button>
  )
}

const statusText: Record<BudgetStatus, string> = { ok: '', near: 'Perto do limite', over: 'Passou do limite' }
const statusBar: Record<BudgetStatus, string> = { ok: 'bg-accent', near: 'bg-warning', over: 'bg-danger' }

/** Orçamento do mês: limite por categoria, quanto já foi gasto e aviso perto do limite. */
export function BudgetsSection({ today }: { today: Date }) {
  const budgets = useBudgets()
  const txs = useTransactions()
  const [editing, setEditing] = useState<{ category?: string } | null>(null)
  const month = monthKey(today)
  const spent = spentByCategory(txs, month)
  const rows = [...budgetsByCategory(budgets).values()]

  return (
    <section className="space-y-3">
      <SectionTitle action={<AddButton onClick={() => setEditing({})} label="Adicionar orçamento" />}>Orçamento do mês</SectionTitle>
      {rows.length ? (
        <LumeSurface radius="md" className="divide-y divide-line">
          {rows.map((b) => {
            const used = spent.get(b.category) ?? 0
            const status = budgetStatus(used, b.limitCents)
            const pct = Math.min(100, Math.round((used / b.limitCents) * 100))
            const Icon = categoryInfo(b.category).icon
            return (
              <button key={b.id} type="button" onClick={() => setEditing({ category: b.category })} className="block w-full space-y-2 px-4 py-3 text-left transition hover:bg-surface-2">
                <span className="flex items-center gap-2.5">
                  <Icon className="size-4 shrink-0 text-fg-2" aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-lume-card font-medium">{b.category}</span>
                  <span className="shrink-0 text-lume-aux text-fg-2">
                    {formatCents(used)} de {formatCents(b.limitCents)}
                  </span>
                </span>
                <span className="block h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={`${b.category}: ${pct}% do limite`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <span className={`block h-full rounded-full ${statusBar[status]}`} style={{ width: `${pct}%` }} />
                </span>
                {status !== 'ok' ? (
                  <span className={`block text-lume-aux font-medium ${status === 'over' ? 'text-danger' : 'text-warning'}`}>
                    {statusText[status]}
                    {status === 'over' ? ` · ${formatCents(used - b.limitCents)} acima` : ` · restam ${formatCents(b.limitCents - used)}`}
                  </span>
                ) : null}
              </button>
            )
          })}
        </LumeSurface>
      ) : (
        <EmptyState icon={Target} title="Sem orçamento definido" description="Defina quanto quer gastar por categoria no mês e acompanhe aqui." />
      )}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.category ? `Orçamento de ${editing.category}` : 'Novo orçamento'}>
        {editing ? <BudgetForm initial={editing.category} taken={rows.map((r) => r.category)} onDone={() => setEditing(null)} /> : null}
      </Sheet>
    </section>
  )
}

function BudgetForm({ initial, taken, onDone }: { initial?: string; taken: string[]; onDone: () => void }) {
  const current = initial ? budgetsByCategory(budgetsStore.list()).get(initial) : undefined
  const options = initial ? [initial] : expenseCategories.filter((c) => !taken.includes(c))
  const [category, setCategory] = useState(initial ?? options[0] ?? '')
  const [amount, setAmount] = useState(current ? centsToInput(current.limitCents) : '')
  const [error, setError] = useState<string | null>(null)
  const parsed = parseMoneyInput(amount)
  const cents = parsed && parsed > 0 ? parsed : null
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!cents || !category) return
    try {
      budgetsStore.set(category, cents)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    }
  }
  if (!options.length) return <p className="pb-2 text-lume-body text-fg-2">Todas as categorias já têm orçamento. Toque em uma delas para mudar o limite.</p>
  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <SelectField label="Categoria" value={category} onChange={(e) => setCategory(e.target.value)} disabled={!!initial}>
        {options.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </SelectField>
      <Field label="Limite por mês (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" required autoFocus />
      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
      <LumeButton type="submit" className="w-full" disabled={!cents}>Salvar</LumeButton>
      {initial ? (
        <LumeButton variant="link" className="w-full !text-[var(--lume-danger)]" onClick={() => { budgetsStore.removeCategory(initial); onDone() }}>
          <Trash2 className="size-4" aria-hidden /> Remover orçamento
        </LumeButton>
      ) : null}
    </form>
  )
}

/** Contas fixas e assinaturas: viram lançamento sozinhas no dia de cada mês. */
export function RecurringSection({ today }: { today: Date }) {
  const items = useRecurring()
  const [editing, setEditing] = useState<{ id?: string } | null>(null)
  const todayIso = isoDate(today)
  const active = items.filter((r) => !r.endsOn || r.endsOn >= todayIso)
  const monthlyOut = active.reduce((s, r) => s + (r.type === 'expense' ? r.amountCents : 0), 0)

  return (
    <section className="space-y-3">
      <SectionTitle action={<AddButton onClick={() => setEditing({})} label="Adicionar conta fixa" />}>Contas fixas</SectionTitle>
      {items.length ? (
        <LumeSurface radius="md" className="divide-y divide-line">
          {items.map((r) => {
            const Icon = categoryInfo(r.category).icon
            const ended = !!r.endsOn && r.endsOn < todayIso
            return (
              <button key={r.id} type="button" onClick={() => setEditing({ id: r.id })} className={`flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-2 ${ended ? 'opacity-55' : ''}`}>
                <Icon className="size-4 shrink-0 text-fg-2" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lume-card font-medium">{r.description}</span>
                  <span className="block text-lume-aux text-fg-3">{ended ? 'Encerrada' : `Todo dia ${r.day}`} · {r.category}</span>
                </span>
                <span className={`shrink-0 text-lume-body font-medium ${r.type === 'income' ? 'text-[var(--lume-chart-income)]' : ''}`}>
                  {r.type === 'income' ? '+' : ''}
                  {formatCents(r.amountCents)}
                </span>
              </button>
            )
          })}
          {monthlyOut ? <p className="px-4 py-3 text-lume-aux text-fg-2">Saídas fixas por mês: <span className="font-medium text-fg">{formatCents(monthlyOut)}</span></p> : null}
        </LumeSurface>
      ) : (
        <EmptyState icon={Repeat} title="Nenhuma conta fixa" description="Aluguel, assinaturas ou salário: cadastre uma vez e o lançamento aparece sozinho todo mês." />
      )}
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Conta fixa' : 'Nova conta fixa'}>
        {editing ? <RecurringForm today={today} item={editing.id ? recurringStore.get(editing.id) : undefined} onDone={() => setEditing(null)} /> : null}
      </Sheet>
    </section>
  )
}

export function RecurringForm({ today, item, onDone }: { today: Date; item?: Recurring; onDone: () => void }) {
  const methods = usePaymentMethods()
  const [description, setDescription] = useState(item?.description ?? '')
  const [type, setType] = useState<'expense' | 'income'>(item?.type ?? 'expense')
  const [category, setCategory] = useState(item?.category ?? 'Assinaturas')
  const [amount, setAmount] = useState(item ? centsToInput(item.amountCents) : '')
  const [day, setDay] = useState(String(item?.day ?? today.getDate()))
  const [methodId, setMethodId] = useState(item?.methodId ?? '')
  const [error, setError] = useState<string | null>(null)
  const parsed = parseMoneyInput(amount)
  const cents = parsed && parsed > 0 ? parsed : null
  const dayNum = Number(day)
  const validDay = Number.isInteger(dayNum) && dayNum >= 1 && dayNum <= 31
  const cats = type === 'income' ? incomeCategories : expenseCategories
  const ended = !!item?.endsOn && item.endsOn < isoDate(today)
  // conta nova: o primeiro lançamento é neste mês se o dia ainda não passou; senão, no próximo
  const firstDate = (() => {
    if (item || !validDay) return null
    const thisMonth = dueDate(monthKey(today), dayNum)
    const next = new Date(today.getFullYear(), today.getMonth() + 1, 1)
    const d = thisMonth >= isoDate(today) ? thisMonth : dueDate(monthKey(next), dayNum)
    return `${d.slice(8, 10)}/${d.slice(5, 7)}`
  })()

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!cents || !validDay || !description.trim()) return
    const input = { description, type, category: cats.includes(category) ? category : cats[0], amountCents: cents, day: dayNum, methodId: methodId || null }
    try {
      if (item) recurringStore.update(item.id, input)
      else recurringStore.add(input)
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    }
  }

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
        {(['expense', 'income'] as const).map((t) => (
          <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => { setType(t); setCategory(t === 'income' ? 'Salário' : 'Assinaturas') }}
            className={`min-h-11 rounded-full border text-lume-body font-medium transition ${type === t ? 'border-accent bg-accent-soft text-fg' : 'border-line text-fg-2 hover:bg-surface-2'}`}>
            {t === 'expense' ? 'Despesa' : 'Entrada'}
          </button>
        ))}
      </div>
      <Field label="Nome" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={type === 'expense' ? 'Ex.: Aluguel, Netflix' : 'Ex.: Salário'} maxLength={80} required />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Valor (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" required />
        <Field label="Dia do mês" type="number" inputMode="numeric" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} required hint={dayNum > 28 && validDay ? 'Em meses mais curtos, no último dia' : undefined} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Categoria" value={cats.includes(category) ? category : cats[0]} onChange={(e) => setCategory(e.target.value)}>
          {cats.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </SelectField>
        <SelectField label="Conta ou cartão" value={methodId} onChange={(e) => setMethodId(e.target.value)}>
          <option value="">Não informar</option>
          {methods.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </SelectField>
      </div>
      {firstDate ? <p className="text-lume-aux text-fg-2">Primeiro lançamento: {firstDate}{firstDate === `${isoDate(today).slice(8, 10)}/${isoDate(today).slice(5, 7)}` ? ' (hoje)' : ''}</p> : null}
      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
      <LumeButton type="submit" className="w-full" disabled={!cents || !validDay || !description.trim()}>Salvar</LumeButton>
      {item && !ended ? (
        <LumeButton variant="link" className="w-full" onClick={() => { recurringStore.stop(item.id); onDone() }}>
          Encerrar (os lançamentos já criados continuam)
        </LumeButton>
      ) : null}
      {item ? (
        <LumeButton variant="link" className="w-full !text-[var(--lume-danger)]" onClick={() => { recurringStore.remove([item.id]); onDone() }}>
          <Trash2 className="size-4" aria-hidden /> Excluir conta fixa
        </LumeButton>
      ) : null}
    </form>
  )
}
