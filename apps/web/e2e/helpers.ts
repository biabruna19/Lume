import { test as base, expect, type Page } from '@playwright/test'

/** Todo teste falha se a página tiver erro de JavaScript ou erro no console. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await use(errors)
      expect(errors, 'erros no console').toEqual([])
    },
    { auto: true },
  ],
})
export { expect }

const pad = (n: number) => String(n).padStart(2, '0')
export const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const daysFromNow = (n: number) => dayOf(new Date(Date.now() + n * 86_400_000))

/** Pessoa que já passou pela abertura (modo deste aparelho), com dados opcionais. */
export async function start(page: Page, { mode = 'dark', data = {} as Record<string, unknown>, path = '/' } = {}) {
  await page.goto('/bem-vindo')
  await page.evaluate(({ mode, data }) => {
    localStorage.clear()
    localStorage.setItem('lume.preferences.v1', JSON.stringify({ accent: 'roxo', colorMode: mode, displayName: 'Bia', onboardingCompleted: true }))
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, JSON.stringify(v))
  }, { mode, data })
  await page.goto(path)
}

/** Dados de exemplo só para os testes (nunca usados no app). */
export function sampleData() {
  const now = new Date().toISOString()
  const at = (days: number, hour = 12) => {
    const d = new Date(Date.now() + days * 86_400_000)
    d.setHours(hour, 0, 0, 0)
    return d.toISOString()
  }
  return {
    'lume.accounts.v1': [
      { kind: 'account', id: 'acc-1', name: 'Conta Itaú', accountKind: 'checking', openingBalanceCents: 250000, createdAt: now },
      { kind: 'card', id: 'card-1', name: 'Nubank', limitCents: 500000, closingDay: 3, dueDay: 10, payAccountId: 'acc-1', createdAt: now },
    ],
    'lume.transactions.v1': [
      { id: 'tx-1', description: 'iFood', amountCents: 8000, type: 'expense', category: 'Alimentação', methodId: 'card-1', occurredAt: at(-1, 20), createdAt: at(-1, 20) },
      { id: 'tx-2', description: 'Salário', amountCents: 450000, type: 'income', category: 'Salário', methodId: 'acc-1', occurredAt: at(-5), createdAt: at(-5) },
      { id: 'tx-3', description: 'Uber', amountCents: 2350, type: 'expense', category: 'Transporte', methodId: 'acc-1', occurredAt: at(-2), createdAt: at(-2) },
      { id: 'tx-4', description: 'Aluguel', amountCents: 150000, type: 'expense', category: 'Moradia', methodId: 'acc-1', occurredAt: at(-35), createdAt: at(-35) },
    ],
    'lume.tasks.v1': [
      { id: 't-1', title: 'Enviar relatório', notes: '', listId: null, projectId: 'p-1', goalId: null, priority: 3, dueOn: daysFromNow(0), dueTime: '10:00', recurrence: null, subtasks: [], completedAt: null, nextId: null, position: 1000, createdAt: now, updatedAt: now },
      { id: 't-2', title: 'Ligar para a escola', notes: '', listId: null, projectId: null, goalId: null, priority: 0, dueOn: daysFromNow(1), dueTime: null, recurrence: null, subtasks: [], completedAt: null, nextId: null, position: 2000, createdAt: now, updatedAt: now },
    ],
    'lume.events.v1': [
      { id: 'e-1', title: 'Conta de luz', kind: 'bill', startsOn: daysFromNow(3), endsOn: daysFromNow(3), startTime: null, endTime: null, location: '', notes: '', recurrence: null, amountCents: 18000, doneDates: [], createdAt: now, updatedAt: now },
      { id: 'e-2', title: 'Dentista', kind: 'appointment', startsOn: daysFromNow(1), endsOn: daysFromNow(1), startTime: '15:00', endTime: '16:00', location: 'Centro', notes: '', recurrence: null, amountCents: null, doneDates: [], createdAt: now, updatedAt: now },
    ],
    'lume.goals.v1': [
      { id: 'g-1', name: 'Viagem para o Chile', description: '', kind: 'financial', icon: 'trip', color: 'violeta', targetCents: 800000, budgetCents: null, targetOn: daysFromNow(200), steps: [], notes: '', projectId: null, completedAt: null, archivedAt: null, createdAt: now, updatedAt: now },
    ],
    'lume.goal-contributions.v1': [{ id: 'c-1', goalId: 'g-1', amountCents: 120000, on: daysFromNow(-10), note: '', createdAt: now, updatedAt: now }],
    'lume.projects.v1': [
      { id: 'p-1', name: 'Reforma da cozinha', description: '', color: 'azul', budgetCents: 1500000, startsOn: daysFromNow(-5), endsOn: daysFromNow(60), notes: '', completedAt: null, archivedAt: null, createdAt: now, updatedAt: now },
    ],
    'lume.habits.v1': [
      { id: 'h-1', name: 'Beber água', icon: 'water', color: 'azul', schedule: 'daily', target: 8, unit: 'copos', position: 1, createdAt: now, archivedAt: null },
    ],
  }
}
