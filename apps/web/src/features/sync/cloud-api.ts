import type { SupabaseClient } from '@supabase/supabase-js'

import type { AccentName, ColorModePreference } from '@/features/preferences/themes'

/** Linhas como estão no banco (ver supabase/migrations). */
export type CloudTransaction = {
  client_id: string
  type: 'expense' | 'income' | 'transfer' | 'payment'
  amount_cents: number
  description: string
  category_id: string | null
  purchase_on: string
  occurred_at: string
  created_at: string
  source: 'manual' | 'quick_entry'
  installment_group_id: string | null
  installment_number: number | null
  installment_count: number | null
  account_id: string | null
  card_id: string | null
  to_account_id: string | null
  to_card_id: string | null
  statement_month: string | null
}
/** Retrato de um mês fechado (ver report/monthly-report.ts). */
export type CloudMonthlyReport = { month: string; snapshot: unknown; version: number }
export type CloudAccount = {
  id: string
  name: string
  kind: 'checking' | 'savings' | 'wallet' | 'cash' | 'investment'
  opening_balance_cents: number
  created_at: string
}
export type CloudCard = {
  id: string
  name: string
  account_id: string | null
  limit_cents: number | null
  closing_day: number
  due_day: number
  created_at: string
}
export type CloudTaskList = { id: string; name: string; color: string; position: number; created_at: string }
export type CloudTask = {
  id: string
  list_id: string | null
  title: string
  notes: string
  priority: number
  due_on: string | null
  due_time: string | null
  recurrence_rule: string | null
  subtasks: unknown
  completed_at: string | null
  next_task_id: string | null
  position: number
  created_at: string
  updated_at: string
}
export type CloudPreferences = {
  accent: AccentName
  color_mode: ColorModePreference
  hide_balance: boolean
  onboarding_completed: boolean
  display_name: string
}

/** Tudo que a sincronização precisa do servidor. Os testes usam uma versão em memória. */
export interface CloudApi {
  categories(): Promise<{ id: string; name: string }[]>
  /** Cria ou atualiza (edição) pelo client_id: reenviar não duplica. */
  upsertTransactions(rows: CloudTransaction[]): Promise<void>
  deleteTransactions(clientIds: string[]): Promise<void>
  listTransactions(): Promise<CloudTransaction[]>
  loadPreferences(): Promise<CloudPreferences | null>
  savePreferences(p: CloudPreferences): Promise<void>
  /** Regras aprendidas: padrão do estabelecimento → id da categoria. */
  listRules(): Promise<{ pattern: string; category_id: string }[]>
  upsertRules(rules: { pattern: string; category_id: string }[]): Promise<void>
  /** Contas e cartões: o id nasce no aparelho e é o mesmo no banco. */
  listAccounts(): Promise<CloudAccount[]>
  upsertAccounts(rows: CloudAccount[]): Promise<void>
  deleteAccounts(ids: string[]): Promise<void>
  listCards(): Promise<CloudCard[]>
  upsertCards(rows: CloudCard[]): Promise<void>
  deleteCards(ids: string[]): Promise<void>
  /** Histórico: um retrato por mês fechado (criar ou atualizar). */
  upsertMonthlyReports(rows: CloudMonthlyReport[]): Promise<void>
  /** Planner: o id nasce no aparelho e é o mesmo no banco. */
  listTaskLists(): Promise<CloudTaskList[]>
  upsertTaskLists(rows: CloudTaskList[]): Promise<void>
  deleteTaskLists(ids: string[]): Promise<void>
  listTasks(): Promise<CloudTask[]>
  upsertTasks(rows: CloudTask[]): Promise<void>
  deleteTasks(ids: string[]): Promise<void>
}

const fail = (error: { message: string } | null) => {
  if (error) throw new Error(error.message)
}

