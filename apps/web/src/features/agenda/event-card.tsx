import { CalendarHeart, type LucideIcon } from 'lucide-react'

import { LumeSurface } from '@/components/visual/LumeSurface'

/** Cartão violeta "Próximos eventos" (prancha). Sem eventos, mostra o estado vazio real. */
export function EventCard({ title = 'Próximos eventos', subtitle, icon: Icon = CalendarHeart }: { title?: string; subtitle: string; icon?: LucideIcon }) {
  return (
    <LumeSurface look="event" className="flex items-center gap-4 px-4 py-3.5">
      <Icon className="size-7 shrink-0 text-[color-mix(in_oklab,var(--accent-2)_70%,white)]" strokeWidth={1.6} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-lume-aux font-medium uppercase tracking-[0.08em] text-white/65">{title}</p>
        <p className="truncate text-lume-card font-medium">{subtitle}</p>
      </div>
    </LumeSurface>
  )
}
