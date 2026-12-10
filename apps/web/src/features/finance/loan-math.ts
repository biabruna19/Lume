import type { Day } from '@/features/planner/days'

/** Tipos e contas das dívidas e empréstimos (sem o armazenamento: fica leve). */
export type LoanDirection = 'lent' | 'borrowed'
export type LoanPayment = { on: Day; cents: number }
export type Loan = {
  id: string
  direction: LoanDirection
  person: string
  amountCents: number
  description: string
  startedOn: Day
  /** Quando combinou de pagar (lembrete para cobrar ou pagar). */
  dueOn: Day | null
  payments: LoanPayment[]
  settledAt: string | null
  createdAt: string
  updatedAt: string
  synced?: boolean
}

export const paidCents = (l: Loan) => l.payments.reduce((s, p) => s + p.cents, 0)
export const remainingCents = (l: Loan) => Math.max(0, l.amountCents - paidCents(l))
export const isOpen = (l: Loan) => !l.settledAt
