import { CalendarClock, ChartNoAxesColumnIncreasing, ChevronRight, CircleCheckBig, Heart, Lightbulb, Sparkles, Target } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router'

import type { ShellContext } from '@/components/layout/app-shell'
import { NotificationsButton } from '@/components/layout/notifications-button'
import { EmptyState } from '@/components/ui/empty-state'
import { SectionTitle, SeeAll } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { BalanceCard } from '@/features/finance/balance-card'
import { QuickEntry } from '@/features/finance/quick-entry'
import { usePaymentMethods } from '@/features/finance/accounts-store'
import { balanceCents, balanceTrendPct, monthlyExpenses, monthPeriod, openingTotalCents, recentTransactions, spendingByCategory } from '@/features/finance/selectors'
import { openTransactionEditor } from '@/features/finance/transaction-editor-store'
import { TransactionRow } from '@/features/finance/transaction-row'
import { useTransactions } from '@/features/finance/transactions-store'
import { Shortcuts } from '@/features/home/shortcuts'
import { monthKey, monthName } from '@/features/report/monthly-report'
import { usePreferences } from '@/features/preferences/use-preferences'
import { formatCents } from '@/lib/money'

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties

/**
 * Início (prancha): saudação, saldo, lançamento rápido, atalhos, Meu Dia,
 * compromissos, metas, sugestões e últimas transações. Tudo vem de dados reais;
 * o que ainda não existe mostra estado vazio com a etapa em que chega.
 */
