import type { HTMLAttributes } from 'react'

/** Card com borda em gradiente sutil do tema (dá "vida" sem pesar). */
export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`border-glow rounded-card p-4 ${className}`} {...rest} />
}
