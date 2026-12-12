import type { Page } from '@playwright/test'

import { dayOf, expect, sampleData, start, test } from './helpers'

/**
 * Fluxos do checklist de testes finais (seção 20 da especificação), no navegador de
 * verdade, com o build de produção e sem servidor (modo deste aparelho).
 * Login, sincronização e Open Finance dependem do Supabase: são cobertos pelos testes
 * de unidade (sync, auth) e pelos testes de RLS do banco.
 */

const stored = <T = unknown>(page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), key) as Promise<T>
const visible = (page: Page, role: Parameters<Page['getByRole']>[0], name: string | RegExp) =>
  page.getByRole(role, { name }).filter({ visible: true }).first()

test('cadastro local: abertura, nome e tema levam ao Início', async ({ page }) => {
  await page.goto('/bem-vindo')
  await page.evaluate(() => localStorage.clear())
  await page.goto('/financas')
  await expect(page).toHaveURL(/\/bem-vindo$/)
  await visible(page, 'button', 'Começar').click()
  await page.getByPlaceholder('Seu nome').fill('Beatriz Souza')
  await page.getByRole('radio', { name: 'Rosa, Energia' }).click()
  await page.getByRole('button', { name: 'Continuar' }).click()
  // guia de primeiros passos: percorre tudo e termina no primeiro lançamento
  await expect(page.getByRole('heading', { name: 'Boas-vindas ao LUME' })).toBeVisible()
  await page.getByRole('button', { name: 'Vamos lá' }).click()
  // cada passo destaca a função na tela
  await expect(page.getByRole('heading', { name: 'Lance em segundos' })).toBeVisible()
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Próximo' }).click()
  await expect(page.locator('#tour-title')).toHaveText('Perfil')
  await page.getByRole('button', { name: 'Fazer meu primeiro lançamento' }).click()
  await expect(page.locator('#tour-title')).toBeHidden()
  await expect(page.getByRole('dialog').filter({ visible: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: /Olá, Beatriz!/ })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'rosa')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Boas-vindas ao LUME' })).toBeHidden()
  await expect(page.getByRole('heading', { name: /Olá, Beatriz!/ })).toBeVisible()
})

test('comando rápido: interpreta, salva, edita e aprende a categoria', async ({ page }) => {
  await start(page, { path: '/financas' })
  const input = page.getByLabel('Lançamento rápido').first()
  await input.fill('Mc Donalds - 80 reais')
  await expect(page.getByRole('combobox', { name: 'Categoria' })).toHaveValue('Alimentação')
  await input.press('Enter')
  await expect(page.getByText('Despesa lançada:')).toBeVisible()
  await expect(input).not.toHaveAttribute('placeholder') // o exemplo só aparece na primeira vez
  expect(await stored(page, 'lume.transactions.v1')).toMatchObject([{ description: "McDonald's", amountCents: 8000, type: 'expense', category: 'Alimentação' }])

  // edição: valor e categoria
  await page.getByRole('button', { name: 'Editar' }).click()
  await page.getByRole('button', { name: 'Lazer' }).click()
  await page.getByLabel('Valor (R$)').fill('82,50')
  await page.getByRole('button', { name: 'Salvar' }).click()
  expect(await stored(page, 'lume.transactions.v1')).toMatchObject([{ amountCents: 8250, category: 'Lazer' }])
  expect(Object.values((await stored<Record<string, string>>(page, 'lume.category-rules.v1')) ?? {})).toEqual(['Lazer'])

  // da próxima vez já sugere a categoria aprendida
  await input.fill('mc donalds 30')
  await expect(page.getByRole('combobox', { name: 'Categoria' })).toHaveValue('Lazer')
})

test('parcelamento: "TV 1200 em 3x" vira três parcelas que somam o total', async ({ page }) => {
  await start(page, { path: '/financas' })
  const input = page.getByLabel('Lançamento rápido').first()
  await input.fill('TV 1200 em 3x')
  await expect(page.getByText(/3x de R\$\s*400,00/).first()).toBeVisible()
  await input.press('Enter')
  const txs = await stored<{ amountCents: number; occurredAt: string }[]>(page, 'lume.transactions.v1')
  expect(txs).toHaveLength(3)
  expect(txs.reduce((s, t) => s + t.amountCents, 0)).toBe(120000)
  expect(new Set(txs.map((t) => t.occurredAt.slice(0, 7))).size).toBe(3)
})

test('relatório mensal mostra o mês e exporta o extrato em CSV', async ({ page }) => {
  await start(page, { data: sampleData(), path: '/financas/fechamento' })
  await expect(page.getByRole('heading', { name: 'Fechamento do mês' })).toBeVisible()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV' }).click()])
  expect(download.suggestedFilename()).toMatch(/\.csv$/)
  const csv = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'))
  expect(csv).toContain('iFood')
  expect(csv).toContain('80,00')
})

