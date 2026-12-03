import { CalendarDays, ChartColumn, ChevronRight, CircleCheckBig, Plus, Target, type LucideIcon } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'

import type { ShellContext } from '@/components/layout/app-shell'
import { EmptyState } from '@/components/ui/empty-state'
import { IconBadge } from '@/components/ui/icon-badge'
import { SectionTitle } from '@/components/ui/page-header'
import { usePreferences } from '@/features/preferences/use-preferences'

/**
 * Início (2ª tela da prancha): saudação, cartão de saldo, atalhos e "Meu Dia".
 * Sem dados de exemplo: o saldo e o dia ficam vazios até existirem lançamentos
 * e tarefas reais (Etapas 4 e 6).
 */
export function HomePage() {
  const { preferences } = usePreferences()
  const { openQuickAdd } = useOutletContext<ShellContext>()
  const firstName = preferences.displayName.split(' ')[0]

  return (
    <div className="space-y-6">
      <header className="pt-4">
        <h1 className="font-display text-[1.65rem] font-semibold leading-tight">
          Olá, {firstName}! <span className="text-accent" aria-hidden>♥</span>
        </h1>
        <p className="text-fg-2">Que tal organizar seu dia?</p>
      </header>

      <Link
        to="/financas"
        className="relative block overflow-hidden rounded-card bg-accent-gradient p-5 text-on-accent shadow-xl shadow-accent/20">
        <span aria-hidden className="absolute -right-10 -top-10 size-40 rounded-full bg-white/10" />
        <span className="block text-sm opacity-85">Saldo disponível</span>
        <span className="mt-1 block font-display text-3xl font-semibold">R$ —</span>
        <span className="mt-3 flex items-center gap-1 text-sm opacity-85">
          Registre movimentações para ver o saldo
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </Link>

      <nav aria-label="Atalhos" className="grid grid-cols-4 gap-2">
        <Shortcut label="Adicionar" icon={Plus} onClick={openQuickAdd} />
        <Shortcut label="Agenda" icon={CalendarDays} to="/agenda" />
        <Shortcut label="Metas" icon={Target} to="/metas" />
        <Shortcut label="Relatórios" icon={ChartColumn} to="/financas" />
      </nav>

      <section className="space-y-3">
        <SectionTitle
          action={
            <Link to="/planner" className="flex items-center gap-0.5 text-sm font-medium text-accent">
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

function Shortcut({ label, icon, to, onClick }: { label: string; icon: LucideIcon; to?: string; onClick?: () => void }) {
  const inner = (
    <>
      <IconBadge icon={icon} />
      <span className="text-xs text-fg-2">{label}</span>
    </>
  )
  const cls = 'flex flex-col items-center gap-2 rounded-2xl py-2 transition active:scale-95'
  return to ? (
    <Link to={to} className={cls}>{inner}</Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>{inner}</button>
  )
}
