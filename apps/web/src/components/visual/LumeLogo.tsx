import { InteractiveMark } from '@/components/brand/interactive-mark'
import { LumeMark } from '@/components/brand/lume-mark'

/**
 * Logotipo do LUME: símbolo (estrela partida) + "LUME" + ponto magenta, e o
 * slogan opcional. Tipografia própria da marca (Outfit, aberta e geométrica);
 * o restante da interface usa Inter.
 *
 * - stacked: símbolo acima do nome (abertura no celular)
 * - inline: símbolo à esquerda do nome (cabeçalho da prancha / computador)
 */
const sizes = {
  sm: { mark: 36, word: 'text-[1.75rem]', tag: 'text-sm' },
  md: { mark: 72, word: 'text-[3rem]', tag: 'text-lg' },
  lg: { mark: 120, word: 'text-[4.25rem]', tag: 'text-[1.4rem]' },
  xl: { mark: 168, word: 'text-[clamp(4.5rem,3rem+6vw,8.5rem)]', tag: 'text-[clamp(1.4rem,1rem+1.2vw,2.25rem)]' },
} as const

export function LumeLogo({
  size = 'lg',
  layout = 'stacked',
  tagline = true,
  interactive = false,
  className = '',
}: {
  size?: keyof typeof sizes
  layout?: 'stacked' | 'inline'
  tagline?: boolean
  interactive?: boolean
  className?: string
}) {
  const s = sizes[size]
  const mark = interactive ? <InteractiveMark size={s.mark} /> : <LumeMark size={s.mark} />
  const inline = layout === 'inline'
  return (
    <div className={`flex ${inline ? 'flex-row items-center gap-[0.35em]' : 'flex-col items-center'} ${s.word} ${className}`}>
      <div className={inline ? 'shrink-0' : 'mb-[0.05em]'}>{mark}</div>
      <div className={`flex flex-col ${inline ? 'items-start' : 'items-center'}`}>
        <span role="img" aria-label="LUME" className="inline-flex items-end font-logo font-normal leading-none tracking-[0.05em]">
          <span className="lume-text-mark">LUME</span>
          <span aria-hidden className="mb-[0.07em] ml-[0.06em] inline-block size-[0.14em] rounded-full bg-[var(--lume-magenta)] shadow-[0_0_0.25em_color-mix(in_oklab,var(--lume-magenta)_70%,transparent)]" />
        </span>
        {tagline ? (
          <p className={`mt-[0.55em] font-sans font-normal tracking-[0.005em] text-[color-mix(in_oklab,var(--lume-white)_82%,var(--lume-violet-light))] ${s.tag} ${inline ? '' : 'text-center'}`}>
            Sua vida, em <span className="lume-text-warm">harmonia.</span>
          </p>
        ) : null}
      </div>
    </div>
  )
}
