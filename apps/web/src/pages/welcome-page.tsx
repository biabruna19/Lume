import { useNavigate } from 'react-router'

import { BrandBackdrop } from '@/components/brand/brand-backdrop'
import { InteractiveMark } from '@/components/brand/interactive-mark'
import { LumeTagline, LumeWordmark } from '@/components/brand/lume-wordmark'
import { Button } from '@/components/ui/button'

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties

/**
 * Abertura (prancha, tela 1): fios de seda animados, logo vivo e entrada em cascata.
 * O "Entrar" da prancha depende de contas (Supabase Auth) e chega na Etapa 2.
 */
export function WelcomePage() {
  const navigate = useNavigate()
  return (
    <div className="relative flex min-h-dvh select-none flex-col overflow-hidden bg-bg pt-safe">
      <BrandBackdrop />
      <div className="relative flex flex-1 flex-col items-center justify-center gap-5 px-6">
        <div className="animate-rise" style={delay(0)}>
          <InteractiveMark size={136} />
        </div>
        <div className="animate-rise" style={delay(180)}>
          <LumeWordmark className="text-[4.25rem]" />
        </div>
        <div className="animate-rise" style={delay(320)}>
          <LumeTagline className="text-xl" />
        </div>
      </div>
      <div
        className="animate-rise relative mx-auto w-full max-w-sm space-y-4 px-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))]"
        style={delay(520)}>
        <p className="text-center text-sm tracking-wide text-fg-2">Planeje. Organize. Realize.</p>
        <Button onClick={() => navigate('/configurar')}>Começar</Button>
      </div>
    </div>
  )
}
