import { useEffect, useRef, useState } from 'react'

import { LumeMark } from './lume-mark'

/**
 * Logo "vivo" da abertura: flutua, o halo respira, inclina em 3D seguindo o
 * dedo/mouse e solta faíscas quando tocado.
 */
export function InteractiveMark({ size = 132 }: { size?: number }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [bursts, setBursts] = useState<number[]>([])
  const [spin, setSpin] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        const nx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth
        const ny = (e.clientY - (r.top + r.height / 2)) / window.innerHeight
        el.style.setProperty('--rx', `${(-ny * 26).toFixed(2)}deg`)
        el.style.setProperty('--ry', `${(nx * 26).toFixed(2)}deg`)
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  const burst = () => {
    const id = Date.now()
    setBursts((b) => [...b, id])
    setSpin((s) => s + 90)
    setTimeout(() => setBursts((b) => b.filter((x) => x !== id)), 900)
  }

  return (
    <button
      ref={ref}
      type="button"
      onClick={burst}
      aria-label="LUME"
      className="relative grid place-items-center outline-none [perspective:600px]"
      style={{ width: size, height: size }}>
      {/* halo */}
      <span
        aria-hidden
        className="animate-pulse-glow absolute inset-[-30%] rounded-full blur-2xl"
        style={{
          background:
            'radial-gradient(circle at 42% 40%, rgba(243,140,152,0.22), transparent 45%), radial-gradient(circle at 60% 62%, rgba(154,47,234,0.26), transparent 50%)',
        }}
      />
      <span className="animate-float block">
        <span
          className="block transition-transform duration-500 ease-out [transform-style:preserve-3d]"
          style={{ transform: `rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)) rotate(${spin}deg)` }}>
          <LumeMark size={size} className="drop-shadow-[0_0_14px_rgba(228,88,127,0.28)]" />
        </span>
      </span>
      {bursts.map((id) => (
        <span key={id} aria-hidden className="pointer-events-none absolute inset-0">
          {Array.from({ length: 10 }, (_, i) => (
            <span
              key={i}
              className="absolute left-1/2 top-1/2 size-3"
              style={
                {
                  '--r': `${i * 36 + 8}deg`,
                  '--dist': `${size * (0.62 + (i % 3) * 0.12)}px`,
                  animation: 'lume-spark 850ms cubic-bezier(0.15, 0.7, 0.3, 1) forwards',
                } as React.CSSProperties
              }>
              <svg viewBox="0 0 10 10" className="size-full">
                <path d="M5 0 Q5.6 4.4 10 5 Q5.6 5.6 5 10 Q4.4 5.6 0 5 Q4.4 4.4 5 0Z" fill={i % 2 ? '#FF9A7A' : '#B57BFF'} />
              </svg>
            </span>
          ))}
        </span>
      ))}
    </button>
  )
}
