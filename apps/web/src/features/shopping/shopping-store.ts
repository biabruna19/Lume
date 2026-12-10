import { useSyncExternalStore } from 'react'

import { addDays, isDay, type Day } from '@/features/planner/days'
import { localCollection, newId } from '@/features/planner/local-collection'

/**
 * Lista de compras em checklist: mercado e qualquer outra compra. Cada item diz
 * quando comprar (um dia, "quando eu receber" ou sem data) e, se quiser, quanto
 * deve custar (centavos inteiros). Fica neste aparelho e sincroniza com a tabela
 * `shopping_items`.
 */
export type ShoppingPlan = 'none' | 'date' | 'payday'
export type ShoppingItem = {
  id: string
  title: string
  category: string
  priceCents: number | null
  plan: ShoppingPlan
  plannedOn: Day | null
  boughtAt: string | null
  createdAt: string
  updatedAt: string
  synced?: boolean
}

export const SHOPPING_CATEGORIES = ['Mercado', 'Casa', 'Farmácia', 'Roupas', 'Presentes', 'Outros'] as const
export const SHOPPING_LIMITS = { title: 120, category: 30, cents: 100_000_000_000 }

const isIso = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isCents = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= SHOPPING_LIMITS.cents
const isText = (v: unknown, max: number) => typeof v === 'string' && v.trim().length > 0 && v.length <= max

export const isValidShopping = (i: ShoppingItem) =>
  typeof i.id === 'string' &&
  isText(i.title, SHOPPING_LIMITS.title) &&
  isText(i.category, SHOPPING_LIMITS.category) &&
  (i.priceCents === null || isCents(i.priceCents)) &&
  (i.plan === 'none' || i.plan === 'payday' || (i.plan === 'date' && isDay(i.plannedOn))) &&
  (i.plannedOn === null || isDay(i.plannedOn)) &&
  (i.boughtAt === null || isIso(i.boughtAt)) &&
  isIso(i.createdAt) && isIso(i.updatedAt)

const sanitize = (raw: unknown): ShoppingItem[] =>
  Array.isArray(raw) ? raw.filter((x): x is ShoppingItem => !!x && typeof x === 'object' && isValidShopping(x as ShoppingItem)) : []

const items = localCollection<ShoppingItem>('lume.shopping.v1', sanitize, (a, b) => a.createdAt.localeCompare(b.createdAt))

export type ShoppingInput = Pick<ShoppingItem, 'title' | 'category' | 'priceCents' | 'plan' | 'plannedOn'>

function save(next: ShoppingItem) {
  const clean = { ...next, title: next.title.trim(), category: next.category.trim(), plannedOn: next.plan === 'date' ? next.plannedOn : null }
  if (!isValidShopping(clean)) throw new TypeError('Confira o item.')
  items.patch([clean])
  return clean
}

export const shoppingStore = {
  ...items,
  add(input: ShoppingInput, now = new Date()) {
    const stamp = now.toISOString()
    return save({ id: newId(), ...input, boughtAt: null, createdAt: stamp, updatedAt: stamp })
  },
  update(id: string, input: ShoppingInput, now = new Date()) {
    const cur = items.get(id)
    if (cur) save({ ...cur, ...input, updatedAt: now.toISOString() })
  },
  toggle(id: string, now = new Date()) {
    const cur = items.get(id)
    if (cur) save({ ...cur, boughtAt: cur.boughtAt ? null : now.toISOString(), updatedAt: now.toISOString() })
  },
  clearBought() {
    items.remove(items.list().filter((i) => i.boughtAt).map((i) => i.id))
  },
}

export const useShopping = () => useSyncExternalStore(items.subscribe, items.list, items.list)

/** Atalhos de "quando": hoje, daqui 2 dias, quando receber, sem data. */
export const planFor = (choice: 'today' | 'in2' | 'payday' | 'none', today: Day): Pick<ShoppingItem, 'plan' | 'plannedOn'> =>
  choice === 'today' ? { plan: 'date', plannedOn: today } : choice === 'in2' ? { plan: 'date', plannedOn: addDays(today, 2) } : { plan: choice, plannedOn: null }

export type ShoppingGroup = { key: string; title: string; items: ShoppingItem[]; totalCents: number }

/**
 * Agrupa os itens ainda não comprados: Hoje (inclui atrasados), cada dia que vem,
 * Quando eu receber (com o dia, se houver entrada fixa) e Sem data.
 */
export function groupShopping(list: ShoppingItem[], today: Day, payday: Day | null): ShoppingGroup[] {
  const open = list.filter((i) => !i.boughtAt)
  const groups = new Map<string, ShoppingGroup>()
  const put = (key: string, title: string, it: ShoppingItem) => {
    const g = groups.get(key) ?? { key, title, items: [], totalCents: 0 }
    g.items.push(it)
    g.totalCents += it.priceCents ?? 0
    groups.set(key, g)
  }
  const br = (d: Day) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
  for (const it of open) {
    if (it.plan === 'date' && it.plannedOn) {
      if (it.plannedOn <= today) put('0', 'Hoje', it)
      else put(`1:${it.plannedOn}`, it.plannedOn === addDays(today, 1) ? 'Amanhã' : br(it.plannedOn), it)
    } else if (it.plan === 'payday') put('2', payday ? `Quando eu receber · ${br(payday)}` : 'Quando eu receber', it)
    else put('3', 'Sem data', it)
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key))
}

/** Total estimado do que ficou para "quando eu receber" (entra no plano do salário). */
export const paydayTotal = (list: ShoppingItem[]) => list.reduce((s, i) => s + (!i.boughtAt && i.plan === 'payday' ? (i.priceCents ?? 0) : 0), 0)

/** Texto do checklist para mandar no WhatsApp. */
export function shoppingText(groups: ShoppingGroup[]) {
  const lines = ['*Lista de compras*']
  for (const g of groups) lines.push('', `_${g.title}_`, ...g.items.map((i) => `☐ ${i.title}`))
  lines.push('', 'Enviado pelo LUME')
  return lines.join('\n')
}
