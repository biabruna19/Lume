import { CalendarDays, ChartColumn, ChevronRight, CircleCheckBig, Heart, Plus, Target, type LucideIcon } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'

import { FlowingLines } from '@/components/brand/flowing-lines'
import type { ShellContext } from '@/components/layout/app-shell'
import { EmptyState } from '@/components/ui/empty-state'
import { SectionTitle } from '@/components/ui/page-header'
import { usePreferences } from '@/features/preferences/use-preferences'

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties

/**
 * Início (prancha, tela 2): saudação, cartão de saldo, atalhos e "Meu Dia".
 * Sem dados de exemplo: saldo e dia ficam vazios até existirem lançamentos
 * e tarefas reais (Etapas 4 e 6).
 */
export function HomePage() {
  const { preferences } = usePreferences()
  const { openQuickAdd } = useOutletContext<ShellContext>()
  const firstName = preferences.displayName.split(' ')[0]

  return (
    <div className="space-y-7">
      <header className="animate-rise pt-5" style={delay(40)}>
        <h1 className="flex items-center gap-2 font-display text-[1.75rem] font-semibold leading-tight">
          Olá, {firstName}!
          <Heart className="size-6 fill-accent-2 text-accent-2 drop-shadow-[0_0_10px_var(--accent)]" aria-hidden />
        </h1>
        <p className="text-fg-2">Que tal organizar seu dia?</p>
      </header>

      <Link
        to="/financas"
        style={{
          ...delay(120),
          background:
            'linear-gradient(135deg, color-mix(in oklab, var(--accent) 78%, #000) 0%, color-mix(in oklab, var(--accent) 55%, var(--accent-3)) 60%, color-mix(in oklab, var(--accent-3) 70%, #000) 100%)',
        }}
        className="animate-rise group relative block overflow-hidden rounded-[1.5rem] p-5 text-white shadow-[0_18px_50px_-12px_var(--accent)] ring-1 ring-white/15 transition duration-300 active:scale-[0.98]">
        <span aria-hidden className="absolute -right-12 -top-16 size-48 rounded-full bg-white/15 blur-2xl transition duration-500 group-hover:scale-125" />
        <FlowingLines className="absolute inset-x-0 bottom-0 h-24" />
        <span className="relative block text-sm text-white/80">Saldo disponível</span>
        <span className="relative mt-1 block font-display text-[2rem] font-semibold tracking-tight">R$ —</span>
        <span className="relative mt-4 inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-sm backdrop-blur-sm">
          Registre movimentações para ver o saldo
          <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Link>

      <nav aria-label="Atalhos" className="animate-rise grid grid-cols-4 gap-2" style={delay(200)}>
        <Shortcut label="Adicionar" icon={Plus} onClick={openQuickAdd} />
        <Shortcut label="Agenda" icon={CalendarDays} to="/agenda" />
        <Shortcut label="Metas" icon={Target} to="/metas" />
        <Shortcut label="Relatórios" icon={ChartColumn} to="/financas" />
      </nav>

      <section className="animate-rise space-y-3" style={delay(280)}>
        <SectionTitle
          action={
            <Link to="/planner" className="flex items-center gap-0.5 text-sm font-medium text-accent-2">
              Ver tudo <ChevronRight className="size-4" aria-hidden />
            </Link>
          }>
          Meu Dia
        </SectionTitle>
        <EmptyState
          icon={CircleCheckBig}
          title="Nada planejado para hoje"
          description="Tarefas, compromissos e contas do dia aparecem aqui."
          stage="Planner e Agenda · Etapas 6 e 7"
        />
      </section>
    </div>
  )
}

/** Atalho circular com halo, como na prancha. */
function Shortcut({ label, icon: Icon, to, onClick }: { label: string; icon: LucideIcon; to?: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className="relative grid size-14 place-items-center">
        <span aria-hidden className="absolute inset-0 rounded-full opacity-0 blur-md transition duration-300 group-hover:opacity-100 group-active:opacity-100" style={{ background: 'color-mix(in oklab, var(--accent) 55%, transparent)' }} />
        <span
          className="relative grid size-full place-items-center rounded-full text-fg ring-1 ring-accent-line transition duration-200 group-active:scale-90"
          style={{ background: 'linear-gradient(145deg, color-mix(in oklab, var(--accent) 42%, var(--surface)), color-mix(in oklab, var(--accent-3) 18%, var(--surface)))' }}>
          <Icon className="size-6" strokeWidth={1.9} aria-hidden />
        </span>
      </span>
      <span className="text-xs text-fg-2 transition group-hover:text-fg">{label}</span>
    </>
  )
  const cls = 'group flex flex-col items-center gap-2 rounded-2xl py-1'
  return to ? (
    <Link to={to} className={cls}>{inner}</Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>{inner}</button>
  )
}
