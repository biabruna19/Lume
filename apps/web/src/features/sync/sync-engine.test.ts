import { beforeEach, describe, expect, it } from 'vitest'

import { accountsStore } from '@/features/finance/accounts-store'
import { categoryMemory } from '@/features/finance/category-memory'
import { parseEntry } from '@/features/finance/parse-entry'
import { transactionsStore } from '@/features/finance/transactions-store'
import { defaultPreferences } from '@/features/preferences/preferences-storage'

import { eventsStore } from '@/features/agenda/events-store'
import { buildSchedule } from '@/features/notifications/schedule'
import { settingsStore } from '@/features/notifications/settings'
import { currentSources } from '@/features/notifications/sources'
import { contributionsStore, goalsStore, projectsStore } from '@/features/goals/goals-store'
import { habitLogs, habitsStore } from '@/features/planner/habits'
import { notesStore } from '@/features/planner/notes-store'
import { routineLogs, routinesStore } from '@/features/planner/routines'
import { listsStore, tasksStore } from '@/features/planner/tasks-store'

import { PLANNER_KEYS, type CloudPushSubscription, type CloudScheduled, type CloudAccount, type CloudApi, type CloudCard, type CloudPreferences, type CloudTask, type CloudTaskList, type CloudTransaction, type PlannerTable } from './cloud-api'
import { syncAgenda } from './agenda-sync'
import { syncGoals } from './goals-sync'
import { resetScheduleSignature, syncNotificationSettings, syncSchedule } from './notifications-sync'
import { syncPlanner, syncPlannerExtras } from './planner-sync'
import { finishPaymentMethods, localDay, pushPaymentMethods, reconcilePreferences, syncCategoryRules, syncMonthlyReports, syncTransactions } from './sync-engine'

