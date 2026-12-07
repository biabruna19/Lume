import { CalendarDays, ListChecks, Repeat, Sparkles, Target, Wallet } from 'lucide-react'
import { useState } from 'react'

import { LumeBackground } from '@/components/visual/LumeBackground'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeLogo } from '@/components/visual/LumeLogo'

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties

const features = [
  [CalendarDays, 'Planejamento'],
  [Target, 'Metas'],
  [ListChecks, 'Tarefas'],
  [Repeat, 'Hábitos'],
  [Wallet, 'Finanças'],
  [Sparkles, 'Assistente IA'],
] as const

/**
 * Abertura do LUME, reproduzindo a prancha.
 * Celular (retrato): posições medidas na referência, em fração da altura da tela:
 * estrela em 20%, "LUME" em ~36%, slogan em ~45%, borda da onda entre 62% e 72%,
 * botão "Começar" de 79% a 86% (72% da largura) e "Entrar" em ~91%.
 * Computador (paisagem): composição do topo da prancha (logo em linha + descrição).
 */
/** `onLogin` ausente: o app ainda não está ligado a um servidor de contas, e "Entrar" explica isso. */
export function WelcomeHero({ onStart, onLogin }: { onStart: () => void; onLogin?: () => void }) {
  const [loginNotice, setLoginNotice] = useState(false)
  const notice = loginNotice ? (
    <p role="status" className="animate-fade-in text-center text-lume-aux text-[var(--lume-text-2)] lg:text-left">
      O login fica disponível quando o LUME estiver ligado ao servidor de contas. Por enquanto, toque em <b className="text-white">Começar</b>.
    </p>
  ) : null
  const toggle = () => (onLogin ? onLogin() : setLoginNotice((v) => !v))

  return (
    <section className="lume-on-dark relative isolate min-h-[100svh] select-none overflow-hidden font-sans text-white" aria-label="Abertura">
      <LumeBackground variant="hero" />

      {/* retrato: celular e tablet em pé */}
      <div className="landscape:hidden">
        <div className="animate-rise absolute inset-x-0 top-[19.8svh] flex justify-center" style={delay(0)}>
          <LumeLogo size="lg" interactive className="md:text-[5.5rem]" />
        </div>
        <div className="animate-rise absolute inset-x-0 top-[78.5svh] flex flex-col items-center" style={delay(280)}>
          {notice ? <div className="absolute -top-14 inset-x-6">{notice}</div> : null}
          <LumeButton variant="hero" className="w-[77%] max-w-[24rem]" onClick={onStart}>Começar</LumeButton>
          <LumeButton variant="heroLink" className="mt-[calc(5.3svh-1.4rem)]" aria-expanded={loginNotice} onClick={toggle}>Entrar</LumeButton>
        </div>
      </div>

      {/* paisagem: computador e tablet deitado */}
      <div className="relative z-10 mx-auto grid min-h-[100svh] w-full max-w-[1320px] items-center gap-12 px-[6vw] py-16 portrait:hidden lg:grid-cols-[1.35fr_1fr]">
        <div className="animate-rise pl-[4vw] lg:-mt-[6svh]" style={delay(0)}>
          <LumeLogo size="xl" layout="inline" interactive />
          <div className="mt-12 flex flex-wrap items-center gap-3 pl-[0.2em]">
            <LumeButton className="w-56" onClick={onStart}>Começar</LumeButton>
            <LumeButton variant="heroLink" aria-expanded={loginNotice} onClick={toggle}>Entrar</LumeButton>
            {notice ? <div className="basis-full">{notice}</div> : null}
          </div>
        </div>
        <div className="animate-rise hidden max-w-md border-l border-[var(--lume-border-strong)] pl-12 lg:-mt-[6svh] lg:block" style={delay(200)}>
          <p className="text-[clamp(1.25rem,0.9rem+0.8vw,1.7rem)] font-light leading-snug text-[color-mix(in_oklab,var(--lume-violet-light)_75%,white)]">
            Um assistente pessoal completo para organizar sua vida, planejar seus sonhos e cuidar do seu dinheiro.
          </p>
          <ul className="mt-8 grid grid-cols-2 gap-3" aria-label="Recursos">
            {features.map(([Icon, label]) => (
              <li key={label} className="flex items-center gap-3 rounded-full border border-[var(--lume-border-strong)] bg-[color-mix(in_oklab,var(--lume-black-2)_80%,transparent)] px-4 py-2.5 text-lume-body backdrop-blur-sm">
                <Icon className="size-5 text-[var(--lume-violet)]" strokeWidth={1.8} aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
