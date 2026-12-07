import type { CSSProperties } from 'react'

const colors = {
  purple: 'var(--lume-purple)',
  violet: 'var(--lume-violet)',
  magenta: 'var(--lume-magenta)',
  coral: 'var(--lume-coral)',
} as const

/**
 * Brilho difuso (luz ambiente). Posição e tamanho vêm por className
 * (ex.: "left-[-20%] top-[10%] size-[60vmax]"); respira devagar.
 */
export function LumeGlow({
  color = 'purple',
  intensity = 0.35,
  className = '',
  style,
  still = false,
}: {
  color?: keyof typeof colors
  intensity?: number
  className?: string
  style?: CSSProperties
  /** Sem a respiração (fundos que ficam atrás de conteúdo rolando). */
  still?: boolean
}) {
  return (
    <span
      aria-hidden
      className={`${still ? '' : 'lume-anim-glow '}pointer-events-none absolute rounded-full blur-3xl ${className}`}
      style={{
        background: `radial-gradient(closest-side, color-mix(in oklab, ${colors[color]} ${Math.round(intensity * 100)}%, transparent), transparent)`,
        ...style,
      }}
    />
  )
}
