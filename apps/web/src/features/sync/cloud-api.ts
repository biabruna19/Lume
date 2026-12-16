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
  place?: string | null
  source: 'manual' | 'quick_entry' | 'import'
  /** Movimentação do banco ligada ao lançamento (ver transactions-store). */
  import_key: string | null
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
  project_id: string | null
  goal_id: string | null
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
export type CloudHabit = { id: string; name: string; icon: string; color: string; schedule: string; target: number; unit: string; position: number; archived_at: string | null; created_at: string }
export type CloudHabitLog = { habit_id: string; log_date: string; value: number }
export type CloudRoutine = { id: string; name: string; start_time: string | null; days: number[]; steps: unknown; color: string; position: number; archived_at: string | null; created_at: string }
export type CloudRoutineLog = { routine_id: string; log_date: string; done: unknown }
export type CloudNote = { id: string; title: string; body: string; pinned: boolean; color: string | null; created_at: string; updated_at: string }
export type CloudCalendarEvent = {
  id: string
  title: string
  kind: string
  starts_on: string
  start_time: string | null
  ends_on: string
  end_time: string | null
  location: string
  notes: string
  recurrence_rule: string | null
  amount_cents: number | null
  done_dates: string[]
  created_at: string
  updated_at: string
}
export type CloudProject = {
  id: string
  name: string
  description: string
  color: string
  budget_cents: number | null
  starts_on: string | null
  ends_on: string | null
  notes: string
  completed_at: string | null
  archived_at: string | null
  created_at: string
  updated_at: string
}
export type CloudGoal = {
  id: string
  project_id: string | null
  name: string
  description: string
  kind: string
  icon: string
  color: string
  target_cents: number | null
  budget_cents: number | null
  target_on: string | null
  steps: unknown
  notes: string
  completed_at: string | null
  archived_at: string | null
  created_at: string
  updated_at: string
}
export type CloudContribution = { id: string; goal_id: string; amount_cents: number; contributed_on: string; note: string; created_at: string; updated_at: string }
export type CloudBudget = { id: string; category: string; limit_cents: number; created_at: string; updated_at: string }
export type CloudRecurring = {
  id: string
  description: string
  amount_cents: number
  type: string
  category: string
  method_id: string | null
  day: number
  starts_on: string
  ends_on: string | null
  generated_through: string | null
  created_at: string
  updated_at: string
}
export type CloudLoan = {
  id: string
  direction: string
  person: string
  amount_cents: number
  description: string
  started_on: string
  due_on: string | null
  payments: unknown
  settled_at: string | null
  created_at: string
  updated_at: string
}
export type CloudShopping = {
  id: string
  title: string
  category: string
  price_cents: number | null
  plan: string
  planned_on: string | null
  bought_at: string | null
  created_at: string
  updated_at: string
}
/** Tabelas da 2ª parte do Planner, da Agenda e das Metas, com a linha de cada uma. */
export type PlannerRows = {
  habits: CloudHabit
  habit_logs: CloudHabitLog
  routines: CloudRoutine
  routine_logs: CloudRoutineLog
  notes: CloudNote
  calendar_events: CloudCalendarEvent
  projects: CloudProject
  goals: CloudGoal
  goal_contributions: CloudContribution
  budgets: CloudBudget
  recurring_transactions: CloudRecurring
  loans: CloudLoan
  shopping_items: CloudShopping
}
export type PlannerTable = keyof PlannerRows
/** Chave de cada tabela (o que identifica a linha ao criar ou atualizar). */
export const PLANNER_KEYS: Record<PlannerTable, string> = { habits: 'id', habit_logs: 'habit_id,log_date', routines: 'id', routine_logs: 'routine_id,log_date', notes: 'id', calendar_events: 'id', projects: 'id', goals: 'id', goal_contributions: 'id', budgets: 'id', recurring_transactions: 'id', loans: 'id', shopping_items: 'id' }
const PLANNER_COLUMNS: Record<PlannerTable, string> = {
  habits: 'id, name, icon, color, schedule, target, unit, position, archived_at, created_at',
  habit_logs: 'habit_id, log_date, value',
  routines: 'id, name, start_time, days, steps, color, position, archived_at, created_at',
  routine_logs: 'routine_id, log_date, done',
  notes: 'id, title, body, pinned, color, created_at, updated_at',
  calendar_events: 'id, title, kind, starts_on, start_time, ends_on, end_time, location, notes, recurrence_rule, amount_cents, done_dates, created_at, updated_at',
  projects: 'id, name, description, color, budget_cents, starts_on, ends_on, notes, completed_at, archived_at, created_at, updated_at',
  goals: 'id, project_id, name, description, kind, icon, color, target_cents, budget_cents, target_on, steps, notes, completed_at, archived_at, created_at, updated_at',
  goal_contributions: 'id, goal_id, amount_cents, contributed_on, note, created_at, updated_at',
  budgets: 'id, category, limit_cents, created_at, updated_at',
  recurring_transactions: 'id, description, amount_cents, type, category, method_id, day, starts_on, ends_on, generated_through, created_at, updated_at',
  loans: 'id, direction, person, amount_cents, description, started_on, due_on, payments, settled_at, created_at, updated_at',
  shopping_items: 'id, title, category, price_cents, plan, planned_on, bought_at, created_at, updated_at',
}
export type SoftDeleteTable = 'habits' | 'routines' | 'notes' | 'calendar_events' | 'projects' | 'goals' | 'goal_contributions' | 'budgets' | 'recurring_transactions' | 'loans' | 'shopping_items'
const SOFT_DELETE: PlannerTable[] = ['habits', 'routines', 'notes', 'calendar_events', 'projects', 'goals', 'goal_contributions', 'budgets', 'recurring_transactions', 'loans', 'shopping_items']

