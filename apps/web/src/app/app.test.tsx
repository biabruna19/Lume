import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'

import { TX_STORAGE_KEY } from '@/features/finance/transactions-store'
import { AuthProvider } from '@/features/auth/auth-context'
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

  it('a ação rápida registra despesa; o que ainda não existe fica desabilitado', async () => {
    setup()
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Ação rápida' }))
    expect(screen.getByRole('button', { name: /Criar meta/ })).toBeDisabled()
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
    expect(await screen.findByRole('button', { name: 'Abrir Reunião' })).toBeInTheDocument()
  })

  it('agenda: novo compromisso pelo formulário e visão da semana', async () => {
    setup()
    renderAt('/agenda')
    fireEvent.click(await screen.findByRole('button', { name: 'Novo' }))
    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'Aniversário da Ana' } })
    fireEvent.click(screen.getByRole('button', { name: 'Data importante' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar compromisso' }))
    expect(JSON.parse(localStorage.getItem('lume.events.v1')!)[0]).toMatchObject({ kind: 'important_date', startTime: null, recurrence: expect.stringMatching(/^FREQ=YEARLY/) })
    expect(await screen.findAllByRole('button', { name: 'Abrir Aniversário da Ana' })).not.toHaveLength(0)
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

    fireEvent.click(await screen.findByRole('button', { name: /Editar Padaria Sol/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Lazer' }))
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '17,50' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }))

    expect(JSON.parse(localStorage.getItem(TX_STORAGE_KEY)!)[0]).toMatchObject({ amountCents: 1750, category: 'Lazer' })
    expect(JSON.parse(localStorage.getItem('lume.category-rules.v1')!)).toEqual({ 'padaria sol': 'Lazer' })

    fireEvent.change(input, { target: { value: 'padaria sol 9' } })
    expect(await screen.findByRole('combobox', { name: 'Categoria' })).toHaveValue('Lazer')
  })

  it('não volta para a abertura depois do onboarding', async () => {
    setup()
    const memory = renderAt('/bem-vindo')
    await screen.findByRole('heading', { name: /Olá, Bia!/ })
    expect(memory.state.location.pathname).toBe('/')
  })
})
