import { Check, MessageCircle, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field } from '@/components/ui/field'
import { PageHeader, SectionTitle } from '@/components/ui/page-header'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { parseMoneyInput } from '@/features/finance/money-input'
import { useRecurring } from '@/features/finance/recurring-store'
import { nextPayday } from '@/features/finance/salary-plan'
import { dayOf, type Day } from '@/features/planner/days'
import { PlannerNav } from '@/features/planner/planner-nav'
import {
  groupShopping, planFor, SHOPPING_CATEGORIES, shoppingStore, shoppingText, useShopping,
  type ShoppingInput, type ShoppingItem, type ShoppingPlan,
} from '@/features/shopping/shopping-store'
import { formatCents } from '@/lib/money'
import { shareText } from '@/lib/share'

type When = 'today' | 'in2' | 'payday' | 'none' | 'date'
const WHEN: { value: When; label: string }[] = [
  { value: 'today', label: 'Hoje' },
  { value: 'in2', label: 'Daqui 2 dias' },
  { value: 'payday', label: 'Quando receber' },
  { value: 'date', label: 'Outro dia' },
  { value: 'none', label: 'Sem data' },
]
const centsToInput = (c: number) => (c / 100).toFixed(2).replace('.', ',')
const chip = (on: boolean) =>
  `min-h-9 shrink-0 rounded-full border px-3 text-lume-aux font-medium transition ${on ? 'border-accent bg-accent-soft text-fg' : 'border-line text-fg-2 hover:bg-surface-2'}`

function toPlan(when: When, day: string, today: Day): Pick<ShoppingInput, 'plan' | 'plannedOn'> {
  if (when === 'date') return day ? { plan: 'date', plannedOn: day } : { plan: 'none', plannedOn: null }
  return planFor(when, today)
}
const whenOf = (i: Pick<ShoppingItem, 'plan' | 'plannedOn'>, today: Day): When =>
  i.plan === 'payday' ? 'payday' : i.plan === 'none' ? 'none' : i.plannedOn === today ? 'today' : 'date'

/** Lista de compras em checklist: mercado e qualquer outra compra, com quando comprar. */
export function ShoppingPage() {
  const all = useShopping()
  const recurring = useRecurring()
  const [today] = useState(() => dayOf(new Date()))
  const [filter, setFilter] = useState<string>('Todas')
  const [editing, setEditing] = useState<ShoppingItem | null>(null)
  const payday = nextPayday(recurring, today)
  const list = filter === 'Todas' ? all : all.filter((i) => i.category === filter)
  const groups = groupShopping(list, today, payday)
  const bought = list.filter((i) => i.boughtAt)
  const usedCats = SHOPPING_CATEGORIES.filter((c) => all.some((i) => i.category === c))
  const openTotal = groups.reduce((s, g) => s + g.totalCents, 0)

  return (
    <div className="space-y-5 lg:max-w-3xl">
      <div className="space-y-2">
        <PageHeader title="Organizar" />
        <PlannerNav />
      </div>

      <AddForm today={today} payday={payday} defaultCategory={filter === 'Todas' ? 'Mercado' : filter} />

      {usedCats.length > 1 ? (
        <div role="radiogroup" aria-label="Filtrar por tipo" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {['Todas', ...usedCats].map((c) => (
            <button key={c} type="button" role="radio" aria-checked={filter === c} onClick={() => setFilter(c)} className={chip(filter === c)}>{c}</button>
          ))}
        </div>
      ) : null}

      {groups.length ? (
        <div className="flex items-center justify-between gap-2">
          <p className="text-lume-body text-fg-2">
            {groups.reduce((n, g) => n + g.items.length, 0)} para comprar{openTotal ? ` · cerca de ${formatCents(openTotal)}` : ''}
          </p>
          <button type="button" onClick={() => void shareText(shoppingText(groups), 'Lista de compras')} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-lume-aux font-medium text-fg-2 hover:bg-surface-2">
            <MessageCircle className="size-3.5" aria-hidden /> Enviar
          </button>
        </div>
      ) : null}

      {groups.map((g) => (
        <section key={g.key} className="space-y-2" aria-label={g.title}>
          <SectionTitle action={g.totalCents ? <span className="text-lume-aux text-fg-3">{formatCents(g.totalCents)}</span> : undefined}>{g.title}</SectionTitle>
          <ul className="space-y-1.5">
            {g.items.map((i) => <Row key={i.id} item={i} onEdit={() => setEditing(i)} />)}
          </ul>
        </section>
      ))}

      {bought.length ? (
        <section className="space-y-2" aria-label="Comprados">
          <SectionTitle action={<button type="button" onClick={() => shoppingStore.clearBought()} className="min-h-9 text-lume-aux font-medium text-accent-2 hover:text-fg">Limpar</button>}>Comprados</SectionTitle>
          <ul className="space-y-1.5">
            {bought.map((i) => <Row key={i.id} item={i} onEdit={() => setEditing(i)} />)}
          </ul>
        </section>
      ) : null}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title="Item da lista">
        {editing ? <EditForm item={editing} today={today} onDone={() => setEditing(null)} /> : null}
      </Sheet>
    </div>
  )
}

