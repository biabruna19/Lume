import type { HTMLAttributes } from 'react'

/**
 * Superfície padrão (cartões, linhas de lista, painéis).
 * - plain: preto-grafite discreto (padrão; a maioria dos cartões)
 * - raised: um tom acima, para destacar dentro de um painel
 * - feature: gradiente de destaque (saldo) — usar com moderação
 * - event: violeta (próximos eventos)
 */
const looks = {
  plain: 'bg-[var(--lume-surface)] border border-[var(--lume-border)] shadow-[var(--lume-shadow-card)]',
  raised: 'bg-[var(--lume-surface-raised)] border border-[var(--lume-border)]',
  feature: 'lume-grad-feature text-white ring-1 ring-white/10 shadow-[var(--lume-shadow-glow)]',
  event: 'lume-grad-event text-white ring-1 ring-white/10',
} as const

export function LumeSurface({ look = 'plain', radius = 'lg', className = '', ...rest }: HTMLAttributes<HTMLDivElement> & { look?: keyof typeof looks; radius?: 'md' | 'lg' }) {
  const r = radius === 'md' ? 'rounded-[var(--lume-radius-md)]' : 'rounded-[var(--lume-radius-lg)]'
  return <div className={`${looks[look]} ${r} ${className}`} {...rest} />
}