test('bancos: conexão e extrato ficam para a parte 2 (aviso, sem botões soltos)', async ({ page }) => {
  // o fluxo do OFX (sem duplicar, conciliar) segue testado em ofx-import.test.tsx
  await start(page, { path: '/financas/bancos' })
  await expect(page.getByText(/A conexão com o banco e a importação de extrato chegam em uma próxima versão/)).toBeVisible()
  await expect(page.getByLabel(/Escolher (outro )?arquivo/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Conectar banco/ })).toHaveCount(0)
})

test('tarefas e compromissos: criar, ver no dia e concluir', async ({ page }) => {
  await start(page, { path: '/planner' })
  const task = page.getByLabel('Nova tarefa').first()
  await task.fill('Comprar pão hoje')
  await task.press('Enter')
  await expect(page.getByText('Comprar pão').first()).toBeVisible()
  await page.getByRole('checkbox', { name: /Comprar pão/ }).first().click()
  await expect.poll(async () => (await stored<{ completedAt: string | null }[]>(page, 'lume.tasks.v1'))[0].completedAt).not.toBeNull()

  await page.goto('/agenda')
  const ev = page.getByLabel(/Novo compromisso/).first()
  await ev.fill('Reunião com a escola amanhã 15h')
  await ev.press('Enter')
  const events = await stored<{ title: string; startTime: string }[]>(page, 'lume.events.v1')
  expect(events).toMatchObject([{ startTime: '15:00' }])
  await page.goto('/')
  await expect(page.getByText(events[0].title).first()).toBeVisible()
})

test('notificações: o sino avisa tarefa atrasada e leva às preferências', async ({ page }) => {
  const data = sampleData()
  const t = data['lume.tasks.v1'][1]
  data['lume.tasks.v1'][1] = { ...t, title: 'Renovar documento', dueOn: dayOf(new Date(Date.now() - 86_400_000)) }
  await start(page, { data })
  await visible(page, 'button', /^Notificações: \d+ nova/).click()
  await expect(page.getByText(/tarefas? atrasadas?/).first()).toBeVisible()
  await visible(page, 'link', /Preferências de avisos/).click()
  await expect(page).toHaveURL(/\/perfil\/notificacoes$/)
  const sw = page.getByRole('switch', { name: 'Tarefas com horário' })
  await sw.click()
  await expect(sw).toHaveAttribute('aria-checked', 'false')
  await page.reload()
  await expect(page.getByRole('switch', { name: 'Tarefas com horário' })).toHaveAttribute('aria-checked', 'false')
})

test('tema: trocar para claro vale na hora e depois de recarregar', async ({ page }) => {
  await start(page, { path: '/perfil' })
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
  await page.getByRole('radio', { name: 'Claro' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light')
  // sem servidor: explica que os dados ficam neste aparelho (sincronização só com conta)
  await expect(page.getByText(/Seus dados estão salvos só neste aparelho/)).toBeVisible()
})

test('assistente: fica para a próxima versão, com os benefícios explicados', async ({ page }) => {
  await start(page, { path: '/assistente' })
  await expect(page.getByText('Próxima versão')).toBeVisible()
  await expect(page.getByRole('list', { name: 'O que o assistente vai fazer' }).getByRole('listitem')).toHaveCount(5)
  await expect(page.getByLabel('Mensagem para o assistente')).toHaveCount(0)
})

test('dados continuam depois de fechar e abrir (persistência offline)', async ({ page, context }) => {
  await start(page, { data: sampleData(), path: '/financas' })
  await expect(page.getByText('Uber').first()).toBeVisible()
  const again = await context.newPage()
  await again.goto('/financas')
  await expect(again.getByText('Uber').first()).toBeVisible()
  await again.close()
})

test('versão 2: orçamento, conta fixa na rotina, painel anual e atalho', async ({ page }) => {
  await start(page, { path: '/financas' })
  // orçamento de Alimentação e um gasto que passa de 80%
  await page.getByRole('button', { name: 'Adicionar orçamento' }).click()
  await page.getByRole('combobox', { name: 'Categoria' }).last().selectOption('Alimentação')
  await page.getByLabel('Limite por mês (R$)').fill('100')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await page.getByLabel('Lançamento rápido').first().fill('Mercado 90')
  await page.getByLabel('Lançamento rápido').first().press('Enter')
  await expect(page.getByText(/Perto do limite/)).toBeVisible()

  // conta fixa com vencimento hoje: o lançamento do mês aparece sozinho
  const day = String(new Date().getDate())
  await page.getByRole('button', { name: 'Adicionar conta fixa' }).click()
  await page.getByLabel('Nome').fill('Streaming')
  await page.getByLabel('Valor (R$)').fill('39,90')
  await page.getByLabel('Dia do mês').fill(day)
  await expect(page.getByText(/Primeiro lançamento: .*\(hoje\)/)).toBeVisible()
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText(`Todo dia ${day}`)).toBeVisible()
  const txs = await stored<{ description: string; amountCents: number }[]>(page, 'lume.transactions.v1')
  expect(txs.filter((t) => t.description === 'Streaming')).toEqual([expect.objectContaining({ amountCents: 3990 })])

  // painel anual
  await page.getByRole('link', { name: /Painel anual/ }).click()
  await expect(page.getByRole('heading', { name: 'Painel anual' })).toBeVisible()
  await expect(page.getByText('Onde foi o dinheiro')).toBeVisible()
  await page.getByRole('link', { name: 'Finanças' }).first().click()
  await expect(page).toHaveURL(/\/financas$/)

  // atalho do app abre o lançamento
  await page.goto('/?novo=despesa')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page).toHaveURL(/\/$/)

  // a conta fixa entra sozinha na rotina e abre a edição dali
  await page.goto('/planner/rotinas')
  await page.getByRole('button', { name: /Streaming/ }).click()
  await expect(page.getByRole('dialog').filter({ visible: true }).getByLabel('Nome')).toHaveValue('Streaming')
})

