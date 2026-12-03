import { beforeEach, describe, expect, it } from 'vitest'

import { transactionsStore } from '@/features/finance/transactions-store'
import { defaultPreferences } from '@/features/preferences/preferences-storage'

import type { CloudApi, CloudPreferences, CloudTransaction } from './cloud-api'
import { localDay, reconcilePreferences, syncTransactions } from './sync-engine'

/** Servidor em memória com as mesmas regras do banco: client_id único e exclusão lógica. */
function fakeCloud() {
  const rows = new Map<string, CloudTransaction & { deleted?: boolean }>()
  let prefs: CloudPreferences = { accent: 'roxo', color_mode: 'dark', hide_balance: false, onboarding_completed: false, display_name: '' }
  const calls = { insert: 0, savePrefs: 0 }
  let failInsert = false
  const api: CloudApi = {
    categories: async () => [
      { id: 'cat-alim', name: 'Alimentação' },
      { id: 'cat-outros', name: 'Outros' },
      { id: 'cat-sal', name: 'Salário' },
    ],
    insertTransactions: async (list) => {
      calls.insert++
      if (failInsert) throw new Error('offline')
      for (const r of list) if (!rows.has(r.client_id)) rows.set(r.client_id, { ...r })
    },
    deleteTransactions: async (ids) => {
      for (const id of ids) {
        const r = rows.get(id)
        if (r) r.deleted = true
      }
    },
    listTransactions: async () => [...rows.values()].filter((r) => !r.deleted),
    loadPreferences: async () => prefs,
    savePreferences: async (p) => {
      calls.savePrefs++
      prefs = p
    },
  }
  return {
    api,
    rows,
    calls,
    setPrefs: (p: Partial<CloudPreferences>) => (prefs = { ...prefs, ...p }),
    getPrefs: () => prefs,
    failNextInserts: (v: boolean) => (failInsert = v),
  }
}

beforeEach(() => transactionsStore.reset())

describe('sincronização de lançamentos', () => {
  it('envia a fila do aparelho e marca como salvo', async () => {
    const cloud = fakeCloud()
    const tx = transactionsStore.add({ description: 'Mc Donalds', amountCents: 8000, type: 'expense', category: 'Alimentação' })
    transactionsStore.add({ description: 'Feira', amountCents: 1999, type: 'expense', category: 'Categoria nova' })

    await syncTransactions(cloud.api, transactionsStore)

    expect(cloud.rows.get(tx.id)).toMatchObject({ amount_cents: 8000, category_id: 'cat-alim', purchase_on: localDay(tx.occurredAt) })
    expect([...cloud.rows.values()].find((r) => r.description === 'Feira')?.category_id).toBe('cat-outros')
    expect(transactionsStore.pending()).toHaveLength(0)
    expect(transactionsStore.list().every((t) => t.synced)).toBe(true)
  })

  it('reenviar (ex.: conexão caiu no meio) não duplica', async () => {
    const cloud = fakeCloud()
    transactionsStore.add({ description: 'Uber', amountCents: 2350, type: 'expense', category: 'Outros' })
    await syncTransactions(cloud.api, transactionsStore)
    await syncTransactions(cloud.api, transactionsStore)
    expect(cloud.rows.size).toBe(1)
    expect(transactionsStore.list()).toHaveLength(1)
  })

  it('sem internet, o lançamento continua na fila e sobe depois', async () => {
    const cloud = fakeCloud()
    cloud.failNextInserts(true)
    transactionsStore.add({ description: 'Café', amountCents: 700, type: 'expense', category: 'Alimentação' })
    await expect(syncTransactions(cloud.api, transactionsStore)).rejects.toThrow()
    expect(transactionsStore.pending()).toHaveLength(1)

    cloud.failNextInserts(false)
    await syncTransactions(cloud.api, transactionsStore)
    expect(cloud.rows.size).toBe(1)
    expect(transactionsStore.pending()).toHaveLength(0)
  })

  it('exclusão feita aqui é enviada ao banco', async () => {
    const cloud = fakeCloud()
    const tx = transactionsStore.add({ description: 'Cinema', amountCents: 4000, type: 'expense', category: 'Outros' })
    await syncTransactions(cloud.api, transactionsStore)
    transactionsStore.remove(tx.id)
    expect(transactionsStore.pendingDeletes()).toEqual([tx.id])
    await syncTransactions(cloud.api, transactionsStore)
    expect(cloud.rows.get(tx.id)?.deleted).toBe(true)
    expect(transactionsStore.pendingDeletes()).toEqual([])
    expect(transactionsStore.list()).toHaveLength(0)
  })

  it('lançamentos de outro aparelho aparecem aqui', async () => {
    const cloud = fakeCloud()
    cloud.rows.set('outro-aparelho', {
      client_id: 'outro-aparelho', type: 'income', amount_cents: 350000, description: 'Salário', category_id: 'cat-sal',
      purchase_on: '2026-12-01', occurred_at: '2026-12-01T12:00:00Z', created_at: '2026-12-01T12:00:00Z', source: 'quick_entry',
    })
    await syncTransactions(cloud.api, transactionsStore)
    expect(transactionsStore.list()).toEqual([
      expect.objectContaining({ id: 'outro-aparelho', amountCents: 350000, type: 'income', category: 'Salário', synced: true }),
    ])
  })
})

describe('preferências ao entrar', () => {
  it('conta já configurada (outro aparelho): o banco vale', async () => {
    const cloud = fakeCloud()
    cloud.setPrefs({ onboarding_completed: true, accent: 'azul', color_mode: 'light', display_name: 'Bia' })
    const patch = await reconcilePreferences(cloud.api, defaultPreferences)
    expect(patch).toMatchObject({ accent: 'azul', colorMode: 'light', displayName: 'Bia', onboardingCompleted: true })
  })

  it('conta nova + aparelho já configurado: envia a configuração para a conta', async () => {
    const cloud = fakeCloud()
    const local = { ...defaultPreferences, onboardingCompleted: true, accent: 'rosa' as const, displayName: 'Beatriz' }
    expect(await reconcilePreferences(cloud.api, local)).toBeNull()
    expect(cloud.getPrefs()).toMatchObject({ accent: 'rosa', onboarding_completed: true, display_name: 'Beatriz' })
  })

  it('conta nova sem configuração: usa o nome do cadastro', async () => {
    const cloud = fakeCloud()
    cloud.setPrefs({ display_name: 'Ana' })
    expect(await reconcilePreferences(cloud.api, defaultPreferences)).toEqual({ displayName: 'Ana' })
  })
})