/** Servidor em memória com as mesmas regras do banco: client_id único e exclusão lógica. */
function fakeCloud() {
  const rows = new Map<string, CloudTransaction & { deleted?: boolean }>()
  const rules = new Map<string, string>()
  const accounts = new Map<string, CloudAccount & { deleted?: boolean }>()
  const cards = new Map<string, CloudCard & { deleted?: boolean }>()
  const reports = new Map<string, unknown>()
  const taskLists = new Map<string, CloudTaskList & { deleted?: boolean }>()
  const tasks = new Map<string, CloudTask & { deleted?: boolean }>()
  // 2ª parte do Planner: uma tabela em memória por nome, com a chave do banco
  const planner = new Map<PlannerTable, Map<string, Record<string, unknown> & { deleted?: boolean }>>()
  const table = (t: PlannerTable) => planner.get(t) ?? planner.set(t, new Map()).get(t)!
  const keyOf = (t: PlannerTable, r: Record<string, unknown>) => PLANNER_KEYS[t].split(',').map((k) => r[k]).join('|')
  const notify = {
    settings: null as { settings: unknown; updated_at: string } | null,
    subs: new Map<string, CloudPushSubscription & { revoked: boolean }>(),
    scheduled: new Map<string, CloudScheduled & { sent: boolean }>(),
    calls: 0,
  }
  let prefs: CloudPreferences = { accent: 'roxo', color_mode: 'dark', hide_balance: false, onboarding_completed: false, display_name: '', avatar_url: null }
  const calls = { insert: 0, savePrefs: 0 }
  let failInsert = false
  const api: CloudApi = {
    categories: async () => [
      { id: 'cat-alim', name: 'Alimentação' },
      { id: 'cat-outros', name: 'Outros' },
      { id: 'cat-sal', name: 'Salário' },
    ],
    upsertTransactions: async (list) => {
      calls.insert++
      if (failInsert) throw new Error('offline')
      for (const r of list) rows.set(r.client_id, { ...rows.get(r.client_id), ...r })
    },
    deleteTransactions: async (ids) => {
      for (const id of ids) {
        const r = rows.get(id)
        if (r) r.deleted = true
      }
    },
    listTransactions: async () => [...rows.values()].filter((r) => !r.deleted),
    importKeysTaken: async (keys) =>
      Object.fromEntries([...rows.values()].filter((r) => !r.deleted && r.import_key && keys.includes(r.import_key)).map((r) => [r.import_key!, r.client_id])),
    loadPreferences: async () => prefs,
    savePreferences: async (p) => {
      calls.savePrefs++
      prefs = p
    },
    listRules: async () => [...rules.entries()].map(([pattern, category_id]) => ({ pattern, category_id })),
    upsertRules: async (list) => {
      for (const r of list) rules.set(r.pattern, r.category_id)
    },
    listAccounts: async () => [...accounts.values()].filter((a) => !a.deleted),
    upsertAccounts: async (list) => {
      for (const a of list) accounts.set(a.id, a)
    },
    deleteAccounts: async (ids) => {
      for (const id of ids) accounts.get(id)!.deleted = true
    },
    upsertMonthlyReports: async (list) => {
      for (const r of list) reports.set(r.month, r.snapshot)
    },
    listCards: async () => [...cards.values()].filter((c) => !c.deleted),
    upsertCards: async (list) => {
      for (const c of list) {
        // como o gatilho do banco: a conta pagadora precisa existir
        if (c.account_id && !accounts.has(c.account_id)) throw new Error('conta inválida')
        cards.set(c.id, c)
      }
    },
    deleteCards: async (ids) => {
      for (const id of ids) cards.get(id)!.deleted = true
    },
    listTaskLists: async () => [...taskLists.values()].filter((l) => !l.deleted),
    upsertTaskLists: async (list) => {
      for (const l of list) taskLists.set(l.id, l)
    },
    deleteTaskLists: async (ids) => {
      for (const id of ids) taskLists.get(id)!.deleted = true
    },
    listTasks: async () => [...tasks.values()].filter((t) => !t.deleted),
    upsertTasks: async (list) => {
      for (const t of list) {
        // como o gatilho do banco: a lista precisa existir
        if (t.list_id && !taskLists.has(t.list_id)) throw new Error('lista inválida')
        // metas e projetos precisam já estar no banco (por isso sobem antes)
        if (t.project_id && !table('projects').has(t.project_id)) throw new Error('projeto inválido')
        if (t.goal_id && !table('goals').has(t.goal_id)) throw new Error('meta inválida')
        // o banco devolve o horário com segundos
        tasks.set(t.id, { ...t, due_time: t.due_time ? `${t.due_time}:00` : null })
      }
    },
    deleteTasks: async (ids) => {
      for (const id of ids) tasks.get(id)!.deleted = true
    },
    listPlanner: async (t) => [...table(t).values()].filter((r) => !r.deleted) as never,
    upsertPlanner: async (t, rows) => {
      for (const r of rows as Record<string, unknown>[]) {
        // como o gatilho do banco: o registro do dia precisa do hábito/rotina
        if (t === 'habit_logs' && !table('habits').has(r.habit_id as string)) throw new Error('hábito inválido')
        if (t === 'routine_logs' && !table('routines').has(r.routine_id as string)) throw new Error('rotina inválida')
        if (t === 'goals' && r.project_id && !table('projects').has(r.project_id as string)) throw new Error('projeto inválido')
        if (t === 'goal_contributions' && table('goals').get(r.goal_id as string)?.kind !== 'financial') throw new Error('meta inválida')
        const withSeconds = t === 'routines' && r.start_time ? { ...r, start_time: `${r.start_time}:00` } : r
        table(t).set(keyOf(t, r), { ...withSeconds })
      }
    },
    deletePlanner: async (t, ids) => {
      for (const id of ids) table(t).get(id)!.deleted = true
    },
    loadNotificationSettings: async () => notify.settings,
    saveNotificationSettings: async (settings, updated_at) => {
      notify.settings = { settings, updated_at }
    },
    savePushSubscription: async (sub) => {
      notify.subs.set(sub.endpoint, { ...sub, revoked: false })
    },
    revokePushSubscription: async (endpoint) => {
      const sub = notify.subs.get(endpoint)
      if (sub) sub.revoked = true
    },
    countPushSubscriptions: async () => [...notify.subs.values()].filter((x) => !x.revoked).length,
    listScheduled: async () => [...notify.scheduled.values()].filter((n) => !n.sent).map((n) => n.key),
    upsertScheduled: async (list) => {
      notify.calls++
      for (const n of list) notify.scheduled.set(n.key, { ...n, sent: notify.scheduled.get(n.key)?.sent ?? false })
    },
    deleteScheduled: async (keys) => {
      for (const k of keys) if (!notify.scheduled.get(k)?.sent) notify.scheduled.delete(k)
    },
  }
  return {
    api,
    rows,
    rules,
    accounts,
    cards,
    reports,
    taskLists,
    tasks,
    planner: table,
    notify,
    calls,
    setPrefs: (p: Partial<CloudPreferences>) => (prefs = { ...prefs, ...p }),
    getPrefs: () => prefs,
    failNextInserts: (v: boolean) => (failInsert = v),
  }
}