export function HomePage() {
  const { preferences, update } = usePreferences()
  const { openQuickAdd } = useOutletContext<ShellContext>()
  const txs = useTransactions()
  const opening = openingTotalCents(usePaymentMethods())
  const [today] = useState(() => new Date())
  const entryRef = useRef<HTMLInputElement>(null)
  const firstName = preferences.displayName.split(' ')[0]

  const focusEntry = () => {
    entryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    entryRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="space-y-7 pt-5 lg:pt-2">
      <header className="animate-rise flex items-start justify-between" style={delay(30)}>
        <div>
          <h1 className="flex items-center gap-1.5 text-lume-title font-semibold tracking-[-0.01em]">
            Olá, {firstName}!
            <Heart className="size-5 -rotate-12 fill-accent text-accent" aria-hidden />
          </h1>
          <p className="mt-1 text-lume-body text-fg-2">Que tal organizar seu dia?</p>
        </div>
        <NotificationsButton />
      </header>

      <div className="grid gap-7 lg:grid-cols-[1.1fr_1fr] lg:gap-10">
        <div className="space-y-7">
          <div className="animate-rise" style={delay(90)}>
            <BalanceCard
              cents={balanceCents(txs, undefined, opening)}
              monthly={monthlyExpenses(txs, today)}
              trendPct={balanceTrendPct(txs, today, opening)}
              hidden={preferences.hideBalance}
              onToggleHidden={() => update({ hideBalance: !preferences.hideBalance })}
              footer={txs.length ? 'Ver finanças' : 'Nenhuma movimentação ainda'}
            />
          </div>
          <ClosingReady today={today} />
          <div className="animate-rise" style={delay(140)}>
            <QuickEntry ref={entryRef} />
          </div>
          <div className="animate-rise" style={delay(190)}>
            <Shortcuts onAdd={() => (window.matchMedia('(min-width: 64rem)').matches ? focusEntry() : openQuickAdd())} />
          </div>
          {txs.length ? (
            <section className="animate-rise space-y-3" style={delay(240)}>
              <SectionTitle action={<SeeAll to="/financas" label="Ver todas" />}>Últimas transações</SectionTitle>
              <div className="space-y-2">
                {recentTransactions(txs, new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999)).map((t) => (
                  <TransactionRow key={t.id} tx={t} onOpen={openTransactionEditor} />
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <div className="space-y-7">
          <section className="animate-rise space-y-3" style={delay(240)}>
            <SectionTitle action={<SeeAll to="/planner" />}>Meu Dia</SectionTitle>
            <EmptyState icon={CircleCheckBig} title="Nada planejado para hoje" description="Suas tarefas do dia aparecem aqui." stage="Planner · Etapa 6" />
          </section>
          <section className="animate-rise space-y-3" style={delay(290)}>
            <SectionTitle action={<SeeAll to="/agenda" />}>Próximos compromissos</SectionTitle>
            <EmptyState icon={CalendarClock} title="Nenhum compromisso" description="Eventos e vencimentos dos próximos dias." stage="Agenda · Etapa 7" />
          </section>
          <section className="animate-rise space-y-3" style={delay(340)}>
            <SectionTitle action={<SeeAll to="/metas" />}>Metas</SectionTitle>
            <EmptyState icon={Target} title="Nenhuma meta ainda" description="Acompanhe o progresso dos seus objetivos." stage="Etapa 8" />
          </section>
          <section className="animate-rise space-y-3" style={delay(390)}>
            <SectionTitle>Sugestões</SectionTitle>
            <Suggestions today={today} />
          </section>
        </div>
      </div>
    </div>
  )
}

/** Nos primeiros dias do mês: o fechamento do mês anterior está pronto. */
function ClosingReady({ today }: { today: Date }) {
  const txs = useTransactions()
  if (today.getDate() > 7) return null
  const prev = monthPeriod(today, -1)
  if (!txs.some((t) => new Date(t.occurredAt) >= prev.from && new Date(t.occurredAt) < prev.to)) return null
  const m = monthKey(prev.from)
  return (
    <Link to={`/financas/fechamento?mes=${m}`} className="animate-rise flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-[color-mix(in_oklab,var(--accent-3)_30%,transparent)] bg-[color-mix(in_oklab,var(--accent)_10%,var(--surface))] px-4 py-3" style={delay(120)}>
      <ChartNoAxesColumnIncreasing className="size-5 shrink-0 text-accent-2" aria-hidden />
      <span className="min-w-0 flex-1 text-lume-body">O fechamento de <b className="font-semibold">{monthName(m, false)}</b> está pronto.</span>
      <ChevronRight className="size-4 text-fg-3" aria-hidden />
    </Link>
  )
}

/** Sugestões calculadas dos seus lançamentos (o assistente com IA chega na Etapa 10). */
function Suggestions({ today }: { today: Date }) {
  const txs = useTransactions()
  const month = spendingByCategory(txs, monthPeriod(today))
  const last = spendingByCategory(txs, monthPeriod(today, -1))
  const tips: string[] = []
  const top = month.rows[0]
  if (top) tips.push(`Seu maior gasto do mês é ${top.category}: ${formatCents(top.cents)} (${top.pct}% do total).`)
  if (month.totalCents && last.totalCents) {
    const diff = month.totalCents - last.totalCents
    tips.push(diff > 0 ? `Você já gastou ${formatCents(diff)} a mais que no mês passado inteiro.` : `Até agora, ${formatCents(-diff)} a menos que no mês passado.`)
  }
  if (!tips.length)
    return <EmptyState icon={Sparkles} title="Sem sugestões por enquanto" description="Registre alguns lançamentos para receber dicas sobre seus gastos." stage="Assistente com IA · Etapa 10" />
  return (
    <div className="space-y-2">
      {tips.map((t) => (
        <LumeSurface key={t} radius="md" className="flex items-start gap-3 border-[color-mix(in_oklab,var(--accent-3)_22%,transparent)] bg-[color-mix(in_oklab,var(--accent)_8%,var(--surface))] px-4 py-3">
          <Lightbulb className="mt-0.5 size-5 shrink-0 text-accent-4" strokeWidth={1.7} aria-hidden />
          <p className="text-lume-body">{t}</p>
        </LumeSurface>
      ))}
    </div>
  )
}
