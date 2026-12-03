import { CalendarDays, ChartColumn, ChevronRight, Eye, EyeOff, Heart, Plus, Target, type LucideIcon } from 'lucide-react'
import { Link, useOutletContext } from 'react-router'

import type { ShellContext } from '@/components/layout/app-shell'
import { NotificationsButton } from '@/components/layout/notifications-button'
import { SectionTitle } from '@/components/ui/page-header'
import { usePreferences } from '@/features/preferences/use-preferences'
import { formatCents } from '@/lib/money'

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties

/**
 * Início (prancha): saudação com sino, cartão de saldo com gráfico de barras,
 * atalhos e "Meu Dia". Sem dados de exemplo: enquanto não existem lançamentos
 * (Etapa 4) o saldo é R$ 0,00 e as barras ficam no mínimo.
 */
export function HomePage() {
  const { preferences, update } = usePreferences()
  const { openQuickAdd } = useOutletContext<ShellContext>()
  const firstName = preferences.displayName.split(' ')[0]
  const hidden = preferences.hideBalance

  // Saldo real em centavos (inteiro). Ainda não há lançamentos: 0.
  const balanceCents = 0
  // Totais dos últimos 6 meses (centavos). Sem lançamentos: todos zero.
  const monthly = [0, 0, 0, 0, 0, 0]
  const max = Math.max(...monthly)

  return (
    <div className="space-y-6">
      <header className="animate-rise flex items-start justify-between pt-4" style={delay(40)}>
        <div>
          <h1 className="flex items-center gap-1.5 font-display text-[1.6rem] font-semibold leading-tight">
            Olá, {firstName}!
            <Heart className="size-[1.3rem] fill-accent-2 text-accent-2" aria-hidden />
          </h1>
          <p className="text-fg-2">Que tal organizar seu dia?</p>
        </div>
        <NotificationsButton />
      </header>

      <section
        aria-label="Saldo"
        style={{
          ...delay(110),
          background:
            'radial-gradient(120% 90% at 100% 0%, color-mix(in oklab, var(--accent-3) 70%, transparent) 0%, transparent 55%), linear-gradient(120deg, color-mix(in oklab, var(--grad-from, var(--accent)) 38%, #12051f) 0%, color-mix(in oklab, var(--grad-from, var(--accent)) 70%, #1a0630) 55%, color-mix(in oklab, var(--accent-3) 55%, var(--grad-from, var(--accent))) 100%)',
        }}
        className="animate-rise relative overflow-hidden rounded-[1.4rem] p-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm text-white/75">
              Saldo disponível
              <button
                type="button"
                onClick={() => update({ hideBalance: !hidden })}
                aria-label={hidden ? 'Mostrar saldo' : 'Ocultar saldo'}
                aria-pressed={hidden}
                className="-m-2 inline-flex size-9 items-center justify-center rounded-full text-white/75 transition hover:text-white active:scale-90">
                {hidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            </div>
            <p className="mt-1 font-display text-[1.9rem] font-semibold tracking-tight" aria-live="polite">
              {hidden ? 'R$ ••••' : formatCents(balanceCents)}
            </p>
          </div>
          <div aria-hidden className="flex h-16 items-end gap-1.5 pt-1">
            {monthly.map((v, i) => (
              <span
                key={i}
                className="w-2.5 rounded-t-[3px] bg-white/25"
                style={{ height: max > 0 ? `${Math.max(8, (v / max) * 100)}%` : '4px' }}
              />
            ))}
          </div>
        </div>
        <Link to="/financas" className="mt-4 inline-flex items-center gap-1 text-sm text-white/85 hover:text-white">
          Nenhuma movimentação registrada
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </section>

      <nav aria-label="Atalhos" className="animate-rise grid grid-cols-4 gap-2" style={delay(180)}>
        <Shortcut label="Adicionar" icon={Plus} onClick={openQuickAdd} primary />
        <Shortcut label="Agenda" icon={CalendarDays} to="/agenda" />
        <Shortcut label="Metas" icon={Target} to="/metas" />
        <Shortcut label="Relatórios" icon={ChartColumn} to="/financas" />
      </nav>

      <section className="animate-rise space-y-3" style={delay(250)}>
        <SectionTitle
          action={
            <Link to="/planner" className="flex items-center gap-0.5 text-sm font-medium text-accent-2">
              Ver tudo <ChevronRight className="size-4" aria-hidden />
            </Link>
          }>
          Meu Dia
        </SectionTitle>
        <div className="flex items-center gap-3.5 rounded-[1.15rem] bg-surface p-4">
          <span aria-hidden className="size-6 shrink-0 rounded-full border-2 border-dashed border-fg-3/60" />
          <div className="min-w-0">
            <p className="font-medium">Nada planejado para hoje</p>
            <p className="text-sm text-fg-2">Tarefas, compromissos e contas do dia aparecem aqui.</p>
          </div>
        </div>
      </section>
    </div>
  )
}

/** Atalho da prancha: quadrado escuro com ícone lilás; "Adicionar" com círculo preenchido. */
function Shortcut({ label, icon: Icon, to, onClick, primary }: { label: string; icon: LucideIcon; to?: string; onClick?: () => void; primary?: boolean }) {
  const inner = (
    <>
      <span className="grid size-[3.6rem] place-items-center rounded-[1.1rem] bg-surface transition duration-200 group-hover:bg-surface-2 group-active:scale-90">
        {primary ? (
          <span className="grid size-8 place-items-center rounded-full bg-accent-2 text-bg">
            <Plus className="size-5" strokeWidth={2.6} aria-hidden />
          </span>
        ) : (
          <Icon className="size-6 text-accent-2" strokeWidth={1.8} aria-hidden />
        )}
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
