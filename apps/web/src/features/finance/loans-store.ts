import { useSyncExternalStore } from 'react'

import { dayOf, isDay } from '@/features/planner/days'
import { localCollection, newId } from '@/features/planner/local-collection'

import { isOpen, paidCents, remainingCents, type Loan, type LoanPayment } from './loan-math'

/**
 * Dívidas e empréstimos: "emprestei R$ 200 para a Ana" ou "peguei R$ 500 com o
 * Léo". Fica neste aparelho e sincroniza com a tabela `loans`. Não mexe no
 * saldo: é um controle de quem deve a quem. Valores em centavos inteiros.
 */
export type { Loan, LoanDirection, LoanPayment } from './loan-math'
export { isOpen, paidCents, remainingCents }

export const LOAN_LIMITS = { cents: 100_000_000_000, person: 60, description: 120, payments: 200 }

const isIso = (v: unknown) => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const isCents = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0 && (v as number) <= LOAN_LIMITS.cents
const isPayment = (p: unknown): p is LoanPayment => !!p && typeof p === 'object' && isDay((p as LoanPayment).on) && isCents((p as LoanPayment).cents)

export const isValidLoan = (l: Loan) =>
  typeof l.id === 'string' &&
  (l.direction === 'lent' || l.direction === 'borrowed') &&
  typeof l.person === 'string' && l.person.trim().length > 0 && l.person.length <= LOAN_LIMITS.person &&
  isCents(l.amountCents) &&
  typeof l.description === 'string' && l.description.length <= LOAN_LIMITS.description &&
  isDay(l.startedOn) &&
  (l.dueOn === null || isDay(l.dueOn)) &&
  Array.isArray(l.payments) && l.payments.length <= LOAN_LIMITS.payments && l.payments.every(isPayment) &&
  (l.settledAt === null || isIso(l.settledAt)) &&
  isIso(l.createdAt) && isIso(l.updatedAt)

const sanitize = (raw: unknown): Loan[] =>
  Array.isArray(raw) ? raw.filter((x): x is Loan => !!x && typeof x === 'object' && isValidLoan(x as Loan)) : []

/** Em aberto primeiro (pelo prazo), depois os quitados. */
const order = (a: Loan, b: Loan) =>
  Number(!!a.settledAt) - Number(!!b.settledAt) || (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999') || b.createdAt.localeCompare(a.createdAt)

const loans = localCollection<Loan>('lume.loans.v1', sanitize, order)


export type LoanInput = Pick<Loan, 'direction' | 'person' | 'amountCents' | 'description' | 'startedOn' | 'dueOn'>

function save(next: Loan) {
  if (!isValidLoan(next)) throw new TypeError('Confira a pessoa, o valor e as datas.')
  loans.patch([next])
  return next
}

export const loansStore = {
  ...loans,
  add(input: LoanInput, now = new Date()): Loan {
    const stamp = now.toISOString()
    return save({ id: newId(), ...input, person: input.person.trim(), description: input.description.trim(), payments: [], settledAt: null, createdAt: stamp, updatedAt: stamp })
  },
  update(id: string, input: LoanInput, now = new Date()) {
    const cur = loans.get(id)
    if (!cur) return
    save({ ...cur, ...input, person: input.person.trim(), description: input.description.trim(), updatedAt: now.toISOString() })
  },
  /** Pagamento parcial; quando completa o valor, quita sozinho. */
  pay(id: string, cents: number, now = new Date()) {
    const cur = loans.get(id)
    if (!cur || !isCents(cents)) throw new TypeError('Informe um valor válido.')
    const value = Math.min(cents, remainingCents(cur))
    if (value <= 0) return
    const payments = [...cur.payments, { on: dayOf(now), cents: value }]
    const done = payments.reduce((s, p) => s + p.cents, 0) >= cur.amountCents
    save({ ...cur, payments, settledAt: done ? now.toISOString() : null, updatedAt: now.toISOString() })
  },
  settle(id: string, now = new Date()) {
    const cur = loans.get(id)
    if (!cur) return
    save({ ...cur, settledAt: now.toISOString(), updatedAt: now.toISOString() })
  },
  reopen(id: string, now = new Date()) {
    const cur = loans.get(id)
    if (!cur) return
    save({ ...cur, settledAt: null, updatedAt: now.toISOString() })
  },
}

export const useLoans = () => useSyncExternalStore(loans.subscribe, loans.list, loans.list)

/** Totais em aberto: quanto te devem e quanto você deve. */
export function loanTotals(list: Loan[]) {
  let owedToMe = 0
  let iOwe = 0
  for (const l of list) {
    if (!isOpen(l)) continue
    if (l.direction === 'lent') owedToMe += remainingCents(l)
    else iOwe += remainingCents(l)
  }
  return { owedToMe, iOwe }
}
