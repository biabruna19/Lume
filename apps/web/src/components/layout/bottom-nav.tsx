import { CalendarDays, House, LayoutList, Plus, UserRound, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'

type Item = { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Barra da prancha: Início · Planner · [+] · Agenda · Perfil. */
const left: Item[] = [
  { to: '/', label: 'Início', icon: House, end: true },
  { to: '/planner', label: 'Planner', icon: LayoutList },
]
const right: Item[] = [
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]

function Tab({ to, label, icon: Icon, end }: Item) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
          isActive ? 'text-accent' : 'text-fg-3 hover:text-fg-2'
        }`
      }>
      {({ isActive }) => (
        <>
          <Icon className="size-[22px]" strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
          {label}
        </>
      )}
    </NavLink>
  )
}

export function BottomNav({ onQuickAdd }: { onQuickAdd: () => void }) {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[var(--nav)] pb-safe backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-xl items-center px-2">
        {left.map((i) => (
          <Tab key={i.to} {...i} />
        ))}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Ação rápida"
            aria-haspopup="dialog"
            className="-mt-1 inline-flex size-[52px] items-center justify-center rounded-full bg-accent-gradient text-on-accent shadow-lg shadow-accent/40 transition active:scale-95">
            <Plus className="size-7" strokeWidth={2.4} aria-hidden />
          </button>
        </div>
        {right.map((i) => (
          <Tab key={i.to} {...i} />
        ))}
      </div>
    </nav>
  )
}
