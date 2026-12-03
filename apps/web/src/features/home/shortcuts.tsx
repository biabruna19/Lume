import { CalendarDays, ChartNoAxesColumnIncreasing, Plus, Target, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

/** Atalhos do Início (prancha): Adicionar, Agenda, Metas, Relatórios. */
export function Shortcuts({ onAdd }: { onAdd: () => void }) {
  return (
    <nav aria-label="Atalhos" className="grid grid-cols-4 gap-2">
      <Shortcut label="Adicionar" onClick={onAdd} primary icon={Plus} />
      <Shortcut label="Agenda" to="/agenda" icon={CalendarDays} />
      <Shortcut label="Metas" to="/metas" icon={Target} />
      <Shortcut label="Relatórios" to="/financas/fechamento" icon={ChartNoAxesColumnIncreasing} />
    </nav>
  )
}

function Shortcut({ label, icon: Icon, to, onClick, primary }: { label: string; icon: LucideIcon; to?: string; onClick?: () => void; primary?: boolean }) {
  const inner = (
    <>
      <span className="grid size-14 place-items-center rounded-[var(--lume-radius-md)] border border-line bg-surface transition group-hover:border-line-strong group-active:scale-90">
        {primary ? (
          <span className="lume-grad-button grid size-8 place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow)]">
            <Icon className="size-[1.1rem]" strokeWidth={2.6} aria-hidden />
          </span>
        ) : (
          <Icon className="size-6 text-accent-2" strokeWidth={1.7} aria-hidden />
        )}
      </span>
      <span className="text-lume-aux text-fg">{label}</span>
    </>
  )
  const cls = 'group flex flex-col items-center gap-2'
  return to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>
}
