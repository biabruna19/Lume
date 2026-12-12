import { Check, MessageCircle, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { parseMoneyInput } from '@/features/finance/money-input'
import { useRecurring } from '@/features/finance/recurring-store'
import { nextPayday } from '@/features/finance/salary-plan'
import { dayOf, type Day } from '@/features/planner/days'
import { PlannerNav } from '@/features/planner/planner-nav'
import {
  groupShopping, SHOPPING_CATEGORIES, shoppingStore, shoppingText, useShopping,
  type ShoppingInput, type ShoppingItem,
} from '@/features/shopping/shopping-store'
import { formatCents } from '@/lib/money'
import { shareText } from '@/lib/share'

const centsToInput = (c: number) => (c / 100).toFixed(2).replace('.', ',')
const selectCls =
  'block min-h-11 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface-2 px-3 text-base text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light] focus:border-accent focus:outline-none'

/** Com dia escolhido no calendário, a compra é para esse dia; sem dia, fica em "Sem data". */
const planOf = (day: string): Pick<ShoppingInput, 'plan' | 'plannedOn'> => (day ? { plan: 'date', plannedOn: day } : { plan: 'none', plannedOn: null })

/** Lista de compras em checklist: mercado e qualquer outra compra, com quando comprar. */
export function ShoppingPage() {
  const list = useShopping()
  const recurring = useRecurring()
  const [today] = useState(() => dayOf(new Date()))
  const [editing, setEditing] = useState<ShoppingItem | null>(null)
  const payday = nextPayday(recurring, today)
  const groups = groupShopping(list, today, payday)
  const bought = list.filter((i) => i.boughtAt)
  const openCount = groups.reduce((n, g) => n + g.items.length, 0)
  const openTotal = groups.reduce((s, g) => s + g.totalCents, 0)

  return (
    <div className="space-y-6 lg:max-w-3xl">
      <div className="space-y-2">
        <PageHeader title="Organizar" />
        <PlannerNav />
      </div>

      <AddForm today={today} />

      {openCount ? (
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-lume-aux text-fg-3">{openCount === 1 ? '1 item para comprar' : `${openCount} itens para comprar`}</p>
            {openTotal ? <p className="text-lume-card font-semibold">{formatCents(openTotal)}</p> : null}
          </div>
          <button type="button" onClick={() => void shareText(shoppingText(groups), 'Lista de compras')}
            className="inline-flex min-h-10 items-center gap-1.5 text-lume-aux font-medium text-accent-2 hover:text-fg">
            <MessageCircle className="size-4" aria-hidden /> Enviar lista
          </button>
        </div>
      ) : null}

      {groups.map((g) => (
        <section key={g.key} className="space-y-2" aria-label={g.title}>
          <div className="flex items-baseline justify-between gap-3 px-1">
            <h2 className="text-lume-aux font-semibold uppercase tracking-[0.12em] text-fg-2">{g.title}</h2>
            {g.totalCents ? <span className="text-lume-aux text-fg-3">{formatCents(g.totalCents)}</span> : null}
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--lume-radius-lg)] border border-line bg-surface">
            {g.items.map((i) => <Row key={i.id} item={i} onEdit={() => setEditing(i)} />)}
          </ul>
        </section>
      ))}

      {bought.length ? (
        <section className="space-y-2" aria-label="Comprados">
          <div className="flex items-baseline justify-between gap-3 px-1">
            <h2 className="text-lume-aux font-semibold uppercase tracking-[0.12em] text-fg-3">Comprados</h2>
            <button type="button" onClick={() => shoppingStore.clearBought()} className="min-h-9 text-lume-aux font-medium text-accent-2 hover:text-fg">Limpar</button>
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--lume-radius-lg)] border border-line bg-surface/60">
            {bought.map((i) => <Row key={i.id} item={i} onEdit={() => setEditing(i)} />)}
          </ul>
        </section>
      ) : null}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title="Item da lista">
        {editing ? <EditForm item={editing} onDone={() => setEditing(null)} /> : null}
      </Sheet>
    </div>
  )
}

