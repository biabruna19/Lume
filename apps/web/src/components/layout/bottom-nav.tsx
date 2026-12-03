import { CalendarDays, CalendarRange, House, Plus, UserRound, type LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'

type Item = { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Barra da prancha: Início · Planner · [+] · Agenda · Perfil. */
const left: Item[] = [
  { to: '/', label: 'Início', icon: House, end: true },
  { to: '/planner', label: 'Planner', icon: CalendarRange },
]
const right: Item[] = [
  { to: '/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/perfil', label: 'Perfil', icon: UserRound },
]

function Tab({ to, label, icon: Icon, end }: Item) {
  return (
    <NavLink to={to} end={end} className="group flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium">
      {({ isActive }) => (
        <>
          {/* aba ativa: ícone preenchido na cor do tema, como o "Início" da prancha */}
          <Icon
            className={`size-6 transition-transform duration-200 group-active:scale-90 ${isActive ? 'text-accent-2' : 'text-fg-3'}`}
            fill={isActive ? 'currentColor' : 'none'}
            fillOpacity={isActive ? 0.9 : 0}
            strokeWidth={isActive ? 2 : 1.7}
            aria-hidden
          />
          <span className={isActive ? 'text-accent-2' : 'text-fg-3'}>{label}</span>
        </>
      )}
    </NavLink>
  )
}

export function BottomNav({ onQuickAdd }: { onQuickAdd: () => void }) {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-[var(--nav)] pb-safe backdrop-blur-xl">
      <div className="mx-auto flex h-[4.25rem] max-w-xl items-center px-2">
        {left.map((i) => (
          <Tab key={i.to} {...i} />
        ))}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Ação rápida"
            aria-haspopup="dialog"
            className="-mt-4 grid size-[3.6rem] place-items-center rounded-full text-white shadow-[0_6px_24px_-4px_var(--accent)] transition duration-200 hover:brightness-110 active:scale-90"
            style={{ background: 'linear-gradient(145deg, var(--accent-2), var(--grad-from, var(--accent)))' }}>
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