beforeEach(() => {
  localStorage.clear()
  transactionsStore.reset()
  categoryMemory.reset()
  accountsStore.reset()
})

/** Uma rodada completa, na mesma ordem do CloudSync. */
async function fullSync(api: CloudApi) {
  await pushPaymentMethods(api, accountsStore)
  await syncTransactions(api, transactionsStore, accountsStore)
  await finishPaymentMethods(api, accountsStore)
}

describe('transferências, faturas pagas e histórico', () => {
  it('transferência e pagamento sobem com os campos certos e voltam iguais', async () => {
    const cloud = fakeCloud()
    const a = accountsStore.addAccount({ name: 'Banco', accountKind: 'checking', openingBalanceCents: 0 })
    const b = accountsStore.addAccount({ name: 'Poupança', accountKind: 'savings', openingBalanceCents: 0 })
    const card = accountsStore.addCard({ name: 'Roxinho', limitCents: null, closingDay: 3, dueDay: 10, payAccountId: a.id })
    const t = transactionsStore.addTransfer({ fromId: a.id, toId: b.id, amountCents: 30000, date: '2026-12-05', description: 'Transferência para Poupança' })
    const p = transactionsStore.addCardPayment({ cardId: card.id, statement: '2026-12', fromId: a.id, amountCents: 5000, date: '2026-12-08', description: 'Fatura Roxinho' })
    await fullSync(cloud.api)
    expect(cloud.rows.get(t.id)).toMatchObject({ type: 'transfer', account_id: a.id, to_account_id: b.id, card_id: null, to_card_id: null, category_id: null })
    expect(cloud.rows.get(p.id)).toMatchObject({ type: 'payment', account_id: a.id, to_card_id: card.id, statement_month: '2026-12' })
    localStorage.clear()
    transactionsStore.reset()
    accountsStore.reset()
    await fullSync(cloud.api)
    expect(transactionsStore.list().find((x) => x.id === p.id)).toMatchObject({ type: 'payment', category: 'Pagamento de fatura', methodId: a.id, toMethodId: card.id, statement: '2026-12' })
    expect(transactionsStore.list().find((x) => x.id === t.id)).toMatchObject({ type: 'transfer', toMethodId: b.id })
  })

  it('histórico: envia só meses fechados e só quando mudam', async () => {
    const cloud = fakeCloud()
    let sent: Record<string, string> = {}
    const store = { get: () => sent, set: (v: Record<string, string>) => (sent = v) }
    const now = new Date(2026, 11, 10)
    transactionsStore.addEntry(parseEntry('Mercado 100 dia 5', { today: new Date(2026, 10, 20) })!, new Date(2026, 10, 20))
    transactionsStore.addEntry(parseEntry('Uber 20')!, now)
    expect(await syncMonthlyReports(cloud.api, transactionsStore.list(), [], store, now)).toBe(1)
    expect([...cloud.reports.keys()]).toEqual(['2026-11-01']) // dezembro ainda não fechou
    expect(cloud.reports.get('2026-11-01')).toMatchObject({ expenseCents: 10000, byCategory: [{ category: 'Alimentação', cents: 10000, pct: 100 }] })
    expect(await syncMonthlyReports(cloud.api, transactionsStore.list(), [], store, now)).toBe(0)
    const nov = transactionsStore.list().find((x) => x.description === 'Mercado')!
    transactionsStore.update(nov.id, { amountCents: 12000 })
    expect(await syncMonthlyReports(cloud.api, transactionsStore.list(), [], store, now)).toBe(1)
    expect(cloud.reports.get('2026-11-01')).toMatchObject({ expenseCents: 12000 })
  })
})

