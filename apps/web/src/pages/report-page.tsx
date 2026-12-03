import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Target } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { usePaymentMethods } from '@/features/finance/accounts-store'
import { categoryInfo } from '@/features/finance/categories'
import { SpendingDonut } from '@/features/finance/spending-donut'
import { openTransactionEditor } from '@/features/finance/transaction-editor-store'
import { TransactionRow } from '@/features/finance/transaction-row'
import { useTransactions } from '@/features/finance/transactions-store'
import { buildMonthlyReport, monthKey, monthName, monthTitle, shiftMonth, type MonthKey } from '@/features/report/monthly-report'
import { printAsPdf } from '@/features/report/print'
import { Block, EvolutionBars, Muted, RankList } from '@/features/report/report-blocks'
import { StatementSection } from '@/features/report/statement-section'
import { formatCents } from '@/lib/money'

const isMonth = (v: string | null): v is MonthKey => !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)

/** Fechamento mensal ("fatura inteligente"): tudo do mês em uma tela, com extrato e exportação. */
export function ReportPage() {
  const txs = useTransactions()
  const methods = usePaymentMethods()
  const [now] = useState(() => new Date())
  const [params, setParams] = useSearchParams()
  const month = isMonth(params.get('mes')) ? params.get('mes')! : monthKey(now)
  const go = (m: MonthKey) => setParams({ mes: m }, { replace: true })
  const r = buildMonthlyReport(txs, methods, month, now)
  const prevName = monthName(shiftMonth(month, -1), false)
  const canGoNext = month < monthKey(now)

  return (
    <div className="space-y-6 pt-5 lg:pt-2">
      <PageHeader title="Fechamento do mês" subtitle="Entradas, despesas e para onde foi o seu dinheiro." />

      <div className="lume-no-print flex items-center justify-between gap-2 rounded-full border border-line bg-surface p-1">
        <button type="button" onClick={() => go(shiftMonth(month, -1))} aria-label="Mês anterior" className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span className="text-lume-card font-semibold" aria-live="polite">{monthTitle(month)}</span>
        <button type="button" onClick={() => go(shiftMonth(month, 1))} disabled={!canGoNext} aria-label="Próximo mês" className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2 disabled:opacity-30">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <h2 className="hidden text-lume-section font-semibold print:block">Fechamento de {monthName(month)}</h2>
      {r.partial ? <p className="-mt-3 text-center text-lume-aux text-fg-3">Parcial: o mês ainda não terminou. O fechamento completo fica pronto no dia 1º.</p> : null}

      <LumeSurface look="feature" className="lume-print-avoid px-5 py-5">
        <p className="text-lume-body text-white/80">Saldo do mês</p>
        <p className="mt-1 text-lume-amount font-semibold tracking-tight">{formatCents(r.netCents)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-lume-body">
          <div>
            <p className="flex items-center gap-1 text-white/70"><ArrowUpRight className="size-4 text-[var(--lume-chart-income)]" aria-hidden /> Entradas</p>
            <p className="font-semibold tabular-nums">{formatCents(r.incomeCents)}</p>
          </div>
          <div>
            <p className="flex items-center gap-1 text-white/70"><ArrowDownRight className="size-4 text-[var(--lume-coral)]" aria-hidden /> Despesas</p>
            <p className="font-semibold tabular-nums">{formatCents(r.expenseCents)}</p>
          </div>
        </div>
        <p className="mt-4 border-t border-white/15 pt-3 text-lume-body text-white/85">
          {r.savingsPct === null
            ? 'Sem entradas registradas neste mês.'
            : r.netCents >= 0
              ? `Economia: ${formatCents(r.netCents)} (${r.savingsPct}% das entradas).`
              : `Você gastou ${formatCents(-r.netCents)} a mais do que entrou.`}
        </p>
      </LumeSurface>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <Block title={`Comparado a ${prevName}`}>
            {r.previous.expenseCents || r.previous.incomeCents ? (
              <ul className="space-y-2 text-lume-body">
                <Compare label="Despesas" now={r.expenseCents} before={r.previous.expenseCents} pct={r.previous.expenseChangePct} goodWhenDown />
                <Compare label="Entradas" now={r.incomeCents} before={r.previous.incomeCents} pct={r.previous.incomeChangePct} />
              </ul>
            ) : (
              <Muted>Sem lançamentos em {prevName} para comparar.</Muted>
            )}
          </Block>

          <Block title="Evolução dos gastos" aside="últimos 6 meses">
            <EvolutionBars data={r.evolution} current={month} />
          </Block>

          <Block title="Gastos por categoria">
            <SpendingDonut
              totalCents={r.expenseCents}
              caption="Gastos no mês"
              slices={r.byCategory.map((c) => ({ label: c.category, pct: c.pct, color: categoryInfo(c.category).color, cents: c.cents }))}
            />
          </Block>

          <Block title="Por estabelecimento">{r.byMerchant.length ? <RankList rows={r.byMerchant} label="Gastos por estabelecimento" /> : <Muted>Sem despesas no mês.</Muted>}</Block>

          <Block title="Por forma de pagamento">
            {r.byMethod.length ? <RankList rows={r.byMethod} label="Gastos por forma de pagamento" /> : <Muted>Sem despesas no mês.</Muted>}
            {methods.length ? null : (
              <p className="lume-no-print text-lume-aux text-fg-3">
                Cadastre contas e cartões em <Link to="/financas" className="text-accent-2 underline">Finanças</Link> para separar por forma de pagamento.
              </p>
            )}
          </Block>
        </div>

        <div className="min-w-0 space-y-5">
          <Block title="Maiores despesas">
            {r.biggest.length ? <div className="space-y-2">{r.biggest.map((t) => <TransactionRow key={t.id} tx={t} onOpen={openTransactionEditor} />)}</div> : <Muted>Sem despesas no mês.</Muted>}
          </Block>

          <Block title="Assinaturas" aside={r.subscriptions.length ? formatCents(r.subscriptions.reduce((s, t) => s + t.amountCents, 0)) : undefined}>
            {r.subscriptions.length ? (
              <ul className="space-y-2 text-lume-body">
                {r.subscriptions.map((t) => (
                  <li key={t.id} className="flex justify-between gap-3"><span className="truncate">{t.description}</span><span className="shrink-0 whitespace-nowrap tabular-nums">{formatCents(t.amountCents)}</span></li>
                ))}
              </ul>
            ) : (
              <Muted>Nenhuma assinatura (categoria Assinaturas) neste mês.</Muted>
            )}
          </Block>

          <Block title="Despesas recorrentes">
            {r.recurring.length ? (
              <ul className="space-y-2 text-lume-body">
                {r.recurring.map((x) => (
                  <li key={x.label} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate">{x.label}</span>
                      <span className="block text-lume-aux text-fg-3">Em {x.months} dos últimos 4 meses</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap tabular-nums">{formatCents(x.cents)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Muted>Aparecem aqui os gastos com o mesmo estabelecimento em pelo menos 3 dos últimos 4 meses.</Muted>
            )}
          </Block>

          <Block title="Compras parceladas">
            {r.installments.length ? (
              <ul className="space-y-2 text-lume-body">
                {r.installments.map(({ tx, remainingCents }) => (
                  <li key={tx.id} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate">{tx.description}</span>
                      <span className="block text-lume-aux text-fg-3">Parcela {tx.installment!.number}/{tx.installment!.count}{remainingCents ? ` · faltam ${formatCents(remainingCents)}` : ' · última'}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap tabular-nums">{formatCents(tx.amountCents)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Muted>Nenhuma parcela neste mês.</Muted>
            )}
          </Block>

          <Block title="Transferências e faturas pagas">
            {r.transfersCents || r.cardPaymentsCents ? (
              <ul className="space-y-2 text-lume-body">
                {r.cardPaymentsCents ? <li className="flex justify-between gap-3"><span>Faturas de cartão pagas</span><span className="shrink-0 whitespace-nowrap tabular-nums">{formatCents(r.cardPaymentsCents)}</span></li> : null}
                {r.transfersCents ? <li className="flex justify-between gap-3"><span>Transferências entre contas</span><span className="shrink-0 whitespace-nowrap tabular-nums">{formatCents(r.transfersCents)}</span></li> : null}
              </ul>
            ) : null}
            <Muted>Não entram em entradas nem em despesas: as compras do cartão já foram contadas quando foram feitas.</Muted>
          </Block>

          <Block title="Metas financeiras">
            <EmptyState icon={Target} title="Metas ainda não existem" description="O progresso das suas metas entra no fechamento quando elas chegarem." stage="Etapa 8" />
          </Block>
        </div>
      </div>

      <StatementSection txs={r.statement} methods={methods} fileBase={`lume-extrato-${month}`} onPdf={() => printAsPdf(`LUME - fechamento ${month}`)} />
    </div>
  )
}

function Compare({ label, now, before, pct, goodWhenDown }: { label: string; now: number; before: number; pct: number | null; goodWhenDown?: boolean }) {
  const diff = now - before
  const good = goodWhenDown ? diff <= 0 : diff >= 0
  return (
    <li className="flex items-baseline justify-between gap-3">
      <span>{label}</span>
      <span className="text-right">
        <span className="shrink-0 whitespace-nowrap tabular-nums">{formatCents(now)}</span>{' '}
        <span className={`text-lume-aux font-medium ${diff === 0 ? 'text-fg-3' : good ? 'text-[var(--lume-chart-income)]' : 'text-[var(--lume-coral)]'}`}>
          {diff === 0 ? 'igual' : `${diff > 0 ? '+' : '−'}${formatCents(Math.abs(diff))}${pct !== null ? ` (${pct > 0 ? '+' : ''}${pct}%)` : ''}`}
        </span>
      </span>
    </li>
  )
}
