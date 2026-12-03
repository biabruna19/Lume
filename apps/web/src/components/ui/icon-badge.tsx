import type { LucideIcon } from 'lucide-react'

/** Ícone de linha num quadrado com gradiente suave do tema. */
export function IconBadge({ icon: Icon, size = 'md' }: { icon: LucideIcon; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'size-10 rounded-xl' : 'size-12 rounded-2xl'
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center text-accent-2 ring-1 ring-accent-line ${box}`}
      style={{ background: 'linear-gradient(140deg, color-mix(in oklab, var(--accent) 28%, transparent), color-mix(in oklab, var(--accent-3) 14%, transparent))' }}>
      <Icon className={size === 'sm' ? 'size-5' : 'size-6'} strokeWidth={1.8} />
    </span>
  )
}
