import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'

import { transactionsStore, TX_STORAGE_KEY } from '@/features/finance/transactions-store'
import { AuthProvider } from '@/features/auth/auth-context'
import { settingsStore } from '@/features/notifications/settings'
import { tasksStore } from '@/features/planner/tasks-store'
import { PreferencesProvider } from '@/features/preferences/preferences-context'
import { STORAGE_KEY } from '@/features/preferences/preferences-storage'

import { router } from './router'

function renderAt(path: string) {
  const memory = createMemoryRouter(router.routes, { initialEntries: [path] })
  render(
    <PreferencesProvider>
      <AuthProvider>
        <RouterProvider router={memory} />
      </AuthProvider>
    </PreferencesProvider>,
  )
  return memory
}

describe('fluxo inicial', () => {
  it('sem onboarding, qualquer área redireciona para a abertura', async () => {
    const memory = renderAt('/financas')
    // a abertura tem versão retrato e paisagem (o CSS mostra uma delas)
    expect((await screen.findAllByRole('button', { name: 'Começar' }))[0]).toBeInTheDocument()
    expect(memory.state.location.pathname).toBe('/bem-vindo')
  })

  it('onboarding salva nome e tema e abre o Início', async () => {
    renderAt('/configurar')
    const continuar = await screen.findByRole('button', { name: 'Continuar' })
    expect(continuar).toBeDisabled()

    fireEvent.change(screen.getByPlaceholderText('Seu nome'), { target: { value: '  Beatriz Souza ' } })
    fireEvent.click(screen.getByRole('radio', { name: 'Rosa, Energia' }))
    expect(document.documentElement.dataset.accent).toBe('rosa')
    fireEvent.click(continuar)

    expect(await screen.findByRole('heading', { name: /Olá, Beatriz!/ })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({
      displayName: 'Beatriz Souza',
      accent: 'rosa',
      onboardingCompleted: true,
    })

    // guia de primeiros passos: aparece uma vez, avança e dá para pular
    expect(await screen.findByRole('heading', { name: 'Boas-vindas ao LUME' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Vamos lá' }))
    expect(await screen.findByRole('heading', { name: 'Lançar um gasto em segundos' })).toBeInTheDocument()
    expect(screen.getByText('“TV 1200 em 3x”')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Pular' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Lançar um gasto em segundos' })).not.toBeInTheDocument())
    expect(localStorage.getItem('lume.tour.v1')).toBe('done')
  })
})

describe('app configurado', () => {
  const setup = () =>
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ accent: 'roxo', colorMode: 'dark', displayName: 'Bia', onboardingCompleted: true }),
    )

  it('troca o modo no Perfil e aplica no documento', async () => {
    setup()
    renderAt('/perfil')
    fireEvent.click(await screen.findByRole('radio', { name: 'Claro' }))
    expect(document.documentElement.dataset.mode).toBe('light')
  })

  it('a ação rápida tem todas as ações habilitadas', async () => {
    setup()
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Ação rápida' }))
    expect(screen.getByRole('button', { name: /Criar meta/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Criar projeto/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Criar compromisso/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Registrar despesa/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Criar tarefa/ })).toBeEnabled()
  })

  it('adicionar nota pela ação rápida', async () => {
    setup()
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Ação rápida' }))
    fireEvent.click(screen.getByRole('button', { name: /Adicionar nota/ }))
    fireEvent.change(await screen.findByLabelText('Texto da nota'), { target: { value: 'Senha do wi-fi está na geladeira' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar nota' }))
    expect(JSON.parse(localStorage.getItem('lume.notes.v1')!)[0]).toMatchObject({ body: 'Senha do wi-fi está na geladeira' })
  })

  it('criar tarefa pela ação rápida: aparece no Meu Dia e pode ser concluída', async () => {
    setup()
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Ação rápida' }))
    fireEvent.click(screen.getByRole('button', { name: /Criar tarefa/ }))
    const input = screen.getByPlaceholderText(/Ligar para o banco/)
    fireEvent.change(input, { target: { value: 'Comprar pão 18h' } })
    fireEvent.submit(input.closest('form')!)
    const box = await screen.findByRole('checkbox', { name: 'Comprar pão' })
    expect(screen.getByText('18:00')).toBeInTheDocument()
    fireEvent.click(box)
    expect(screen.getByRole('checkbox', { name: 'Comprar pão' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText(/1 de 1/)).toBeInTheDocument()
  })

  it('criar compromisso pela ação rápida: aparece na Agenda e nos próximos do Início', async () => {
    setup()
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Ação rápida' }))
    fireEvent.click(screen.getByRole('button', { name: /Criar compromisso/ }))
    const input = screen.getByPlaceholderText(/Dentista sexta 15h/)
    fireEvent.change(input, { target: { value: 'Reunião amanhã 9h às 10h' } })
    expect(screen.getByText('09:00–10:00')).toBeInTheDocument()
    fireEvent.submit(input.closest('form')!)
    expect(JSON.parse(localStorage.getItem('lume.events.v1')!)[0]).toMatchObject({ title: 'Reunião', kind: 'meeting', startTime: '09:00', endTime: '10:00' })
    expect(await screen.findByRole('button', { name: /Reunião/ })).toBeInTheDocument()
  })

  it('meta financeira pela ação rápida: aporte, progresso, plano e Início', async () => {
    setup()
    const memory = renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Ação rápida' }))
    fireEvent.click(screen.getByRole('button', { name: /Criar meta/ }))
    fireEvent.change(await screen.findByLabelText('Meta'), { target: { value: 'Notebook novo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Compra' }))
    fireEvent.change(screen.getByLabelText(/Quanto quer juntar/), { target: { value: '5.000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Em 1 ano' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar meta' }))

    expect(await screen.findByRole('heading', { name: 'Notebook novo' })).toBeInTheDocument()
    expect(memory.state.location.pathname).toMatch(/^\/metas\/.+/)
    // 12 meses até o prazo: R$ 5.000 / 12 = 416,67 (arredonda para cima)
    expect(screen.getByText('R$ 416,67')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText(/Valor, ex/), { target: { value: '1.000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar aporte' }))
    expect(await screen.findByText('R$ 1.000,00 de R$ 5.000,00')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progresso de Notebook novo' })).toHaveAttribute('aria-valuenow', '20')

    fireEvent.change(screen.getByPlaceholderText('Se eu guardar…'), { target: { value: '500' } })
    expect(screen.getByText(/Em 8 meses você chega lá/)).toBeInTheDocument()

    fireEvent.click(screen.getAllByRole('link', { name: 'Início' })[0])
    expect(await screen.findByText('Metas em andamento')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Notebook novo/ })).toBeInTheDocument()
  })

  it('projeto com tarefas: criar, adicionar tarefa e concluir', async () => {
    setup()
    renderAt('/metas?ver=projetos')
    fireEvent.click(await screen.findByRole('button', { name: 'Novo projeto' }))
    fireEvent.change(await screen.findByLabelText('Projeto'), { target: { value: 'Reforma do quarto' } })
    fireEvent.change(screen.getByLabelText('Orçamento (opcional)'), { target: { value: '2.500,00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar projeto' }))
    expect(await screen.findByRole('heading', { name: 'Reforma do quarto' })).toBeInTheDocument()
    expect(screen.getByText(/Orçamento R\$ 2\.500,00/)).toBeInTheDocument()

    const input = screen.getByPlaceholderText(/Ligar para o banco/)
    fireEvent.change(input, { target: { value: 'Comprar tinta' } })
    fireEvent.submit(input.closest('form')!)
    const box = await screen.findByRole('checkbox', { name: 'Comprar tinta' })
    expect(JSON.parse(localStorage.getItem('lume.tasks.v1')!).find((t: { title: string }) => t.title === 'Comprar tinta').projectId).toBeTruthy()
    fireEvent.click(box)
    expect(screen.getByRole('progressbar', { name: 'Progresso de Reforma do quarto' })).toHaveAttribute('aria-valuenow', '100')
  })

  it('agenda: novo compromisso pelo formulário e visão da semana', async () => {
    setup()
    renderAt('/agenda')
    fireEvent.click(await screen.findByRole('button', { name: 'Novo' }))
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'Aniversário da Ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Data importante' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar compromisso' }))
    expect(JSON.parse(localStorage.getItem('lume.events.v1')!)[0]).toMatchObject({ kind: 'important_date', startTime: null, recurrence: expect.stringMatching(/^FREQ=YEARLY/) })
    expect(await screen.findAllByRole('button', { name: /Aniversário da Ana/ })).not.toHaveLength(0)
    fireEvent.click(screen.getByRole('tab', { name: 'Semana' }))
    expect(screen.getByRole('region', { name: 'Semana' })).toBeInTheDocument()
  })

  it('lançamento rápido no Início salva a despesa e atualiza o saldo', async () => {
    setup()
    renderAt('/')
    const input = (await screen.findAllByPlaceholderText(/Mc Donalds/))[0]
    fireEvent.change(input, { target: { value: 'Mc Donalds - 80 reais' } })
    fireEvent.submit(input.closest('form')!)
    const saved = JSON.parse(localStorage.getItem(TX_STORAGE_KEY)!)
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ amountCents: 8000, type: 'expense', category: 'Alimentação' })
    expect(await screen.findByText(/-R\$\s*80,00/)).toBeInTheDocument()
  })

  it('editar um lançamento corrige a categoria e o LUME aprende', async () => {
    setup()
    renderAt('/financas')
    const input = (await screen.findAllByPlaceholderText(/Mc Donalds/))[0]
    fireEvent.change(input, { target: { value: 'Padaria Sol 15' } })
    fireEvent.submit(input.closest('form')!)

    fireEvent.click(await screen.findByRole('button', { name: /Padaria Sol/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Lazer' }))
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '17,50' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(JSON.parse(localStorage.getItem(TX_STORAGE_KEY)!)[0]).toMatchObject({ amountCents: 1750, category: 'Lazer' })
    expect(JSON.parse(localStorage.getItem('lume.category-rules.v1')!)).toEqual({ 'padaria sol': 'Lazer' })

    fireEvent.change(input, { target: { value: 'padaria sol 9' } })
    expect(await screen.findByRole('combobox', { name: 'Categoria' })).toHaveValue('Lazer')
  })

  it('sino mostra os avisos e as preferências salvam neste aparelho', async () => {
    setup()
    settingsStore.reset()
    tasksStore.reset()
    const y = new Date(Date.now() - 86_400_000)
    tasksStore.add({ title: 'Renovar documento', dueOn: `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}` })
    const memory = renderAt('/')
    fireEvent.click((await screen.findAllByRole('button', { name: /^Notificações: \d+ nova/ }, { timeout: 4000 }))[0])
    expect((await screen.findAllByText(/tarefas? atrasadas?/))[0]).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('link', { name: /Preferências de avisos/ })[0])
    await waitFor(() => expect(memory.state.location.pathname).toBe('/perfil/notificacoes'))
    // já visto: o ponto some
    expect(screen.getAllByRole('button', { name: 'Notificações' })[0]).toBeInTheDocument()

    const tasks = await screen.findByRole('switch', { name: 'Tarefas com horário' })
    expect(tasks).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(tasks)
    expect(tasks).toHaveAttribute('aria-checked', 'false')
    fireEvent.change(screen.getAllByLabelText('Avisar')[0], { target: { value: '3' } })
    expect(JSON.parse(localStorage.getItem('lume.notification-settings.v1')!)).toMatchObject({ tasks: { on: false }, bills: { daysBefore: 3 } })
    // sem conta: explica em vez de um botão que não funciona
    expect(screen.queryByRole('button', { name: 'Ativar neste aparelho' })).not.toBeInTheDocument()
  })

  it('assistente: sugestão vira cartão e só salva ao confirmar', async () => {
    setup()
    renderAt('/assistente')
    fireEvent.click(await screen.findByRole('button', { name: 'Registre Mc Donalds - 80 reais' }))
    expect(await screen.findByText('Registrar despesa')).toBeInTheDocument()
    expect(localStorage.getItem(TX_STORAGE_KEY) ?? '[]').toBe('[]')
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(JSON.parse(localStorage.getItem(TX_STORAGE_KEY)!)[0]).toMatchObject({ amountCents: 8000 })
    expect(screen.getByRole('status')).toHaveTextContent('Despesa registrada')
    // pergunta aberta: avisa que a IA chega depois, sem inventar resposta
    fireEvent.change(screen.getByLabelText('Mensagem para o assistente'), { target: { value: 'Escreva um poema' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText(/Ainda não sei responder isso\. A conversa com IA chega/)).toBeInTheDocument()
  })

  it('bancos: extrato OFX entra na revisão e só vira lançamento ao aplicar; reimportar não duplica', async () => {
    setup()
    transactionsStore.reset() // outros testes deixaram lançamentos na memória
    renderAt('/financas/bancos')
    // sem conta: Open Finance explica; o OFX funciona
    expect(await screen.findByText('Conecte seus bancos com uma conta')).toBeInTheDocument()
    const ofx = '<OFX><BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKACCTFROM><BANKID>1<ACCTID>99<ACCTTYPE>CHECKING</BANKACCTFROM><BANKTRANLIST>' +
      '<STMTTRN><DTPOSTED>20261202<TRNAMT>-80.00<FITID>X1<MEMO>PAG*IFOOD</STMTTRN></BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>'
    const pick = () => fireEvent.change(screen.getByLabelText(/Escolher (outro )?arquivo/), { target: { files: [new File([ofx], 'extrato.ofx')] } })
    pick()
    expect(await screen.findByText('PAG*IFOOD')).toBeInTheDocument()
    expect(localStorage.getItem(TX_STORAGE_KEY) ?? '[]').toBe('[]')
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar sugestões (1)' }))
    expect(await screen.findByText(/Pronto: 1 importada/)).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(TX_STORAGE_KEY)!)).toMatchObject([{ amountCents: 8000, category: 'Alimentação', importKey: 'ofx:1:99:X1' }])
    pick()
    expect(await screen.findByText(/1 já está no LUME/)).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(TX_STORAGE_KEY)!)).toHaveLength(1)
  })

  it('não volta para a abertura depois do onboarding', async () => {
    setup()
    const memory = renderAt('/bem-vindo')
    await screen.findByRole('heading', { name: /Olá, Bia!/ })
    expect(memory.state.location.pathname).toBe('/')
  })
})
