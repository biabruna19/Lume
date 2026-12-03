import type { LucideIcon } from 'lucide-react'

import { IconBadge } from './icon-badge'

/**
 * Estado vazio honesto: diz o que vai aparecer ali, sem dados de exemplo.
 * `stage` indica quando o recurso entra, enquanto não estiver implementado.
 */
export function EmptyState({
  icon,
  title,
  description,
  stage,
}: {
  icon: LucideIcon
  title: string
  description: string
  stage?: string
}) {
  return (
    <div className="flex items-start gap-4 rounded-card border border-dashed border-line-strong p-4">
      <IconBadge icon={icon} size="sm" />
      <div className="min-w-0 space-y-1">
        <p className="font-display font-medium">{title}</p>
        <p className="text-sm text-fg-2">{description}</p>
        {stage ? <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-accent">{stage}</p> : null}
      </div>
    </div>
  )
}
