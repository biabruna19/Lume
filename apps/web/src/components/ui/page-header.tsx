import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { NotificationsButton } from '@/components/layout/notifications-button'

/** Cabeçalho das telas (prancha): título à esquerda, sino à direita. */
export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 pt-5 lg:pt-2">
      <div className="min-w-0">
        <h1 className="text-lume-title font-semibold tracking-[-0.01em]">{title}</h1>
        {subtitle ? <p className="mt-1 text-lume-body text-fg-2">{subtitle}</p> : null}
      </div>
      {action ?? <NotificationsButton />}
    </header>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-lume-section font-semibold">{children}</h2>
      {action}
    </div>
  )
}

/** Link "Ver tudo >" das seções. */
export function SeeAll({ to, label = 'Ver tudo' }: { to: string; label?: string }) {
  return (
    <Link to={to} className="inline-flex min-h-9 items-center gap-0.5 text-lume-aux font-medium text-accent-2 hover:text-fg">
      {label} <ChevronRight className="size-3.5" aria-hidden />
    </Link>
  )
}
