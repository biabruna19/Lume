import type { LucideIcon } from 'lucide-react'

import { IconBadge } from './icon-badge'

/**
 * Estado vazio honesto, no formato das linhas da prancha: diz o que vai
 * aparecer ali, sem dados de exemplo. `stage` indica quando o recurso entra.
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
    <div className="flex items-start gap-3.5 rounded-[1.15rem] bg-surface p-4">
      <IconBadge icon={icon} size="sm" />
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-fg-2">{description}</p>
        {stage ? <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-accent-2">{stage}</p> : null}
      </div>
    </div>
  )
}
