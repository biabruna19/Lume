import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'

import { PreferencesProvider } from '@/features/preferences/preferences-context'
import { STORAGE_KEY } from '@/features/preferences/preferences-storage'

import { router } from './router'

function renderAt(path: string) {
  const memory = createMemoryRouter(router.routes, { initialEntries: [path] })
  render(
    <PreferencesProvider>
      <RouterProvider router={memory} />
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

  it('o botão de ação rápida abre a folha com ações ainda desabilitadas', async () => {
    setup()
    renderAt('/')
    fireEvent.click(await screen.findByRole('button', { name: 'Ação rápida' }))
    expect(screen.getByRole('button', { name: /Registrar despesa/ })).toBeDisabled()
  })

  it('não volta para a abertura depois do onboarding', async () => {
    setup()
    const memory = renderAt('/bem-vindo')
    await screen.findByRole('heading', { name: /Olá, Bia!/ })
    expect(memory.state.location.pathname).toBe('/')
  })
})