export type CloudPushSubscription = { endpoint: string; p256dh: string; auth: string; user_agent: string }
export type CloudScheduled = { key: string; kind: string; title: string; body: string; url: string; scheduled_for: string }

export type CloudPreferences = {
  accent: AccentName
  color_mode: ColorModePreference
  hide_balance: boolean
  onboarding_completed: boolean
  display_name: string
  /** Foto (profiles.avatar_url). */
  avatar_url: string | null
}

/** Tudo que a sincronização precisa do servidor. Os testes usam uma versão em memória. */
export interface CloudApi {
  categories(): Promise<{ id: string; name: string }[]>
  /** Cria ou atualiza (edição) pelo client_id: reenviar não duplica. */
  upsertTransactions(rows: CloudTransaction[]): Promise<void>
  deleteTransactions(clientIds: string[]): Promise<void>
  listTransactions(): Promise<CloudTransaction[]>
  /** Quais destas chaves de importação já estão em lançamentos do banco (chave → client_id). */
  importKeysTaken?(keys: string[]): Promise<Record<string, string>>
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
  /** Hábitos, rotinas (com registros do dia) e notas. */
  listPlanner<T extends PlannerTable>(table: T): Promise<PlannerRows[T][]>
  upsertPlanner<T extends PlannerTable>(table: T, rows: PlannerRows[T][]): Promise<void>
  deletePlanner(table: SoftDeleteTable, ids: string[]): Promise<void>
  /** Notificações: preferências (uma linha), aparelhos com push e a agenda de avisos. */
  loadNotificationSettings(): Promise<{ settings: unknown; updated_at: string } | null>
  saveNotificationSettings(settings: unknown, updatedAt: string): Promise<void>
  savePushSubscription(sub: CloudPushSubscription): Promise<void>
  revokePushSubscription(endpoint: string): Promise<void>
  /** Quantos aparelhos da conta ainda recebem avisos. */
  countPushSubscriptions(): Promise<number>
  /** Chaves dos avisos ainda não enviados. */
  listScheduled(): Promise<string[]>
  upsertScheduled(rows: CloudScheduled[]): Promise<void>
  /** Apaga avisos que não valem mais (os já enviados ficam). */
  deleteScheduled(keys: string[]): Promise<void>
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
    async importKeysTaken(keys) {
      const out: Record<string, string> = {}
      for (let i = 0; i < keys.length; i += 200) {
        const { data, error } = await sb.from('transactions').select('client_id, import_key').is('deleted_at', null).in('import_key', keys.slice(i, i + 200))
        fail(error)
        for (const r of (data ?? []) as { client_id: string; import_key: string }[]) out[r.import_key] = r.client_id
      }
      return out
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
          .select('client_id, type, amount_cents, description, category_id, purchase_on, occurred_at, created_at, source, installment_group_id, installment_number, installment_count, account_id, card_id, to_account_id, to_card_id, statement_month, import_key, place')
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
        sb.from('profiles').select('display_name, avatar_url').maybeSingle(),
      ])
      fail(prefs.error)
      fail(profile.error)
      if (!prefs.data) return null
      return { ...prefs.data, display_name: profile.data?.display_name ?? '', avatar_url: profile.data?.avatar_url ?? null } as CloudPreferences
    },
    async savePreferences({ display_name, avatar_url, ...prefs }) {
      const [a, b] = await Promise.all([
        sb.from('user_preferences').update(prefs).eq('user_id', userId),
        sb.from('profiles').update({ display_name, avatar_url }).eq('id', userId),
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
          .select('id, list_id, project_id, goal_id, title, notes, priority, due_on, due_time, recurrence_rule, subtasks, completed_at, next_task_id, position, created_at, updated_at')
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
    async listPlanner(table) {
      const rows: unknown[] = []
      for (let from = 0; ; from += 1000) {
        let q = sb.from(table).select(PLANNER_COLUMNS[table])
        if (SOFT_DELETE.includes(table)) q = q.is('deleted_at', null)
        const { data, error } = await q.order(PLANNER_KEYS[table].split(',')[0]).range(from, from + 999)
        fail(error)
        rows.push(...(data ?? []))
        if (!data || data.length < 1000) return rows as never
      }
    },
    async upsertPlanner(table, rows) {
      if (!rows.length) return
      const { error } = await sb.from(table).upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: PLANNER_KEYS[table] })
      fail(error)
    },
    async deletePlanner(table, ids) {
      if (!ids.length) return
      const { error } = await sb.from(table).update({ deleted_at: new Date().toISOString() }).in('id', ids)
      fail(error)
    },
    async loadNotificationSettings() {
      const { data, error } = await sb.from('notification_settings').select('settings, updated_at').maybeSingle()
      fail(error)
      return data
    },
    async saveNotificationSettings(settings, updatedAt) {
      const { error } = await sb.from('notification_settings').upsert({ user_id: userId, settings, updated_at: updatedAt }, { onConflict: 'user_id' })
      fail(error)
    },
    async savePushSubscription(sub) {
      const { error } = await sb.from('push_subscriptions').upsert({ ...sub, user_id: userId, revoked_at: null }, { onConflict: 'user_id,endpoint' })
      fail(error)
    },
    async revokePushSubscription(endpoint) {
      const { error } = await sb.from('push_subscriptions').update({ revoked_at: new Date().toISOString() }).eq('endpoint', endpoint)
      fail(error)
    },
    async countPushSubscriptions() {
      const { count, error } = await sb.from('push_subscriptions').select('id', { count: 'exact', head: true }).is('revoked_at', null)
      fail(error)
      return count ?? 0
    },
    async listScheduled() {
      const { data, error } = await sb.from('notifications').select('key').is('sent_at', null).limit(1000)
      fail(error)
      return (data ?? []).map((r) => r.key as string)
    },
    async upsertScheduled(rows) {
      if (!rows.length) return
      const { error } = await sb.from('notifications').upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'user_id,key' })
      fail(error)
    },
    async deleteScheduled(keys) {
      // em lotes, para não estourar o tamanho do endereço
      for (let i = 0; i < keys.length; i += 100) {
        const { error } = await sb.from('notifications').delete().is('sent_at', null).in('key', keys.slice(i, i + 100))
        fail(error)
      }
    },
    async deleteCards(ids) {
      if (!ids.length) return
      const { error } = await sb.from('cards').update({ deleted_at: new Date().toISOString() }).in('id', ids)
      fail(error)
    },
  }
}
