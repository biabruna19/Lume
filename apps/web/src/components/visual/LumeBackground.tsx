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
    <div ref={ref} aria-hidden className={`pointer-events-none ${fixed ? 'fixed' : 'absolute'} inset-0 -z-0 overflow-hidden bg-[var(--lume-black)]`}>
      {variant === 'hero' ? (
        <>
          {/* retrato (celular, tablet em pé) */}
          <div className="landscape:hidden">
            <LumeGlow color="purple" intensity={0.22} className="-left-1/3 bottom-[4%] h-[40%] w-[120%]" />
            <LumeWaves scene="portrait" className="absolute inset-x-0 bottom-0 h-[50%] w-full" />
          </div>
          {/* paisagem (computador, tablet deitado) */}
          <div className="portrait:hidden">
            <LumeGlow color="purple" intensity={0.25} className="-left-[10%] top-[5%] h-[70%] w-[35%]" />
            <LumeGlow color="magenta" intensity={0.12} className="left-[25%] bottom-[-10%] h-[45%] w-[45%]" style={{ animationDelay: '-5s' }} />
            <LumeWaves scene="landscape" className="absolute inset-0 size-full" />
          </div>
        </>
      ) : (
        <>
          <LumeGlow color="violet" intensity={0.1} className="-right-1/3 -top-[15%] h-[45%] w-[90%]" />
          <LumeWaves scene="ambient" className="absolute inset-x-0 bottom-0 h-[min(38%,26rem)] w-full" />
        </>
      )}
      {children}
    </div>
  )
}
