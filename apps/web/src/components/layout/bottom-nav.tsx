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
      className="group relative flex min-h-12 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium">
      {({ isActive }) => (
        <>
          {/* brilho atrás do ícone ativo */}
          <span
            aria-hidden
            className={`absolute top-0.5 size-9 rounded-full blur-md transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-0'}`}
            style={{ background: 'color-mix(in oklab, var(--accent) 45%, transparent)' }}
          />
          <Icon
            className={`relative size-[22px] transition-all duration-300 ${
              isActive ? '-translate-y-0.5 text-accent-2' : 'text-fg-3 group-hover:text-fg-2 group-active:scale-90'
            }`}
            strokeWidth={isActive ? 2.2 : 1.8}
            aria-hidden
          />
          <span className={`relative ${isActive ? 'text-accent-gradient font-semibold' : 'text-fg-3'}`}>{label}</span>
        </>
      )}
    </NavLink>
  )
}

export function BottomNav({ onQuickAdd }: { onQuickAdd: () => void }) {
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-30 pb-safe">
      {/* fundo de vidro com linha de luz no topo */}
      <div aria-hidden className="absolute inset-0 border-t border-line bg-[var(--nav)] backdrop-blur-xl" />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 h-px"
        style={{ background: 'linear-gradient(90deg, transparent, color-mix(in oklab, var(--accent) 70%, transparent), color-mix(in oklab, var(--accent-3) 60%, transparent), transparent)' }}
      />
      <div className="relative mx-auto flex h-16 max-w-xl items-center px-2">
        {left.map((i) => (
          <Tab key={i.to} {...i} />
        ))}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            onClick={onQuickAdd}
            aria-label="Ação rápida"
            aria-haspopup="dialog"
            className="group relative -mt-5 grid size-[58px] place-items-center">
            <span aria-hidden className="animate-pulse-glow absolute inset-[-6px] rounded-full bg-accent-gradient opacity-60 blur-lg" />
            <span className="shine relative grid size-full place-items-center rounded-full bg-accent-gradient text-on-accent ring-4 ring-bg transition duration-200 group-hover:brightness-110 group-active:scale-90">
              <Plus className="size-7 transition-transform duration-300 group-hover:rotate-90" strokeWidth={2.4} aria-hidden />
            </span>
          </button>
        </div>
        {right.map((i) => (
          <Tab key={i.to} {...i} />
        ))}
      </div>
    </nav>
  )
}
