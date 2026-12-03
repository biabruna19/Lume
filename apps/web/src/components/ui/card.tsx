import type { HTMLAttributes } from 'react'

/** Card escuro liso (grafite), como na prancha. */
export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-[1.15rem] border border-line bg-surface p-4 ${className}`} {...rest} />
}
