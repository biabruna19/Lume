import { Plus } from 'lucide-react'
import { NavLink } from 'react-router'

import { bottomLeft, bottomRight, type NavItem } from './nav-items'

function Tab({ to, label, icon: Icon, end }: NavItem) {
  return (
    <NavLink to={to} end={end} data-tour={`nav-${to}`} className="group flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium">
      {({ isActive }) => (
        <>
          <Icon
            className={`size-[1.35rem] transition-transform duration-200 group-active:scale-90 ${isActive ? 'text-accent-mid' : 'text-fg-3'}`}
            fill={isActive ? 'currentColor' : 'none'}
            fillOpacity={isActive ? 0.85 : 0}
            strokeWidth={isActive ? 2 : 1.6}
            aria-hidden
          />
          <span className={isActive ? 'text-accent-mid in-data-[mode=light]:text-accent-2' : 'text-fg-3'}>{label}</span>
        </>
      )}
    </NavLink>
  )
}

/** Barra inferior (celular e tablet). */
export function BottomNav({ onQuickAdd }: { onQuickAdd: () => void }) {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[var(--nav)] pb-safe lg:hidden">
      <div className="mx-auto flex h-16 max-w-xl items-center px-2">
        {bottomLeft.map((i) => (
          <Tab key={i.to} {...i} />
        ))}
        <div className="flex flex-1 justify-center">
          <button type="button" onClick={onQuickAdd} aria-label="Ação rápida" aria-haspopup="dialog" data-tour="add"
            className="-mt-5 grid size-[3.25rem] place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow-strong)] ring-4 ring-bg transition active:scale-90"
            style={{ background: 'radial-gradient(circle at 35% 28%, var(--accent-mid), var(--accent) 65%)' }}>
            <Plus className="size-6" strokeWidth={2.4} aria-hidden />
          </button>
        </div>
        {bottomRight.map((i) => (
          <Tab key={i.to} {...i} />
        ))}
      </div>
    </nav>
  )
}
