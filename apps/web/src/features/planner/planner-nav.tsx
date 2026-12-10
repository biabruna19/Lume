import { NavLink } from 'react-router'

const LINKS = [
  { to: '/planner', label: 'Tarefas', end: true },
  { to: '/planner/habitos', label: 'Hábitos' },
  { to: '/planner/rotinas', label: 'Rotinas' },
  { to: '/planner/compras', label: 'Compras' },
  { to: '/planner/notas', label: 'Notas' },
]

/** Seções do Planner (logo abaixo do título). */
export function PlannerNav() {
  return (
    <nav aria-label="Seções de Organizar" className="-mx-1 flex gap-1 overflow-x-auto px-1">
      {LINKS.map((l) => (
        <NavLink key={l.to} to={l.to} end={l.end} replace
          className={({ isActive }) =>
            `relative inline-flex min-h-10 shrink-0 items-center px-3 text-lume-card font-medium transition ${isActive ? 'text-fg after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent' : 'text-fg-3 hover:text-fg-2'}`}>
          {l.label}
        </NavLink>
      ))}
    </nav>
  )
}