function Row({ item: i, onEdit }: { item: ShoppingItem; onEdit: () => void }) {
  const done = !!i.boughtAt
  return (
    <li className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-3 py-2">
      <button type="button" role="checkbox" aria-checked={done} aria-label={i.title} onClick={() => shoppingStore.toggle(i.id)}
        className={`grid size-7 shrink-0 place-items-center rounded-full border-2 transition ${done ? 'border-accent bg-accent text-white' : 'border-line-strong'}`}>
        {done ? <Check className="size-4" aria-hidden /> : null}
      </button>
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left" aria-label={`Editar ${i.title}`}>
        <span className={`block truncate text-lume-body ${done ? 'text-fg-3 line-through' : ''}`}>{i.title}</span>
        <span className="block text-[0.7rem] text-fg-3">{i.category}</span>
      </button>
      {i.priceCents ? <span className={`text-lume-aux font-medium ${done ? 'text-fg-3' : 'text-fg-2'}`}>{formatCents(i.priceCents)}</span> : null}
    </li>
  )
}

function WhenPicker({ when, setWhen, day, setDay, payday }: { when: When; setWhen: (w: When) => void; day: string; setDay: (d: string) => void; payday: Day | null }) {
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label="Quando comprar" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {WHEN.map((w) => (
          <button key={w.value} type="button" role="radio" aria-checked={when === w.value} onClick={() => setWhen(w.value)} className={chip(when === w.value)}>{w.label}</button>
        ))}
      </div>
      {when === 'date' ? <Field label="Dia" type="date" value={day} onChange={(e) => setDay(e.target.value)} /> : null}
      {when === 'payday' ? (
        <p className="text-lume-aux text-fg-3">
          {payday ? `Sua próxima entrada fixa cai em ${payday.slice(8, 10)}/${payday.slice(5, 7)}.` : 'Cadastre sua entrada fixa (salário) em Finanças → Contas fixas para ver o dia.'}
        </p>
      ) : null}
    </div>
  )
}

function AddForm({ today, payday, defaultCategory }: { today: Day; payday: Day | null; defaultCategory: string }) {
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [category, setCategory] = useState(defaultCategory)
  const [when, setWhen] = useState<When>('none')
  const [day, setDay] = useState('')
  const [more, setMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const cents = parseMoneyInput(price)
    try {
      shoppingStore.add({ title, category, priceCents: cents && cents > 0 ? cents : null, ...toPlan(when, day, today) })
      setTitle('')
      setPrice('')
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
    }
  }

  return (
    <form onSubmit={add} className="space-y-3 rounded-[var(--lume-radius-lg)] border border-line bg-surface p-4">
      <div className="flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Novo item</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} onFocus={() => setMore(true)} placeholder="Adicionar item" maxLength={120} aria-label="Novo item"
            className="block min-h-12 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface-2 px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
        </label>
        <button type="submit" aria-label="Adicionar à lista" disabled={!title.trim()}
          className="lume-grad-button grid size-12 shrink-0 place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow)] transition active:scale-95 disabled:opacity-50">
          <Plus className="size-5" aria-hidden />
        </button>
      </div>
      {more ? (
        <>
          <WhenPicker when={when} setWhen={setWhen} day={day} setDay={setDay} payday={payday} />
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-2.5">
              <span className="block text-lume-aux font-medium text-fg-2">Tipo</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Tipo"
                className="block min-h-11 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-3 text-base text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light] focus:border-accent focus:outline-none">
                {SHOPPING_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="block space-y-2.5">
              <span className="block text-lume-aux font-medium text-fg-2">Valor (opcional)</span>
              <input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="R$ 0,00" aria-label="Valor (opcional)"
                className="block min-h-11 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-3 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
            </label>
          </div>
        </>
      ) : null}
      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
    </form>
  )
}

function EditForm({ item, today, onDone }: { item: ShoppingItem; today: Day; onDone: () => void }) {
  const recurring = useRecurring()
  const [title, setTitle] = useState(item.title)
  const [price, setPrice] = useState(item.priceCents ? centsToInput(item.priceCents) : '')
  const [category, setCategory] = useState(item.category)
  const [when, setWhen] = useState<When>(whenOf(item, today))
  const [day, setDay] = useState(item.plannedOn ?? '')
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const cents = parseMoneyInput(price)
    const plan: { plan: ShoppingPlan; plannedOn: Day | null } = toPlan(when, day, today)
    shoppingStore.update(item.id, { title, category, priceCents: cents && cents > 0 ? cents : null, ...plan })
    onDone()
  }
  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <Field label="Item" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
      <WhenPicker when={when} setWhen={setWhen} day={day} setDay={setDay} payday={nextPayday(recurring, today)} />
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
