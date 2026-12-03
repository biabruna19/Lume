import { useNavigate } from 'react-router'

import { BrandBackdrop } from '@/components/brand/brand-backdrop'
import { LumeMark } from '@/components/brand/lume-mark'
import { LumeTagline, LumeWordmark } from '@/components/brand/lume-wordmark'
import { Button } from '@/components/ui/button'

/**
 * Abertura (1ª tela da prancha). O "Entrar" da prancha depende de contas
 * (Supabase Auth, Etapa 2) e por isso ainda não aparece.
 */
export function WelcomePage() {
  const navigate = useNavigate()
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden pt-safe">
      <BrandBackdrop />
      <div className="relative flex flex-1 flex-col items-center justify-center gap-4 px-6">
        <LumeMark size={120} />
        <LumeWordmark className="text-[4rem]" />
        <LumeTagline className="text-xl" />
      </div>
      <div className="relative mx-auto w-full max-w-sm space-y-3 px-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        <Button onClick={() => navigate('/configurar')}>Começar</Button>
      </div>
    </div>
  )
}
