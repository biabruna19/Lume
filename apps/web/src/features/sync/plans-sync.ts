import type { Budget } from '@/features/finance/plans-store'
import type { Loan, LoanPayment } from '@/features/finance/loans-store'
import type { Recurring } from '@/features/finance/recurring-store'

import type { CloudApi, CloudBudget, CloudLoan, CloudRecurring } from './cloud-api'

type Collection<T> = {
  pending(): T[]
  pendingDeletes(): string[]
  markDeletesSent(ids: string[]): void
  replaceFromServer(rows: Omit<T, 'synced'>[], sent?: T[]): void
}
export type PlanStores = { budgets: Collection<Budget>; recurring: Collection<Recurring>; loans?: Collection<Loan> }

const iso = (v: string) => new Date(v).toISOString()

export const toCloudBudget = (b: Budget): CloudBudget => ({ id: b.id, category: b.category, limit_cents: b.limitCents, created_at: b.createdAt, updated_at: b.updatedAt })
export const fromCloudBudget = (r: CloudBudget): Omit<Budget, 'synced'> => ({
  id: r.id, category: r.category, limitCents: Number(r.limit_cents), createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
})

export const toCloudRecurring = (r: Recurring): CloudRecurring => ({
  id: r.id, description: r.description, amount_cents: r.amountCents, type: r.type, category: r.category, method_id: r.methodId, day: r.day,
  starts_on: r.startsOn, ends_on: r.endsOn, generated_through: r.generatedThrough, created_at: r.createdAt, updated_at: r.updatedAt,
})
export const fromCloudRecurring = (r: CloudRecurring): Omit<Recurring, 'synced'> => ({
  id: r.id, description: r.description, amountCents: Number(r.amount_cents), type: r.type === 'income' ? 'income' : 'expense', category: r.category,
  methodId: r.method_id, day: Number(r.day), startsOn: r.starts_on, endsOn: r.ends_on, generatedThrough: r.generated_through,
  createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
})

export const toCloudLoan = (l: Loan): CloudLoan => ({
  id: l.id, direction: l.direction, person: l.person, amount_cents: l.amountCents, description: l.description, started_on: l.startedOn, due_on: l.dueOn,
  payments: l.payments, settled_at: l.settledAt, created_at: l.createdAt, updated_at: l.updatedAt,
})
export const fromCloudLoan = (r: CloudLoan): Omit<Loan, 'synced'> => ({
  id: r.id, direction: r.direction === 'borrowed' ? 'borrowed' : 'lent', person: r.person, amountCents: Number(r.amount_cents), description: r.description ?? '',
  startedOn: r.started_on, dueOn: r.due_on,
  payments: Array.isArray(r.payments) ? (r.payments as LoanPayment[]).map((p) => ({ on: p.on, cents: Number(p.cents) })) : [],
  settledAt: r.settled_at ? iso(r.settled_at) : null, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
})

/** Orçamentos e contas fixas: exclusões primeiro, depois o que mudou; baixa tudo. */
export async function syncPlans(api: CloudApi, s: PlanStores) {
  for (const [table, store] of [['budgets', s.budgets], ['recurring_transactions', s.recurring]] as const) {
    const ids = store.pendingDeletes()
    await api.deletePlanner(table, ids)
    store.markDeletesSent(ids)
  }
  const sent = { budgets: s.budgets.pending(), recurring: s.recurring.pending() }
  await api.upsertPlanner('budgets', sent.budgets.map(toCloudBudget))
  await api.upsertPlanner('recurring_transactions', sent.recurring.map(toCloudRecurring))
  const [budgets, recurring] = await Promise.all([api.listPlanner('budgets'), api.listPlanner('recurring_transactions')])
  s.budgets.replaceFromServer(budgets.map(fromCloudBudget), sent.budgets)
  s.recurring.replaceFromServer(recurring.map(fromCloudRecurring), sent.recurring)
  // dívidas e empréstimos: mesma ordem (exclusões, envio, baixa)
  // (se a tabela ainda não existe no banco, fica neste aparelho e tenta de novo depois,
  // sem atrapalhar o resto da sincronização)
  if (s.loans) await syncLoans(api, s.loans).catch(() => {})
}

async function syncLoans(api: CloudApi, loans: Collection<Loan>) {
  const ids = loans.pendingDeletes()
  await api.deletePlanner('loans', ids)
  loans.markDeletesSent(ids)
  const sent = loans.pending()
  await api.upsertPlanner('loans', sent.map(toCloudLoan))
  loans.replaceFromServer((await api.listPlanner('loans')).map(fromCloudLoan), sent)
}
