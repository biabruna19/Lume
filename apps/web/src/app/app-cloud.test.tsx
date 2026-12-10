import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '@/features/auth/auth-context'
import { PreferencesProvider } from '@/features/preferences/preferences-context'
import { STORAGE_KEY } from '@/features/preferences/preferences-storage'

// Supabase simulado: sem sessão; o login devolve o erro de credenciais.
const { signInWithPassword, verifyOtp } = vi.hoisted(() => ({
  signInWithPassword: vi.fn(async () => ({ data: { session: null }, error: { code: 'invalid_credentials', message: 'x', status: 400 } })),
  verifyOtp: vi.fn(async () => ({ data: { session: null }, error: { code: 'otp_expired', message: 'x', status: 403 } })),
}))
vi.mock('@/lib/supabase', () => ({
  cloudEnabled: true,
  storedSession: () => null,
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithPassword,
      verifyOtp,
    },
  },
}))

const { router } = await import('./router')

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

describe('com contas (Supabase) ligadas', () => {
  it('link do e-mail aponta para o LUME: confirma o código e avisa quando expirou', async () => {
    renderAt('/confirmar?token_hash=abc123def456&type=recovery')
    expect(await screen.findByRole('alert')).toHaveTextContent('expirou')
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'abc123def456', type: 'recovery' })
    expect(screen.getByRole('button', { name: 'Pedir um novo link' })).toBeInTheDocument()
  })

  it('link do e-mail sem código válido não chama o servidor', async () => {
    verifyOtp.mockClear()
    renderAt('/confirmar?type=email')
    expect(await screen.findByRole('alert')).toHaveTextContent('expirou')
    expect(verifyOtp).not.toHaveBeenCalled()
  })

  it('sem sessão, mesmo com o aparelho configurado, pede para entrar', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ accent: 'roxo', colorMode: 'dark', displayName: 'Bia', onboardingCompleted: true }))
    const memory = renderAt('/financas')
    await screen.findAllByRole('button', { name: 'Começar' })
    expect(memory.state.location.pathname).toBe('/bem-vindo')
  })

  it('"Começar" abre o cadastro e "Entrar" o login', async () => {
    const memory = renderAt('/bem-vindo')
    fireEvent.click((await screen.findAllByRole('button', { name: 'Começar' }))[0])
    expect(await screen.findByRole('heading', { name: 'Criar conta' })).toBeInTheDocument()
    expect(memory.state.location.search).toBe('?modo=criar')
  })

  it('configuração inicial exige conta', async () => {
    const memory = renderAt('/configurar')
    await screen.findByRole('heading', { name: 'Criar conta' })
    expect(memory.state.location.pathname).toBe('/entrar')
  })

  it('senha errada mostra a mensagem em português', async () => {
    renderAt('/entrar')
    fireEvent.change(await screen.findByLabelText('E-mail'), { target: { value: 'a@b.com' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'errada' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
    await waitFor(() => expect(signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.com', password: 'errada' }))
  })
})

describe('Continuar com o Google', () => {
  it('enquanto não estiver ativado no Supabase, avisa em vez de abrir uma página de erro', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://exemplo.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'anon')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ external: { google: false, email: true } }))))
    renderAt('/entrar')
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar com o Google' }))
    expect(await screen.findByRole('status')).toHaveTextContent('ainda não está ativado')
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
})
