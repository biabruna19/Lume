import { useState } from 'react'
import { useNavigate } from 'react-router'

import { BrandBackdrop } from '@/components/brand/brand-backdrop'
import { InteractiveMark } from '@/components/brand/interactive-mark'
import { LumeTagline, LumeWordmark } from '@/components/brand/lume-wordmark'
import { Button } from '@/components/ui/button'

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties

/**
 * Abertura, reproduzindo a prancha: marca no terço superior, superfície de
 * onda animada na metade de baixo, "Começar" e "Entrar".
 */
export function WelcomePage() {
  const navigate = useNavigate()
  const [loginNotice, setLoginNotice] = useState(false)

  return (
    <div className="relative flex min-h-dvh select-none flex-col overflow-hidden bg-bg pt-safe">
      <BrandBackdrop />

      <div className="relative flex flex-col items-center px-6 pt-[11dvh]">
        <div className="animate-rise" style={delay(0)}>
          <InteractiveMark size={128} />
        </div>
        <div className="animate-rise mt-2" style={delay(160)}>
          <LumeWordmark className="text-[4.5rem]" />
        </div>
        <div className="animate-rise mt-4" style={delay(300)}>
          <LumeTagline className="text-[1.6rem]" />
        </div>
      </div>

      <div className="flex-1" />

      <div
        className="animate-rise relative mx-auto flex w-full max-w-sm flex-col items-center gap-3 px-[11%] pb-[calc(1.75rem+env(safe-area-inset-bottom))]"
        style={delay(480)}>
        <Button onClick={() => navigate('/configurar')}>Começar</Button>
        {/*
          Login com conta existente depende do Supabase Auth (Etapa 2).
          Até lá, "Entrar" explica isso em vez de simular um login.
        */}
        <button
          type="button"
          onClick={() => setLoginNotice((v) => !v)}
          aria-expanded={loginNotice}
          className="text-accent-gradient min-h-11 px-4 text-[0.95rem] font-medium">
          Entrar
        </button>
        {loginNotice ? (
          <p role="status" className="animate-fade-in -mt-2 text-center text-sm text-fg-2">
            O login com conta chega na próxima etapa. Por enquanto, toque em <b className="text-fg">Começar</b>.
          </p>
        ) : null}
      </div>
    </div>
  )
}
