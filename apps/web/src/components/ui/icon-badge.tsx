import type { LucideIcon } from 'lucide-react'

/** Ícone de linha num quadrado suave na cor do tema (atalhos, listas). */
export function IconBadge({ icon: Icon, size = 'md' }: { icon: LucideIcon; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'size-10 rounded-xl' : 'size-12 rounded-2xl'
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center bg-accent-soft text-accent ${box}`}>
      <Icon className={size === 'sm' ? 'size-5' : 'size-6'} strokeWidth={1.8} />
    </span>
  )
}