describe('contas e cartões', () => {
  it('sobem para a conta e o lançamento fica ligado ao cartão', async () => {
    const cloud = fakeCloud()
    const bank = accountsStore.addAccount({ name: 'Banco', accountKind: 'checking', openingBalanceCents: 150000 })
    const card = accountsStore.addCard({ name: 'Roxinho', limitCents: 500000, closingDay: 3, dueDay: 10, payAccountId: bank.id })
    const [tx] = transactionsStore.addEntry({ ...parseEntry('Uber 32,50')!, methodId: card.id })
    await fullSync(cloud.api)
    expect(cloud.accounts.get(bank.id)).toMatchObject({ kind: 'checking', opening_balance_cents: 150000 })
    expect(cloud.cards.get(card.id)).toMatchObject({ account_id: bank.id, limit_cents: 500000, closing_day: 3, due_day: 10 })
    expect(cloud.rows.get(tx.id)).toMatchObject({ card_id: card.id, account_id: null })
    expect(accountsStore.pending()).toEqual([])
  })

  it('outro aparelho recebe contas, cartões e o vínculo do lançamento', async () => {
    const cloud = fakeCloud()
    const card = accountsStore.addCard({ name: 'Roxinho', limitCents: null, closingDay: 3, dueDay: 10, payAccountId: null })
    const [tx] = transactionsStore.addEntry({ ...parseEntry('Uber 32,50')!, methodId: card.id })
    await fullSync(cloud.api)
    // "outro aparelho": começa vazio
    localStorage.clear()
    transactionsStore.reset()
    accountsStore.reset()
    await fullSync(cloud.api)
    expect(accountsStore.list()).toEqual([expect.objectContaining({ id: card.id, kind: 'card', name: 'Roxinho', synced: true })])
    expect(transactionsStore.list()).toEqual([expect.objectContaining({ id: tx.id, methodId: card.id })])
  })

  it('excluir um cartão: os lançamentos ficam, sem o cartão, e ele some da conta', async () => {
    const cloud = fakeCloud()
    const card = accountsStore.addCard({ name: 'Antigo', limitCents: null, closingDay: 3, dueDay: 10, payAccountId: null })
    const [tx] = transactionsStore.addEntry({ ...parseEntry('Pizza 60 reais')!, methodId: card.id })
    await fullSync(cloud.api)
    transactionsStore.detachMethod(card.id)
    accountsStore.remove(card.id)
    await fullSync(cloud.api)
    expect(cloud.cards.get(card.id)?.deleted).toBe(true)
    expect(cloud.rows.get(tx.id)).toMatchObject({ card_id: null })
    expect(transactionsStore.list()[0].methodId).toBeUndefined()
    expect(accountsStore.list()).toEqual([])
    expect(accountsStore.pendingDeletes()).toEqual([])
  })
})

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

  it('a mesma movimentação do banco importada em dois aparelhos fica uma só', async () => {
    const cloud = fakeCloud()
    cloud.rows.set('outro-aparelho', {
      client_id: 'outro-aparelho', type: 'expense', amount_cents: 8000, description: 'iFood', category_id: 'cat-alim',
      purchase_on: '2026-12-01', occurred_at: '2026-12-01T12:00:00Z', created_at: '2026-12-01T12:00:00Z', source: 'import',
      installment_group_id: null, installment_number: null, installment_count: null, account_id: null, card_id: null, to_account_id: null, to_card_id: null, statement_month: null, import_key: 'pluggy:tx-1',
    })
    transactionsStore.addImported([{ description: 'iFood', amountCents: 8000, type: 'expense', category: 'Alimentação', occurredAt: '2026-12-01T12:00:00Z', importKey: 'pluggy:tx-1' }])
    transactionsStore.addImported([{ description: 'Padaria', amountCents: 1500, type: 'expense', category: 'Alimentação', occurredAt: '2026-12-01T12:00:00Z', importKey: 'pluggy:tx-2' }])
    await syncTransactions(cloud.api, transactionsStore)
    expect([...cloud.rows.values()].filter((r) => r.import_key === 'pluggy:tx-1')).toHaveLength(1)
    expect(transactionsStore.list().map((t) => t.importKey).sort()).toEqual(['pluggy:tx-1', 'pluggy:tx-2'])
    expect(transactionsStore.list().find((t) => t.importKey === 'pluggy:tx-1')?.id).toBe('outro-aparelho')
    expect(transactionsStore.list().find((t) => t.importKey === 'pluggy:tx-2')?.imported).toBe(true)
  })

  it('lançamentos de outro aparelho aparecem aqui', async () => {
    const cloud = fakeCloud()
    cloud.rows.set('outro-aparelho', {
      client_id: 'outro-aparelho', type: 'income', amount_cents: 350000, description: 'Salário', category_id: 'cat-sal',
      purchase_on: '2026-12-01', occurred_at: '2026-12-01T12:00:00Z', created_at: '2026-12-01T12:00:00Z', source: 'quick_entry',
      installment_group_id: null, installment_number: null, installment_count: null, account_id: null, card_id: null, to_account_id: null, to_card_id: null, statement_month: null, import_key: null,
    })
    await syncTransactions(cloud.api, transactionsStore)
    expect(transactionsStore.list()).toEqual([
      expect.objectContaining({ id: 'outro-aparelho', amountCents: 350000, type: 'income', category: 'Salário', synced: true }),
    ])
  })
})

