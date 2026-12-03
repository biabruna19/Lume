import type { ReactNode } from 'react'

/** Cabeçalho das áreas ("Agenda", "Finanças"…): título à esquerda, ação opcional à direita. */
export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: string; action?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 pb-2 pt-4">
      <div className="min-w-0">
        <h1 className="font-display text-[1.65rem] font-semibold leading-tight">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-fg-2">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="font-display text-lg font-semibold">{children}</h2>
      {action}
    </div>
  )
}
