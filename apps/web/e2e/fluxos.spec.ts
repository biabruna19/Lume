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
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Próximo' }).click()
  await expect(page.getByRole('heading', { name: 'Avisos e assistente' })).toBeVisible()
  await page.getByRole('button', { name: 'Fazer meu primeiro lançamento' }).click()
  await expect(page.getByRole('heading', { name: 'Avisos e assistente' })).toBeHidden()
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
  const input = page.getByPlaceholder(/Mc Donalds/).first()
  await input.fill('Mc Donalds - 80 reais')
  await expect(page.getByRole('combobox', { name: 'Categoria' })).toHaveValue('Alimentação')
  await input.press('Enter')
  await expect(page.getByText('Despesa lançada:')).toBeVisible()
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
  const input = page.getByPlaceholder(/Mc Donalds/).first()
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

test('prevenção de duplicidade: extrato OFX reimportado não duplica', async ({ page }) => {
  await start(page, { path: '/financas/bancos' })
  await expect(page.getByText('Conecte seus bancos com uma conta')).toBeVisible()
  const ymd = dayOf(new Date()).replaceAll('-', '')
  const ofx = '<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>1<ACCTID>99<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST>' +
    `<STMTTRN><DTPOSTED>${ymd}<TRNAMT>-80.00<FITID>X1<MEMO>PAG*IFOOD</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`
  const pick = () => page.getByLabel(/Escolher (outro )?arquivo/).setInputFiles({ name: 'extrato.ofx', mimeType: 'application/x-ofx', buffer: Buffer.from(ofx) })

  await pick()
  await expect(page.getByText('PAG*IFOOD').first()).toBeVisible()
  expect(await stored(page, 'lume.transactions.v1')).toBeNull() // nada é salvo sem revisar
  await page.getByRole('button', { name: 'Aplicar sugestões (1)' }).click()
  await expect(page.getByText(/Pronto: 1 importada/)).toBeVisible()
  await pick()
  await expect(page.getByText(/1 já está no LUME/)).toBeVisible()
  expect(await stored<unknown[]>(page, 'lume.transactions.v1')).toHaveLength(1)
})

test('lançamento manual + mesmo gasto no extrato: sugere conciliar em vez de duplicar', async ({ page }) => {
  await start(page, { path: '/financas' })
  await page.getByPlaceholder(/Mc Donalds/).first().fill('iFood 80')
  await page.getByPlaceholder(/Mc Donalds/).first().press('Enter')
  await page.goto('/financas/bancos')
  const ymd = dayOf(new Date()).replaceAll('-', '')
  const ofx = '<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>1<ACCTID>99<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST>' +
    `<STMTTRN><DTPOSTED>${ymd}<TRNAMT>-80.00<FITID>X2<MEMO>PAG*IFOOD</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`
  await page.getByLabel(/Escolher (outro )?arquivo/).setInputFiles({ name: 'extrato.ofx', mimeType: 'application/x-ofx', buffer: Buffer.from(ofx) })
  await expect(page.getByText(/É o mesmo gasto\?/)).toBeVisible()
  await page.getByRole('button', { name: 'Conciliar' }).click()
  await expect(page.getByText(/1 conciliada/)).toBeVisible()
  expect(await stored(page, 'lume.transactions.v1')).toMatchObject([{ description: 'iFood', importKey: 'ofx:1:99:X2' }])
})

test('tarefas e compromissos: criar, ver no dia e concluir', async ({ page }) => {
  await start(page, { path: '/planner' })
  const task = page.getByPlaceholder(/Ligar para o banco/).first()
  await task.fill('Comprar pão hoje')
  await task.press('Enter')
  await expect(page.getByText('Comprar pão').first()).toBeVisible()
  await page.getByRole('checkbox', { name: /Comprar pão/ }).first().click()
  await expect.poll(async () => (await stored<{ completedAt: string | null }[]>(page, 'lume.tasks.v1'))[0].completedAt).not.toBeNull()

  await page.goto('/agenda')
  const ev = page.getByPlaceholder(/Dentista sexta/).first()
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

test('assistente: o pedido vira cartão e só salva ao confirmar', async ({ page }) => {
  await start(page, { path: '/assistente' })
  await page.getByRole('button', { name: 'Registre Mc Donalds - 80 reais' }).click()
  await expect(page.getByText('Registrar despesa')).toBeVisible()
  expect(await stored(page, 'lume.transactions.v1')).toBeNull()
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Despesa registrada' })).toBeVisible()
  expect(await stored(page, 'lume.transactions.v1')).toMatchObject([{ amountCents: 8000 }])
})

test('dados continuam depois de fechar e abrir (persistência offline)', async ({ page, context }) => {
  await start(page, { data: sampleData(), path: '/financas' })
  await expect(page.getByText('Uber').first()).toBeVisible()
  const again = await context.newPage()
  await again.goto('/financas')
  await expect(again.getByText('Uber').first()).toBeVisible()
  await again.close()
})

test('versão 2: orçamento, conta fixa, painel anual, atalho e modo foco', async ({ page }) => {
  await start(page, { path: '/financas' })
  // orçamento de Alimentação e um gasto que passa de 80%
  await page.getByRole('button', { name: 'Adicionar orçamento' }).click()
  await page.getByRole('combobox', { name: 'Categoria' }).last().selectOption('Alimentação')
  await page.getByLabel('Limite por mês (R$)').fill('100')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await page.getByPlaceholder(/Mc Donalds/).first().fill('Mercado 90')
  await page.getByPlaceholder(/Mc Donalds/).first().press('Enter')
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

  // atalho do app abre o lançamento
  await page.goto('/?novo=despesa')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page).toHaveURL(/\/$/)

  // modo foco: começa, pausa e guarda o tempo
  await page.goto('/planner/foco')
  await expect(page.getByRole('timer')).toHaveText('25:00')
  await page.getByRole('button', { name: 'Começar o bloco', exact: true }).click()
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Pausar o bloco' }).click()
  await expect(page.getByRole('timer')).toHaveText(/24:5\d/)
  await page.reload()
  await expect(page.getByRole('timer')).toHaveText(/24:5\d/)
})
