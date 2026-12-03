import { useNavigate } from 'react-router'

import { WelcomeHero } from '@/features/welcome/welcome-hero'

/** Abertura: idêntica à prancha (ver WelcomeHero). "Entrar" explica que o login chega na Etapa 2. */
export function WelcomePage() {
  const navigate = useNavigate()
  return (
    <div className="min-h-dvh bg-[var(--lume-black-deep)]">
      <WelcomeHero onStart={() => navigate('/configurar')} />
    </div>
  )
}
