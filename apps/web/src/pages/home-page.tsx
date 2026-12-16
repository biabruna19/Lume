import { ChartNoAxesColumnIncreasing, ChevronRight, Sparkles } from 'lucide-react'
import { lazy, Suspense, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router'

import type { ShellContext } from '@/components/layout/app-shell'
import { NotificationsButton } from '@/components/layout/notifications-button'
import { SectionTitle, SeeAll } from '@/components/ui/page-header'
import { UpcomingAgenda } from '@/features/agenda/upcoming'
import { BalanceCard } from '@/features/finance/balance-card'
import { CardsSummary } from '@/features/finance/cards-summary'
import { QuickEntry } from '@/features/finance/quick-entry'
import { usePaymentMethods } from '@/features/finance/accounts-store'
import { balanceCents, balanceTrendPct, cardIds, monthlyExpenses, monthPeriod, openingTotalCents, recentTransactions } from '@/features/finance/selectors'
import { openTransactionEditor } from '@/features/finance/transaction-editor-store'
import { TransactionRow } from '@/features/finance/transaction-row'
import { useTransactions } from '@/features/finance/transactions-store'
import { GoalsSummary } from '@/features/goals/goals-summary'
import { Shortcuts } from '@/features/home/shortcuts'
import { MyDay } from '@/features/planner/my-day'
import { monthKey, monthName } from '@/features/report/monthly-report'
import { usePreferences } from '@/features/preferences/use-preferences'

/** Dicas de economia: calculadas num pedaço à parte (o Início abre mais rápido). */
const SalaryPlanCard = lazy(() => import('@/features/finance/salary-plan-card').then((m) => ({ default: m.SalaryPlanCard })))
const Suggestions = lazy(() => import('@/features/assistant/home-suggestions').then((m) => ({ default: m.Suggestions })))

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as React.CSSProperties

/**
 * Início: saudação, saldo, lançamento rápido, atalhos e, só quando existem, Meu Dia,
 * compromissos, metas, dicas e últimas transações. Nada de convites para criar coisas.
 */
export function HomePage() {
  const { preferences, update } = usePreferences()
  const { openQuickAdd } = useOutletContext<ShellContext>()
  const txs = useTransactions()
  const methods = usePaymentMethods()
  const opening = openingTotalCents(methods)
  const cards = cardIds(methods)
  const [today] = useState(() => new Date())
  const entryRef = useRef<HTMLInputElement>(null)
  const firstName = preferences.displayName.split(' ')[0]

  const focusEntry = () => {
    entryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    entryRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="space-y-7 pt-5 lg:pt-2">
      <header className="animate-rise flex items-start justify-between gap-2" style={delay(30)}>
        <div className="min-w-0">
          <h1 className="text-lume-title font-semibold tracking-[-0.01em]">
            Olá, {firstName}!
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Link to="/assistente" aria-label="Assistente" className="inline-flex size-11 items-center justify-center rounded-full text-fg transition hover:bg-surface-2 active:scale-90">
            <Sparkles className="size-[1.3rem]" strokeWidth={1.7} aria-hidden />
          </Link>
          <NotificationsButton />
        </div>
      </header>

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10">
        <div className="space-y-7">
          <div className="animate-rise" style={delay(90)} data-tour="balance">
            <BalanceCard
              cents={balanceCents(txs, undefined, opening, cards)}
              monthly={monthlyExpenses(txs, today)}
              trendPct={balanceTrendPct(txs, today, opening, cards)}
              hidden={preferences.hideBalance}
              onToggleHidden={() => update({ hideBalance: !preferences.hideBalance })}
            />
          </div>
          <CardsSummary today={today} hidden={preferences.hideBalance} />
          <ClosingReady today={today} />
          <Suspense fallback={null}>
            <SalaryPlanCard hidden={preferences.hideBalance} style={delay(120)} />
          </Suspense>
          <div className="animate-rise" style={delay(140)} data-tour="quick-entry">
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
          <MyDay style={delay(240)} title={<SectionTitle action={<SeeAll to="/planner" />}>Meu Dia</SectionTitle>} />
          <UpcomingAgenda style={delay(290)} title={<SectionTitle action={<SeeAll to="/agenda" />}>Próximos compromissos</SectionTitle>} />
          <GoalsSummary style={delay(340)} title={<SectionTitle action={<SeeAll to="/metas" />}>Metas em andamento</SectionTitle>} />
          <Suspense fallback={null}>
            <Suggestions today={today} style={delay(390)} title={<SectionTitle>Dicas</SectionTitle>} />
          </Suspense>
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

