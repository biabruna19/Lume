import type { PaymentMethod } from '@/features/finance/accounts-store'
import type { Transaction } from '@/features/finance/transactions-store'
import { isAvatar, type Preferences } from '@/features/preferences/preferences-storage'
import { buildMonthlyReport, monthKey, reportSnapshot, shiftMonth } from '@/features/report/monthly-report'

import type { CloudAccount, CloudApi, CloudCard, CloudMonthlyReport, CloudPreferences, CloudTransaction } from './cloud-api'

/** Parte do transactionsStore que a sincronização usa (facilita os testes). */
export type RulesStore = {
  pending(): Record<string, string>
  markSent(keys: string[]): void
  replaceFromServer(rules: Record<string, string>): void
}

export type TxStore = {
  pending(): Transaction[]
  pendingDeletes(): string[]
  removeMany(ids: string[]): void
  markDeletesSent(ids: string[]): void
  replaceFromServer(txs: Omit<Transaction, 'synced'>[]): void
}

/** Parte do accountsStore que a sincronização usa. */
export type MethodsStore = {
  get(id: string): PaymentMethod | undefined
  pending(): PaymentMethod[]
  pendingDeletes(): { id: string; kind: PaymentMethod['kind'] }[]
  markDeletesSent(ids: string[]): void
  replaceFromServer(list: Omit<PaymentMethod, 'synced'>[]): void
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
export async function syncTransactions(api: CloudApi, store: TxStore, methods?: Pick<MethodsStore, 'get'>) {
  const cats = await api.categories()
  const idByName = new Map(cats.map((c) => [c.name, c.id]))
  const nameById = new Map(cats.map((c) => [c.id, c.name]))

  let pending = store.pending()
  // a mesma movimentação do banco importada em outro aparelho: fica a que já subiu
  const keyed = pending.filter((t) => t.importKey)
  if (keyed.length && api.importKeysTaken) {
    const taken = await api.importKeysTaken(keyed.map((t) => t.importKey!))
    const dupes = keyed.filter((t) => taken[t.importKey!] && taken[t.importKey!] !== t.id).map((t) => t.id)
    if (dupes.length) {
      store.removeMany(dupes)
      pending = pending.filter((t) => !dupes.includes(t.id))
    }
  }
  await api.upsertTransactions(
    pending.map(
      (t): CloudTransaction => ({
        client_id: t.id,
        type: t.type,
        amount_cents: t.amountCents,
        description: t.description.slice(0, 120) || 'Lançamento',
        place: t.place ?? null,
        category_id: t.type === 'transfer' || t.type === 'payment' ? null : (idByName.get(t.category) ?? idByName.get('Outros') ?? null),
        purchase_on: localDay(t.occurredAt),
        occurred_at: t.occurredAt,
        created_at: t.createdAt,
        source: t.imported ? 'import' : 'quick_entry',
        import_key: t.importKey ?? null,
        installment_group_id: t.installment?.group ?? null,
        installment_number: t.installment?.number ?? null,
        installment_count: t.installment?.count ?? null,
        account_id: t.methodId && methods?.get(t.methodId)?.kind === 'account' ? t.methodId : null,
        // movimentos nunca saem de um cartão
        card_id: t.methodId && t.type !== 'transfer' && t.type !== 'payment' && methods?.get(t.methodId)?.kind === 'card' ? t.methodId : null,
        to_account_id: t.type === 'transfer' && t.toMethodId && methods?.get(t.toMethodId)?.kind === 'account' ? t.toMethodId : null,
        to_card_id: t.type === 'payment' && t.toMethodId && methods?.get(t.toMethodId)?.kind === 'card' ? t.toMethodId : null,
        statement_month: t.type === 'payment' ? (t.statement ?? null) : null,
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
      ...(r.place ? { place: r.place } : {}),
      amountCents: Number(r.amount_cents),
      type: r.type,
      category:
        r.type === 'transfer' ? 'Transferência' : r.type === 'payment' ? 'Pagamento de fatura' : (r.category_id && nameById.get(r.category_id)) || 'Outros',
      occurredAt: new Date(r.occurred_at).toISOString(),
      createdAt: new Date(r.created_at).toISOString(),
      ...(r.installment_group_id && r.installment_number && r.installment_count
        ? { installment: { group: r.installment_group_id, number: r.installment_number, count: r.installment_count } }
        : {}),
      ...(r.card_id || r.account_id ? { methodId: (r.card_id ?? r.account_id)! } : {}),
      ...(r.to_account_id || r.to_card_id ? { toMethodId: (r.to_account_id ?? r.to_card_id)! } : {}),
      ...(r.statement_month ? { statement: r.statement_month } : {}),
      ...(r.import_key ? { importKey: r.import_key } : {}),
      ...(r.source === 'import' ? { imported: true } : {}),
    })),
  )
}

/**
 * Contas e cartões, 1ª parte (antes dos lançamentos, que apontam para eles):
 * envia os criados/editados aqui e baixa os do banco.
 */
export async function pushPaymentMethods(api: CloudApi, store: MethodsStore) {
  const pending = store.pending()
  // contas antes dos cartões: o cartão pode apontar para a conta que paga a fatura
  await api.upsertAccounts(
    pending.flatMap((m): CloudAccount[] =>
      m.kind === 'account' ? [{ id: m.id, name: m.name, kind: m.accountKind, opening_balance_cents: m.openingBalanceCents, created_at: m.createdAt }] : [],
    ),
  )
  await api.upsertCards(
    pending.flatMap((m): CloudCard[] =>
      m.kind === 'card'
        ? [{ id: m.id, name: m.name, account_id: m.payAccountId, limit_cents: m.limitCents, closing_day: m.closingDay, due_day: m.dueDay, created_at: m.createdAt }]
        : [],
    ),
  )
  const [accounts, cards] = await Promise.all([api.listAccounts(), api.listCards()])
  store.replaceFromServer([
    ...accounts.map((a) => ({
      kind: 'account' as const,
      id: a.id,
      name: a.name,
      accountKind: a.kind,
      openingBalanceCents: Number(a.opening_balance_cents),
      createdAt: new Date(a.created_at).toISOString(),
    })),
    ...cards.map((c) => ({
      kind: 'card' as const,
      id: c.id,
      name: c.name,
      limitCents: c.limit_cents === null ? null : Number(c.limit_cents),
      closingDay: c.closing_day,
      dueDay: c.due_day,
      payAccountId: c.account_id,
      createdAt: new Date(c.created_at).toISOString(),
    })),
  ])
}

/** Contas e cartões, 2ª parte (depois dos lançamentos): envia as exclusões. */
export async function finishPaymentMethods(api: CloudApi, store: MethodsStore) {
  const deletes = store.pendingDeletes()
  await api.deleteCards(deletes.filter((d) => d.kind === 'card').map((d) => d.id))
  await api.deleteAccounts(deletes.filter((d) => d.kind === 'account').map((d) => d.id))
  store.markDeletesSent(deletes.map((d) => d.id))
}

/** Guarda o que já foi enviado do histórico (mês → conteúdo), para não reenviar igual. */
export type ReportsSent = { get(): Record<string, string>; set(v: Record<string, string>): void }

/**
 * Histórico: envia o retrato de cada mês já fechado (até 12 meses) que tenha
 * lançamentos. Só reenvia quando o conteúdo mudou (ex.: lançamento antigo editado).
 */
export async function syncMonthlyReports(api: CloudApi, txs: Transaction[], methods: PaymentMethod[], sent: ReportsSent, now = new Date()) {
  const current = monthKey(now)
  const months = [...new Set(txs.map((t) => monthKey(new Date(t.occurredAt))))].filter((m) => m < current && m >= shiftMonth(current, -12))
  const done = { ...sent.get() }
  const rows: CloudMonthlyReport[] = []
  for (const m of months.sort()) {
    const snapshot = reportSnapshot(buildMonthlyReport(txs, methods, m, now))
    const key = JSON.stringify(snapshot)
    if (done[m] !== key) {
      rows.push({ month: `${m}-01`, snapshot, version: snapshot.version })
      done[m] = key
    }
  }
  await api.upsertMonthlyReports(rows)
  sent.set(done)
  return rows.length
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
  avatar_url: p.avatar,
})

const fromCloud = (c: CloudPreferences): Partial<Preferences> => ({
  accent: c.accent,
  colorMode: c.color_mode,
  hideBalance: c.hide_balance,
  onboardingCompleted: c.onboarding_completed,
  ...(c.display_name ? { displayName: c.display_name } : {}),
  avatar: isAvatar(c.avatar_url) ? c.avatar_url : null,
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
