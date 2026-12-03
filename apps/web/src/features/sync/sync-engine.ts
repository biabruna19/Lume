import type { Transaction } from '@/features/finance/transactions-store'
import type { Preferences } from '@/features/preferences/preferences-storage'

import type { CloudApi, CloudPreferences, CloudTransaction } from './cloud-api'

/** Parte do transactionsStore que a sincronização usa (facilita os testes). */
export type RulesStore = {
  pending(): Record<string, string>
  markSent(keys: string[]): void
  replaceFromServer(rules: Record<string, string>): void
}

export type TxStore = {
  pending(): Transaction[]
  pendingDeletes(): string[]
  markDeletesSent(ids: string[]): void
  replaceFromServer(txs: Omit<Transaction, 'synced'>[]): void
}

/** Data de calendário local (AAAA-MM-DD) do lançamento. */
export function localDay(iso: string) {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Sincroniza os lançamentos: envia a fila (sem duplicar, pelo client_id), envia
 * as exclusões e depois baixa a lista do banco, que passa a ser a referência.
 */
export async function syncTransactions(api: CloudApi, store: TxStore) {
  const cats = await api.categories()
  const idByName = new Map(cats.map((c) => [c.name, c.id]))
  const nameById = new Map(cats.map((c) => [c.id, c.name]))

  const pending = store.pending()
  await api.upsertTransactions(
    pending.map(
      (t): CloudTransaction => ({
        client_id: t.id,
        type: t.type,
        amount_cents: t.amountCents,
        description: t.description.slice(0, 120) || 'Lançamento',
        category_id: idByName.get(t.category) ?? idByName.get('Outros') ?? null,
        purchase_on: localDay(t.occurredAt),
        occurred_at: t.occurredAt,
        created_at: t.createdAt,
        source: 'quick_entry',
        installment_group_id: t.installment?.group ?? null,
        installment_number: t.installment?.number ?? null,
        installment_count: t.installment?.count ?? null,
      }),
    ),
  )

  const deletes = store.pendingDeletes()
  await api.deleteTransactions(deletes)
  store.markDeletesSent(deletes)

  const server = await api.listTransactions()
  store.replaceFromServer(
    server.map((r) => ({
      id: r.client_id,
      description: r.description,
      amountCents: Number(r.amount_cents),
      type: r.type,
      category: (r.category_id && nameById.get(r.category_id)) || 'Outros',
      occurredAt: new Date(r.occurred_at).toISOString(),
      createdAt: new Date(r.created_at).toISOString(),
      ...(r.installment_group_id && r.installment_number && r.installment_count
        ? { installment: { group: r.installment_group_id, number: r.installment_number, count: r.installment_count } }
        : {}),
    })),
  )
}

/** Sobe as categorias corrigidas aqui e baixa as aprendidas em outros aparelhos. */
export async function syncCategoryRules(api: CloudApi, rules: RulesStore) {
  const cats = await api.categories()
  const idByName = new Map(cats.map((c) => [c.name, c.id]))
  const nameById = new Map(cats.map((c) => [c.id, c.name]))
  const pending = Object.entries(rules.pending()).filter(([, name]) => idByName.has(name))
  await api.upsertRules(pending.map(([pattern, name]) => ({ pattern, category_id: idByName.get(name)! })))
  rules.markSent(Object.keys(rules.pending()))
  const server = await api.listRules()
  rules.replaceFromServer(Object.fromEntries(server.flatMap((r) => (nameById.has(r.category_id) ? [[r.pattern, nameById.get(r.category_id)!]] : []))))
}

export const toCloudPreferences = (p: Preferences): CloudPreferences => ({
  accent: p.accent,
  color_mode: p.colorMode,
  hide_balance: p.hideBalance,
  onboarding_completed: p.onboardingCompleted,
  display_name: p.displayName,
})

const fromCloud = (c: CloudPreferences): Partial<Preferences> => ({
  accent: c.accent,
  colorMode: c.color_mode,
  hideBalance: c.hide_balance,
  onboardingCompleted: c.onboarding_completed,
  ...(c.display_name ? { displayName: c.display_name } : {}),
})

/**
 * Ao entrar na conta:
 * - se a conta já foi configurada, o que está no banco vale (outro aparelho);
 * - se não, e este aparelho já tem configuração, ela é enviada para a conta.
 * Devolve o que deve ser aplicado localmente (ou null).
 */
export async function reconcilePreferences(api: CloudApi, local: Preferences): Promise<Partial<Preferences> | null> {
  const cloud = await api.loadPreferences()
  if (cloud?.onboarding_completed) return fromCloud(cloud)
  if (local.onboardingCompleted) {
    await api.savePreferences(toCloudPreferences(local))
    return null
  }
  return cloud?.display_name && !local.displayName ? { displayName: cloud.display_name } : null
}