export function supabaseCloudApi(sb: SupabaseClient, userId: string): CloudApi {
  return {
    async categories() {
      const { data, error } = await sb.from('categories').select('id, name').is('deleted_at', null)
      fail(error)
      return data ?? []
    },
    async upsertTransactions(rows) {
      if (!rows.length) return
      const { error } = await sb.from('transactions').upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'user_id,client_id' })
      fail(error)
    },
    async deleteTransactions(clientIds) {
      if (!clientIds.length) return
      const { error } = await sb.from('transactions').update({ deleted_at: new Date().toISOString() }).in('client_id', clientIds)
      fail(error)
    },
    async listTransactions() {
      const rows: CloudTransaction[] = []
      // paginação: o PostgREST devolve no máximo 1000 linhas por vez
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb
          .from('transactions')
          .select('client_id, type, amount_cents, description, category_id, purchase_on, occurred_at, created_at, source, installment_group_id, installment_number, installment_count, account_id, card_id, to_account_id, to_card_id, statement_month')
          .is('deleted_at', null)
          .in('type', ['expense', 'income', 'transfer', 'payment'])
          .order('occurred_at', { ascending: false })
          .range(from, from + 999)
        fail(error)
        rows.push(...((data ?? []) as CloudTransaction[]))
        if (!data || data.length < 1000) return rows
      }
    },
    async loadPreferences() {
      const [prefs, profile] = await Promise.all([
        sb.from('user_preferences').select('accent, color_mode, hide_balance, onboarding_completed').maybeSingle(),
        sb.from('profiles').select('display_name').maybeSingle(),
      ])
      fail(prefs.error)
      fail(profile.error)
      if (!prefs.data) return null
      return { ...prefs.data, display_name: profile.data?.display_name ?? '' } as CloudPreferences
    },
    async savePreferences({ display_name, ...prefs }) {
      const [a, b] = await Promise.all([
        sb.from('user_preferences').update(prefs).eq('user_id', userId),
        sb.from('profiles').update({ display_name }).eq('id', userId),
      ])
      fail(a.error)
      fail(b.error)
    },
    async listRules() {
      const { data, error } = await sb.from('category_rules').select('pattern, category_id')
      fail(error)
      return data ?? []
    },
    async upsertRules(rules) {
      if (!rules.length) return
      const { error } = await sb.from('category_rules').upsert(rules.map((r) => ({ ...r, user_id: userId })), { onConflict: 'user_id,pattern' })
      fail(error)
    },
    async listAccounts() {
      const { data, error } = await sb.from('accounts').select('id, name, kind, opening_balance_cents, created_at').is('deleted_at', null).is('archived_at', null)
      fail(error)
      return (data ?? []) as CloudAccount[]
    },
    async upsertAccounts(rows) {
      if (!rows.length) return
      const { error } = await sb.from('accounts').upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'id' })
      fail(error)
    },
    async deleteAccounts(ids) {
      if (!ids.length) return
      const { error } = await sb.from('accounts').update({ deleted_at: new Date().toISOString() }).in('id', ids)
      fail(error)
    },
    async listCards() {
      const { data, error } = await sb.from('cards').select('id, name, account_id, limit_cents, closing_day, due_day, created_at').is('deleted_at', null).is('archived_at', null)
      fail(error)
      return (data ?? []) as CloudCard[]
    },
    async upsertCards(rows) {
      if (!rows.length) return
      const { error } = await sb.from('cards').upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'id' })
      fail(error)
    },
    async upsertMonthlyReports(rows) {
      if (!rows.length) return
      const { error } = await sb
        .from('monthly_reports')
        .upsert(rows.map((r) => ({ ...r, user_id: userId, generated_at: new Date().toISOString() })), { onConflict: 'user_id,month' })
      fail(error)
    },
    async listTaskLists() {
      const { data, error } = await sb.from('task_lists').select('id, name, color, position, created_at').is('deleted_at', null)
      fail(error)
      return (data ?? []) as CloudTaskList[]
    },
    async upsertTaskLists(rows) {
      if (!rows.length) return
      const { error } = await sb.from('task_lists').upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'id' })
      fail(error)
    },
    async deleteTaskLists(ids) {
      if (!ids.length) return
      const { error } = await sb.from('task_lists').update({ deleted_at: new Date().toISOString() }).in('id', ids)
      fail(error)
    },
    async listTasks() {
      const rows: CloudTask[] = []
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb
          .from('tasks')
          .select('id, list_id, title, notes, priority, due_on, due_time, recurrence_rule, subtasks, completed_at, next_task_id, position, created_at, updated_at')
          .is('deleted_at', null)
          .order('created_at')
          .range(from, from + 999)
        fail(error)
        rows.push(...((data ?? []) as CloudTask[]))
        if (!data || data.length < 1000) return rows
      }
    },
    async upsertTasks(rows) {
      if (!rows.length) return
      const { error } = await sb.from('tasks').upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'id' })
      fail(error)
    },
    async deleteTasks(ids) {
      if (!ids.length) return
      const { error } = await sb.from('tasks').update({ deleted_at: new Date().toISOString() }).in('id', ids)
      fail(error)
    },
    async deleteCards(ids) {
      if (!ids.length) return
      const { error } = await sb.from('cards').update({ deleted_at: new Date().toISOString() }).in('id', ids)
      fail(error)
    },
  }
}
