import { Plus } from 'lucide-react'
import { NavLink } from 'react-router'

import { LumeLogo } from '@/components/visual/LumeLogo'

import { sideItems } from './nav-items'

/** Navegação lateral (computador): logo, seções e o botão de ação rápida. */
export function SideNav({ onQuickAdd }: { onQuickAdd: () => void }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-[color-mix(in_oklab,var(--bg)_70%,transparent)] px-4 py-6 backdrop-blur-xl lg:flex">
      <LumeLogo size="sm" layout="inline" tagline={false} className="px-2" />
      <button type="button" onClick={onQuickAdd} aria-haspopup="dialog"
        className="lume-grad-button lume-sheen mt-8 flex min-h-11 items-center justify-center gap-2 rounded-full text-lume-body font-medium text-white shadow-[var(--lume-shadow-glow)] transition hover:brightness-110 active:scale-[0.97]">
        <Plus className="size-4" strokeWidth={2.6} aria-hidden /> Lançar
      </button>
      <nav aria-label="Navegação principal" className="mt-6 flex flex-col gap-1">
        {sideItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-3 rounded-[0.9rem] px-3 text-lume-body font-medium transition ${isActive ? 'bg-surface-2 text-fg' : 'text-fg-2 hover:bg-surface hover:text-fg'}`
            }>
            {({ isActive }) => (
              <>
                <Icon className={`size-5 ${isActive ? 'text-accent-mid' : ''}`} strokeWidth={1.8} aria-hidden />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto space-y-1 border-t border-line px-3 pt-4 text-lume-aux text-fg-3">
        <p>LUME {__APP_VERSION__}</p>
        <p>Desenvolvido por Beatriz Oliveira</p>
      </div>
    </aside>
  )
}