test('versão 3: dívida com lembrete e bloqueio com PIN', async ({ page }) => {
  await start(page, { path: '/financas/dividas' })
  // emprestei R$ 200 para a Ana, combinado para amanhã
  await page.getByRole('button', { name: 'Novo registro' }).click()
  await page.getByLabel('Para quem').fill('Ana')
  await page.getByLabel('Valor (R$)').fill('200')
  const tomorrow = new Date(Date.now() + 86_400_000)
  await page.getByLabel('Combinado para (opcional)').fill(dayOf(tomorrow))
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Ana te deve')).toBeVisible()
  await expect(page.getByText('Combinado para amanhã')).toBeVisible()
  await expect(page.getByRole('link', { name: /Lembrar no WhatsApp/ })).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=/)
  // recebi uma parte
  await page.getByRole('button', { name: 'Recebi' }).click()
  await page.getByRole('dialog').filter({ visible: true }).getByLabel('Valor (R$)').fill('50')
  await page.getByRole('dialog').filter({ visible: true }).getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('de R$ 200,00')).toBeVisible()
  await expect(page.getByText('R$ 150,00').first()).toBeVisible()

  // bloqueio: cria o PIN, recarrega e precisa desbloquear
  await page.goto('/perfil/bloqueio')
  await page.getByLabel('PIN (4 a 6 números)').fill('2468')
  await page.getByLabel('Repita o PIN').fill('2468')
  await page.getByRole('button', { name: 'Ligar bloqueio' }).click()
  await expect(page.getByText('Bloqueio ligado')).toBeVisible()
  expect(JSON.stringify(await stored(page, 'lume.lock.v1'))).not.toContain('2468')
  await page.reload()
  const lock = page.getByRole('dialog', { name: 'App bloqueado' })
  await expect(lock).toBeVisible()
  for (const d of '2468') await lock.getByRole('button', { name: d, exact: true }).click()
  await expect(lock).toBeHidden()
  await expect(page.getByText('Bloqueio ligado')).toBeVisible()
})

test('lista de compras: dia pelo calendário, sem data, e marcar como comprado', async ({ page }) => {
  await start(page, { path: '/planner/compras' })
  const add = async (title: string, day?: string) => {
    await page.getByLabel('Novo item').fill(title)
    if (day) await page.getByLabel('Dia (opcional)').fill(day)
    await page.getByRole('button', { name: 'Adicionar à lista' }).click()
  }
  const today = dayOf(new Date())
  await add('Leite', today)
  await page.getByLabel('Novo item').fill('x')
  await page.getByLabel('Dia (opcional)').fill('')
  await page.getByLabel('Novo item').fill('')
  await add('Presente da Ana')
  await expect(page.getByRole('region', { name: 'Hoje' }).getByRole('checkbox', { name: 'Leite' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Sem data' }).getByRole('checkbox', { name: 'Presente da Ana' })).toBeVisible()
  await expect(page.getByText('2 itens para comprar')).toBeVisible()
  // comprei o leite: vai para Comprados
  await page.getByRole('checkbox', { name: 'Leite' }).click()
  await expect(page.getByRole('region', { name: 'Comprados' }).getByRole('checkbox', { name: 'Leite' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Limpar' }).click()
  await expect(page.getByRole('checkbox', { name: 'Leite' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Presente da Ana' })).toBeVisible()
})
