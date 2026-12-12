import { useEffect, useRef, type ReactNode } from 'react'

import { LumeGlow } from './LumeGlow'
import { LumeWaves } from './LumeWaves'

/**
 * Fundo da identidade: preto profundo + brilhos + ondas SVG.
 *
 * - "hero": abertura/marca. No celular (retrato) a onda ocupa a metade de
 *   baixo; em telas largas (paisagem) ela desce pela lateral esquerda e corre
 *   pela base, como na prancha.
 * - "ambient": telas com conteúdo. Só uma dobra discreta na base e luz lateral,
 *   para não competir com textos e controles.
 *
 * Decorativo (aria-hidden). O ponteiro gera um leve parallax entre as camadas.
 */
export function LumeBackground({ variant = 'hero', fixed = false, children }: { variant?: 'hero' | 'ambient'; fixed?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--lume-px', ((e.clientX / innerWidth) * 2 - 1).toFixed(3))
        el.style.setProperty('--lume-py', ((e.clientY / innerHeight) * 2 - 1).toFixed(3))
      })
    }
    addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('pointermove', onMove)
    }
  }, [])

  return (
    <div ref={ref} aria-hidden className={`pointer-events-none ${fixed ? 'fixed [transform:translateZ(0)]' : 'absolute'} inset-0 -z-0 overflow-hidden ${variant === 'hero' ? 'bg-[var(--lume-black-deep)]' : 'bg-[var(--lume-black)]'}`}>
      {variant === 'hero' ? (
        <>
          {/* retrato (celular, tablet em pé) */}
          <div className="landscape:hidden">
            <LumeWaves scene="portrait" className="absolute inset-x-0 bottom-0 h-[28%]" waveClass="h-[56px]" />
          </div>
          {/* paisagem (computador, tablet deitado) */}
          <div className="portrait:hidden">
            <LumeGlow color="purple" intensity={0.25} still className="-left-[10%] top-[5%] h-[70%] w-[35%]" />
            <LumeGlow color="magenta" intensity={0.12} still className="left-[25%] bottom-[-10%] h-[45%] w-[45%]" />
            <LumeWaves scene="landscape" className="absolute inset-x-0 bottom-0 h-[20%]" waveClass="h-[86px]" />
          </div>
        </>
      ) : (
        <>
          <LumeGlow color="violet" intensity={0.1} still className="-right-1/3 -top-[15%] h-[45%] w-[90%]" />
          <LumeWaves scene="ambient" className="absolute inset-x-0 bottom-0" waveClass="h-[96px]" />
        </>
      )}
      {children}
    </div>
  )
}
