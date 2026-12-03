import { useNavigate } from 'react-router'

import { useAuth } from '@/features/auth/use-auth'
import { WelcomeHero } from '@/features/welcome/welcome-hero'

/**
 * Abertura: idêntica à prancha (ver WelcomeHero).
 * Com contas ligadas (Supabase): "Começar" cria a conta e "Entrar" abre o login.
 * Sem: "Começar" vai direto para a configuração local.
 */
export function WelcomePage() {
  const navigate = useNavigate()
  const { enabled } = useAuth()
  return (
    <div className="min-h-dvh bg-[var(--lume-black-deep)]">
      <WelcomeHero
        onStart={() => navigate(enabled ? '/entrar?modo=criar' : '/configurar')}
        onLogin={enabled ? () => navigate('/entrar') : undefined}
      />
    </div>
  )
}
