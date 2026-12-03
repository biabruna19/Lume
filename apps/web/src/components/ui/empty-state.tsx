import type { LucideIcon } from 'lucide-react'

import { LumeSurface } from '@/components/visual/LumeSurface'

import { IconBadge } from './icon-badge'

/**
 * Estado vazio honesto, no formato das linhas da prancha: diz o que vai
 * aparecer ali, sem dados de exemplo. `stage` indica quando o recurso entra.
 */
export function EmptyState({ icon, title, description, stage }: { icon: LucideIcon; title: string; description: string; stage?: string }) {
  return (
    <LumeSurface radius="md" className="flex items-start gap-3.5 px-4 py-3.5">
      <IconBadge icon={icon} size="sm" />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-lume-card font-medium">{title}</p>
        <p className="text-lume-body text-fg-2">{description}</p>
        {stage ? <p className="pt-1 text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-accent-2">{stage}</p> : null}
      </div>
    </LumeSurface>
  )
}