describe('edição, parcelas e regras', () => {
  it('edição feita aqui atualiza o banco (sem duplicar)', async () => {
    const cloud = fakeCloud()
    const tx = transactionsStore.add({ description: 'Uber', amountCents: 2000, type: 'expense', category: 'Outros' })
    await syncTransactions(cloud.api, transactionsStore)
    transactionsStore.update(tx.id, { amountCents: 2550, category: 'Alimentação' })
    await syncTransactions(cloud.api, transactionsStore)
    expect(cloud.rows.size).toBe(1)
    expect(cloud.rows.get(tx.id)).toMatchObject({ amount_cents: 2550, category_id: 'cat-alim' })
  })

  it('parcelas vão e voltam do banco ligadas pelo grupo', async () => {
    const cloud = fakeCloud()
    transactionsStore.addEntry(parseEntry('Notebook 3x de 200 reais')!)
    await syncTransactions(cloud.api, transactionsStore)
    const groups = new Set([...cloud.rows.values()].map((r) => r.installment_group_id))
    expect(groups.size).toBe(1)
    expect([...cloud.rows.values()].map((r) => r.installment_number).sort()).toEqual([1, 2, 3])
    expect(transactionsStore.list().every((t) => t.installment?.count === 3 && t.synced)).toBe(true)
  })

  it('regras aprendidas sobem e as de outro aparelho descem', async () => {
    const cloud = fakeCloud()
    cloud.rules.set('cafe da esquina', 'cat-alim')
    categoryMemory.learn('Feira do bairro', 'Outros')
    await syncCategoryRules(cloud.api, categoryMemory)
    expect(cloud.rules.get('feira do bairro')).toBe('cat-outros')
    expect(categoryMemory.rules()).toMatchObject({ 'feira do bairro': 'Outros', 'cafe da esquina': 'Alimentação' })
    expect(categoryMemory.pending()).toEqual({})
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

describe('Planner na nuvem', () => {
  const stores = { tasks: tasksStore, lists: listsStore }
  beforeEach(() => {
    localStorage.clear()
    tasksStore.reset()
  })

  it('envia listas e tarefas, sem duplicar ao reenviar', async () => {
    const cloud = fakeCloud()
    const l = listsStore.add('Casa', 'verde')
    const t = tasksStore.add({ title: 'Academia', listId: l.id, dueOn: '2026-12-07', dueTime: '07:00', recurrence: 'FREQ=WEEKLY;BYDAY=MO', subtasks: [{ id: 's', title: 'Alongar', done: false }] })
    await syncPlanner(cloud.api, stores)
    await syncPlanner(cloud.api, stores)
    expect(cloud.tasks.size).toBe(1)
    expect(cloud.taskLists.size).toBe(1)
    expect(tasksStore.get(t.id)).toMatchObject({ synced: true, dueTime: '07:00', listId: l.id, subtasks: [{ title: 'Alongar' }] })
    expect(tasksStore.pending()).toHaveLength(0)
  })

  it('concluir recorrente sobe as duas tarefas; excluir lista solta as tarefas', async () => {
    const cloud = fakeCloud()
    const l = listsStore.add('Trabalho')
    const t = tasksStore.add({ title: 'Relatório', listId: l.id, dueOn: '2026-12-03', recurrence: 'FREQ=MONTHLY;BYMONTHDAY=3' })
    await syncPlanner(cloud.api, stores)
    tasksStore.toggleDone(t.id, new Date(2026, 11, 3, 9))
    listsStore.remove(l.id)
    await syncPlanner(cloud.api, stores)
    const rows = [...cloud.tasks.values()]
    expect(rows).toHaveLength(2)
    expect(rows.every((r) => r.list_id === null)).toBe(true)
    expect(rows.find((r) => r.id === t.id)?.completed_at).toBeTruthy()
    expect(rows.find((r) => r.id !== t.id)?.due_on).toBe('2027-01-03')
    expect(cloud.taskLists.get(l.id)?.deleted).toBe(true)
    expect(listsStore.list()).toHaveLength(0)
  })

  it('mudança feita durante o envio não se perde', async () => {
    const cloud = fakeCloud()
    const t = tasksStore.add({ title: 'Ler' })
    const upsert = cloud.api.upsertTasks
    cloud.api.upsertTasks = async (rows) => {
      await upsert(rows)
      // a pessoa marca a tarefa enquanto o envio acontece
      tasksStore.toggleDone(t.id)
    }
    await syncPlanner(cloud.api, stores)
    expect(tasksStore.get(t.id)).toMatchObject({ synced: false })
    expect(tasksStore.get(t.id)?.completedAt).toBeTruthy()
    cloud.api.upsertTasks = upsert
    await syncPlanner(cloud.api, stores)
    expect(cloud.tasks.get(t.id)?.completed_at).toBeTruthy()
    expect(tasksStore.get(t.id)?.synced).toBe(true)
  })

  it('exclusão vai para o banco e outro aparelho recebe as tarefas', async () => {
    const cloud = fakeCloud()
    const a = tasksStore.add({ title: 'A' })
    const b = tasksStore.add({ title: 'B' })
    await syncPlanner(cloud.api, stores)
    tasksStore.remove(a.id)
    await syncPlanner(cloud.api, stores)
    expect(cloud.tasks.get(a.id)?.deleted).toBe(true)
    // "outro aparelho": começa vazio e baixa
    localStorage.clear()
    tasksStore.reset()
    await syncPlanner(cloud.api, stores)
    expect(tasksStore.list().map((t) => t.id)).toEqual([b.id])
  })
})

describe('hábitos, rotinas e notas na nuvem', () => {
  const stores = { habits: habitsStore, habitLogs, routines: routinesStore, routineLogs, notes: notesStore }
  beforeEach(() => {
    localStorage.clear()
    habitsStore.reset()
    routinesStore.reset()
    notesStore.reset()
  })

  it('envia tudo, registros do dia sem duplicar, e outro aparelho recebe', async () => {
    const cloud = fakeCloud()
    const h = habitsStore.add({ name: 'Beber água', icon: 'water', color: 'azul', schedule: { kind: 'daily' }, target: 8, unit: 'copos' })
    habitLogs.set(h.id, '2026-12-04', 3)
    const r = routinesStore.add({ name: 'Manhã', time: '06:30', days: [1, 2, 3, 4, 5], steps: [{ title: 'Alongar' }], color: 'rosa' })
    routineLogs.toggle(r.id, r.steps[0].id, '2026-12-04')
    notesStore.add({ title: 'Ideias', body: 'Viagem' })
    await syncPlannerExtras(cloud.api, stores)
    habitLogs.set(h.id, '2026-12-04', 5)
    await syncPlannerExtras(cloud.api, stores)
    expect(cloud.planner('habit_logs').size).toBe(1)
    expect([...cloud.planner('habit_logs').values()][0]).toMatchObject({ value: 5 })
    expect(habitLogs.pending()).toHaveLength(0)

    localStorage.clear()
    habitsStore.reset()
    routinesStore.reset()
    notesStore.reset()
    await syncPlannerExtras(cloud.api, stores)
    expect(habitsStore.list()[0]).toMatchObject({ name: 'Beber água', target: 8, unit: 'copos', synced: true })
    expect(habitLogs.value(h.id, '2026-12-04')).toBe(5)
    expect(routinesStore.get(r.id)).toMatchObject({ time: '06:30', days: [1, 2, 3, 4, 5] })
    expect(routineLogs.done(r.id, '2026-12-04')).toEqual([r.steps[0].id])
    expect(notesStore.list()[0]).toMatchObject({ title: 'Ideias', body: 'Viagem' })
  })

  it('excluir hábito: o registro não volta para o aparelho', async () => {
    const cloud = fakeCloud()
    const h = habitsStore.add({ name: 'Ler', icon: 'book', color: 'violeta', schedule: { kind: 'daily' }, target: 1, unit: '' })
    habitLogs.set(h.id, '2026-12-04', 1)
    const n = notesStore.add({ body: 'apagar' })
    await syncPlannerExtras(cloud.api, stores)
    habitsStore.remove(h.id)
    notesStore.remove(n.id)
    await syncPlannerExtras(cloud.api, stores)
    expect(cloud.planner('habits').get(h.id)?.deleted).toBe(true)
    expect(cloud.planner('notes').get(n.id)?.deleted).toBe(true)
    expect(habitsStore.list()).toHaveLength(0)
    expect(habitLogs.list()).toHaveLength(0)
    expect(notesStore.list()).toHaveLength(0)
  })
})

describe('Agenda na nuvem', () => {
  beforeEach(() => {
    localStorage.clear()
    eventsStore.reset()
  })

  it('envia compromissos sem duplicar, baixa e apaga', async () => {
    const cloud = fakeCloud()
    const e = eventsStore.add({ title: 'Conta de luz', kind: 'bill', startsOn: '2026-12-10', recurrence: 'FREQ=MONTHLY;BYMONTHDAY=10', amountCents: 18000 })
    const d = eventsStore.add({ title: 'Dentista', kind: 'medical', startsOn: '2026-12-11', startTime: '15:00', endTime: '16:00' })
    await syncAgenda(cloud.api, eventsStore)
    eventsStore.togglePaid(e.id, '2026-12-10')
    await syncAgenda(cloud.api, eventsStore)
    expect(cloud.planner('calendar_events').size).toBe(2)
    expect(cloud.planner('calendar_events').get(e.id)).toMatchObject({ done_dates: ['2026-12-10'], amount_cents: 18000 })
    expect(eventsStore.get(d.id)).toMatchObject({ synced: true, startTime: '15:00', endTime: '16:00' })

    // o banco devolve "15:00:00"; outro aparelho recebe igual
    cloud.planner('calendar_events').get(d.id)!.start_time = '15:00:00'
    eventsStore.reset()
    localStorage.clear()
    await syncAgenda(cloud.api, eventsStore)
    expect(eventsStore.get(d.id)).toMatchObject({ startTime: '15:00', title: 'Dentista' })

    eventsStore.remove(d.id)
    await syncAgenda(cloud.api, eventsStore)
    expect(cloud.planner('calendar_events').get(d.id)?.deleted).toBe(true)
    expect(eventsStore.list().map((x) => x.title)).toEqual(['Conta de luz'])
  })
})

describe('Metas e projetos na nuvem', () => {
  beforeEach(() => {
    localStorage.clear()
    goalsStore.reset()
    tasksStore.reset()
  })
  const stores = { projects: projectsStore, goals: goalsStore, contributions: contributionsStore }

  it('envia projeto, meta, aportes e tarefas ligadas (nessa ordem), baixa e apaga', async () => {
    const cloud = fakeCloud()
    const p = projectsStore.add({ name: 'Mudança', budgetCents: 300000, startsOn: '2026-12-01', endsOn: '2027-02-28' })
    const g = goalsStore.add({ name: 'Caução do aluguel', kind: 'financial', targetCents: 450000, targetOn: '2027-02-01', projectId: p.id, steps: [{ id: 's1', title: 'Ver imóveis', done: false }] })
    const c = contributionsStore.add({ goalId: g.id, amountCents: 50000, on: '2026-12-04' })
    const t = tasksStore.add({ title: 'Separar caixas', projectId: p.id, goalId: g.id })
    await syncGoals(cloud.api, stores)
    await syncPlanner(cloud.api, { tasks: tasksStore, lists: listsStore })
    expect(cloud.planner('goals').get(g.id)).toMatchObject({ project_id: p.id, target_cents: 450000, kind: 'financial' })
    expect(cloud.planner('goal_contributions').get(c.id)).toMatchObject({ goal_id: g.id, amount_cents: 50000, contributed_on: '2026-12-04' })
    expect(cloud.tasks.get(t.id)).toMatchObject({ project_id: p.id, goal_id: g.id })
    expect(goalsStore.get(g.id)).toMatchObject({ synced: true, steps: [{ title: 'Ver imóveis' }] })

    // outro aparelho recebe tudo
    localStorage.clear()
    goalsStore.reset()
    tasksStore.reset()
    await syncGoals(cloud.api, stores)
    await syncPlanner(cloud.api, { tasks: tasksStore, lists: listsStore })
    expect(projectsStore.get(p.id)).toMatchObject({ budgetCents: 300000, endsOn: '2027-02-28' })
    expect(contributionsStore.list()).toHaveLength(1)
    expect(tasksStore.get(t.id)).toMatchObject({ projectId: p.id, goalId: g.id })

    // excluir a meta: aportes vão junto, a tarefa fica sem meta
    goalsStore.remove(g.id)
    await syncGoals(cloud.api, stores)
    await syncPlanner(cloud.api, { tasks: tasksStore, lists: listsStore })
    expect(cloud.planner('goals').get(g.id)!.deleted).toBe(true)
    expect(cloud.planner('goal_contributions').get(c.id)!.deleted).toBe(true)
    expect(cloud.tasks.get(t.id)).toMatchObject({ goal_id: null, project_id: p.id })
    expect(goalsStore.list()).toHaveLength(0)
    expect(contributionsStore.list()).toHaveLength(0)
  })
})

describe('Avisos na nuvem', () => {
  beforeEach(() => {
    eventsStore.reset()
    settingsStore.reset()
    resetScheduleSignature()
  })
  const now = new Date(2026, 11, 4, 10)

  it('preferências: mudança local sobe; sem mudança, vale a da conta', async () => {
    const cloud = fakeCloud()
    settingsStore.update({ bills: { daysBefore: 3 } }, now)
    await syncNotificationSettings(cloud.api, settingsStore)
    expect(cloud.notify.settings?.settings).toMatchObject({ bills: { daysBefore: 3 } })
    expect(settingsStore.dirty()).toBe(false)
    // outro aparelho mudou na conta
    cloud.notify.settings = { settings: { ...settingsStore.get(), bills: { ...settingsStore.get().bills, daysBefore: 7 } }, updated_at: new Date(2026, 11, 5).toISOString() }
    await syncNotificationSettings(cloud.api, settingsStore)
    expect(settingsStore.get().bills.daysBefore).toBe(7)
  })

  it('agenda: envia, não repete, apaga o que deixou de valer e guarda o já enviado', async () => {
    const cloud = fakeCloud()
    const e = eventsStore.add({ title: 'Aluguel', kind: 'bill', startsOn: '2026-12-10', amountCents: 150000 }, now)
    const rows = () => buildSchedule(currentSources(), settingsStore.get(), now).filter((n) => n.kind === 'bill')
    // sem avisos no celular: nada vai para o servidor
    await syncSchedule(cloud.api, rows(), false)
    expect(cloud.notify.scheduled.size).toBe(0)

    await syncSchedule(cloud.api, rows(), true)
    const sent = [...cloud.notify.scheduled.keys()]
    expect(sent.length).toBeGreaterThan(2)
    const calls = cloud.notify.calls
    await syncSchedule(cloud.api, rows(), true)
    expect(cloud.notify.calls).toBe(calls) // nada mudou

    // o lembrete "1 dia antes" já saiu; ao pagar, os outros são apagados
    cloud.notify.scheduled.get(sent[0])!.sent = true
    eventsStore.togglePaid(e.id, '2026-12-10')
    await syncSchedule(cloud.api, rows(), true)
    expect([...cloud.notify.scheduled.keys()]).toEqual([sent[0]])

    // desligou os avisos no celular: agenda vazia
    eventsStore.togglePaid(e.id, '2026-12-10')
    await syncSchedule(cloud.api, rows(), true)
    await syncSchedule(cloud.api, rows(), false)
    expect([...cloud.notify.scheduled.values()].filter((n) => !n.sent)).toHaveLength(0)
  })
})