function Row({ item: i, onEdit }: { item: ShoppingItem; onEdit: () => void }) {
  const done = !!i.boughtAt
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <button type="button" role="checkbox" aria-checked={done} aria-label={i.title} onClick={() => shoppingStore.toggle(i.id)}
        className={`grid size-6 shrink-0 place-items-center rounded-[0.45rem] border-2 transition ${done ? 'border-accent bg-accent text-white' : 'border-line-strong hover:border-accent'}`}>
        {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
      </button>
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left" aria-label={`Editar ${i.title}`}>
        <span className="min-w-0">
          <span className={`block truncate text-lume-body ${done ? 'text-fg-3 line-through' : ''}`}>{i.title}</span>
          {i.category !== 'Mercado' ? <span className="block text-[0.72rem] text-fg-3">{i.category}</span> : null}
        </span>
        {i.priceCents ? <span className={`shrink-0 text-lume-aux ${done ? 'text-fg-3' : 'text-fg-2'}`}>{formatCents(i.priceCents)}</span> : null}
      </button>
    </li>
  )
}

function AddForm({ today }: { today: Day }) {
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState<string>('Mercado')
  const [day, setDay] = useState('')
  const [error, setError] = useState<string | null>(null)
  const open = !!title.trim()

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const cents = parseMoneyInput(price)
    try {
      shoppingStore.add({ title, category, priceCents: cents && cents > 0 ? cents : null, ...planOf(day) })
      setTitle('')
      setPrice('')
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    }
  }

  return (
    <form onSubmit={add} className="space-y-3">
      <div className="flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-5 pr-1.5 focus-within:border-accent">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="O que precisa comprar?" maxLength={120} aria-label="Novo item"
          className="min-h-10 min-w-0 flex-1 bg-transparent text-base text-fg placeholder:text-fg-3 focus:outline-none" />
        <button type="submit" aria-label="Adicionar à lista" disabled={!open}
          className="lume-grad-button grid size-10 shrink-0 place-items-center rounded-full text-white transition active:scale-95 disabled:opacity-40">
          <Plus className="size-5" aria-hidden />
        </button>
      </div>
      {open ? (
        <div className="grid grid-cols-2 gap-2 px-1">
          <label className="block space-y-1.5">
            <span className="block text-lume-aux font-medium text-fg-2">Dia (opcional)</span>
            <input type="date" value={day} min={today} onChange={(e) => setDay(e.target.value)} className={selectCls} />
          </label>
          <label className="block space-y-1.5">
            <span className="block text-lume-aux font-medium text-fg-2">Valor</span>
            <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="R$ 0,00" aria-label="Valor (opcional)"
              className={`${selectCls} placeholder:text-fg-3`} />
          </label>
          <label className="col-span-2 block space-y-1.5">
            <span className="block text-lume-aux font-medium text-fg-2">Tipo</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls}>
              {SHOPPING_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
    </form>
  )
}

function EditForm({ item, onDone }: { item: ShoppingItem; onDone: () => void }) {
  const [title, setTitle] = useState(item.title)
  const [price, setPrice] = useState(item.priceCents ? centsToInput(item.priceCents) : '')
  const [category, setCategory] = useState(item.category)
  const [day, setDay] = useState(item.plannedOn ?? '')
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const cents = parseMoneyInput(price)
    shoppingStore.update(item.id, { title, category, priceCents: cents && cents > 0 ? cents : null, ...planOf(day) })
    onDone()
  }
  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <Field label="Item" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
      <Field label="Dia (opcional)" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-2.5">
          <span className="block text-lume-body font-medium">Tipo</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}
            className="block min-h-12 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light] focus:border-accent focus:outline-none">
            {SHOPPING_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <Field label="Valor (R$)" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" />
      </div>
      <LumeButton type="submit" className="w-full" disabled={!title.trim()}>Salvar</LumeButton>
      <LumeButton variant="link" className="w-full !text-[var(--lume-danger)]" onClick={() => { shoppingStore.remove([item.id]); onDone() }}>
        <Trash2 className="size-4" aria-hidden /> Excluir
      </LumeButton>
    </form>
  )
}
