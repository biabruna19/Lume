import type { LucideIcon } from 'lucide-react'

/** Ícone de linha na cor do tema dentro de um quadrado arredondado escuro. */
export function IconBadge({ icon: Icon, size = 'md' }: { icon: LucideIcon; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'size-10 rounded-xl' : 'size-14 rounded-[1.1rem]'
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center bg-surface-2 text-accent-2 ${box}`}>
      <Icon className={size === 'sm' ? 'size-5' : 'size-7'} strokeWidth={1.8} />
    </span>
  )
}
