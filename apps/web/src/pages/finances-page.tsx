import { CalendarRange, ChartNoAxesColumnIncreasing, ChevronRight, HandCoins, Landmark, ReceiptText } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { BackLink, PageHeader, SectionTitle } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { BANK_LINK_ENABLED } from '@/features/banking/bank-flag'
import { categoryInfo } from '@/features/finance/categories'
import { PaymentMethodsSection } from '@/features/finance/payment-methods-section'
import { BudgetsSection, RecurringSection } from '@/features/finance/plans-section'
import { PeriodTabs } from '@/features/finance/period-tabs'
import type { PeriodName } from '@/features/finance/periods'
import { QuickEntry } from '@/features/finance/quick-entry'
import { monthPeriod, periodTransactions, spendingByCategory, yearPeriod, type Period } from '@/features/finance/selectors'
import { SpendingDonut } from '@/features/finance/spending-donut'
import { openTransactionEditor } from '@/features/finance/transaction-editor-store'
import { TransactionRow } from '@/features/finance/transaction-row'
import { useTransactions } from '@/features/finance/transactions-store'
import { loanTotals, useLoans } from '@/features/finance/loans-store'
import { formatCents } from '@/lib/money'

const caption: Record<PeriodName, string> = { Mensal: 'Gastos no mês', Anual: 'Gastos no ano', Personalizado: 'Gastos no período' }

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Finanças (prancha): período, rosca por categoria, lançamento e transações do período. */
export function FinancesPage() {
  const txs = useTransactions()
  const loans = useLoans()
  const [today] = useState(() => new Date())
  const [name, setName] = useState<PeriodName>('Mensal')
  const [from, setFrom] = useState(() => isoDay(monthPeriod(today).from))
  const [to, setTo] = useState(() => isoDay(today))

  const period: Period = useMemo(() => {
    if (name === 'Mensal') return monthPeriod(today)
    if (name === 'Anual') return yearPeriod(today)
    const a = parseDay(from)
    const b = parseDay(to)
    const [lo, hi] = a <= b ? [a, b] : [b, a]
    return { from: lo, to: new Date(hi.getFullYear(), hi.getMonth(), hi.getDate() + 1) }
  }, [name, from, to, today])

  const spending = spendingByCategory(txs, period)
  const list = periodTransactions(txs, period)
  const incomeCents = list.reduce((s, t) => s + (t.type === 'income' ? t.amountCents : 0), 0)

  const { owedToMe, iOwe } = loanTotals(loans)
  const loanLine = owedToMe || iOwe ? [owedToMe ? `Te devem ${formatCents(owedToMe)}` : '', iOwe ? `Você deve ${formatCents(iOwe)}` : ''].filter(Boolean).join(' · ') : 'Quem te deve e quem você deve'

  return (
    <div className="space-y-6">
      <BackLink to="/" label="Início" />
      <PageHeader title="Finanças" />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:gap-10">
        <div className="min-w-0 space-y-5">
          <PeriodTabs value={name} onChange={setName} />
          {name === 'Personalizado' ? (
            <div className="grid grid-cols-2 gap-3">
              <DateField label="De" value={from} onChange={setFrom} />
              <DateField label="Até" value={to} onChange={setTo} />
            </div>
          ) : null}

          <LumeSurface radius="lg" className="space-y-5 p-5">
            <SpendingDonut
              totalCents={spending.totalCents}
              caption={caption[name]}
              slices={spending.rows.map((r) => ({ label: r.category, pct: r.pct, color: categoryInfo(r.category).color, cents: r.cents }))}
            />
            {incomeCents ? (
              <p className="border-t border-line pt-4 text-lume-body text-fg-2">
                Entradas no período: <span className="font-medium text-[var(--lume-chart-income)]">{formatCents(incomeCents)}</span>
              </p>
            ) : null}
          </LumeSurface>
          <Link to="/financas/fechamento" className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 transition hover:border-line-strong">
            <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-2"><ChartNoAxesColumnIncreasing className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-lume-card font-medium">Fechamento do mês</span>
              <span className="block truncate text-lume-aux text-fg-3">Relatório completo, extrato, CSV e PDF</span>
            </span>
            <ChevronRight className="size-4 text-fg-3" aria-hidden />
          </Link>
          <Link to="/financas/ano" className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 transition hover:border-line-strong">
            <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-2"><CalendarRange className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-lume-card font-medium">Painel anual</span>
              <span className="block truncate text-lume-aux text-fg-3">Entradas, saídas e categorias do ano</span>
            </span>
            <ChevronRight className="size-4 text-fg-3" aria-hidden />
          </Link>
          <Link to="/financas/bancos" className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 transition hover:border-line-strong">
            <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-2"><Landmark className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-lume-card font-medium">Bancos e importação</span>
              <span className="block truncate text-lume-aux text-fg-3">{BANK_LINK_ENABLED ? 'Conexão com o banco, extrato OFX e conciliação' : 'Extrato OFX e conciliação'}</span>
            </span>
            <ChevronRight className="size-4 text-fg-3" aria-hidden />
          </Link>
          <Link to="/financas/dividas" className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3 transition hover:border-line-strong">
            <span className="grid size-10 place-items-center rounded-full bg-accent-soft text-accent-2"><HandCoins className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-lume-card font-medium">Dívidas e empréstimos</span>
              <span className="block truncate text-lume-aux text-fg-3">{loanLine}</span>
            </span>
            <ChevronRight className="size-4 text-fg-3" aria-hidden />
          </Link>
          <BudgetsSection today={today} />
          <RecurringSection today={today} />
          <PaymentMethodsSection today={today} />
        </div>

        <div className="min-w-0 space-y-6">
          <section className="space-y-3">
            <SectionTitle>Novo lançamento</SectionTitle>
            <QuickEntry />
          </section>
          <section className="space-y-3">
            <SectionTitle>Transações</SectionTitle>
            {list.length ? (
              <div className="space-y-2">
                {list.map((t) => (
                  <TransactionRow key={t.id} tx={t} onOpen={openTransactionEditor} />
                ))}
              </div>
            ) : (
              <EmptyState icon={ReceiptText} title="Nenhuma transação no período" description='Escreva, por exemplo, "Mc Donalds - 80 reais" no campo acima.' />
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-2.5">
      <span className="block text-lume-aux font-medium uppercase tracking-[0.08em] text-fg-3">{label}</span>
      <input type="date" value={value} required onChange={(e) => e.target.value && onChange(e.target.value)}
        className="block min-h-11 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-3 text-lume-body text-fg [color-scheme:dark] in-data-[mode=light]:[color-scheme:light] focus:border-accent focus:outline-none" />
    </label>
  )
}
