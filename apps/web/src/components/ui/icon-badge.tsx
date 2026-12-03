import type { LucideIcon } from 'lucide-react'

/** Ícone de linha no tom claro do tema, dentro de um quadrado arredondado escuro. */
export function IconBadge({ icon: Icon, size = 'md' }: { icon: LucideIcon; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'size-10 rounded-[0.8rem]' : 'size-14 rounded-[var(--lume-radius-md)]'
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center border border-line bg-surface-2 text-accent-2 ${box}`}>
      <Icon className={size === 'sm' ? 'size-5' : 'size-6'} strokeWidth={1.7} />
    </span>
  )
}
