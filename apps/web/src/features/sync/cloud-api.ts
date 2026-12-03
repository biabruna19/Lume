import type { SupabaseClient } from '@supabase/supabase-js'

import type { AccentName, ColorModePreference } from '@/features/preferences/themes'

/** Linhas como estão no banco (ver supabase/migrations). */
export type CloudTransaction = {
  client_id: string
  type: 'expense' | 'income'
  amount_cents: number
  description: string
  category_id: string | null
  purchase_on: string
  occurred_at: string
  created_at: string
  source: 'manual' | 'quick_entry'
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
  insertTransactions(rows: CloudTransaction[]): Promise<void>
  deleteTransactions(clientIds: string[]): Promise<void>
  listTransactions(): Promise<CloudTransaction[]>
  loadPreferences(): Promise<CloudPreferences | null>
  savePreferences(p: CloudPreferences): Promise<void>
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
    async insertTransactions(rows) {
      if (!rows.length) return
      const { error } = await sb
        .from('transactions')
        .upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'user_id,client_id', ignoreDuplicates: true })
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
          .select('client_id, type, amount_cents, description, category_id, purchase_on, occurred_at, created_at, source')
          .is('deleted_at', null)
          .in('type', ['expense', 'income'])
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
  }
}
