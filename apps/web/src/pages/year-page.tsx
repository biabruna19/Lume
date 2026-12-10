import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import { BackLink, PageHeader } from '@/components/ui/page-header'
import { useTransactions } from '@/features/finance/transactions-store'
import { monthName, monthTitle } from '@/features/report/monthly-report'
import { Block, Muted, RankList } from '@/features/report/report-blocks'
import { buildYearSummary, yearsWithData, type YearMonth } from '@/features/report/year-summary'
import { formatCents } from '@/lib/money'

const SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const INCOME = 'var(--lume-chart-income)'
const EXPENSE = 'var(--accent-mid)'

/** Painel anual: entradas e saídas de cada mês, resultado do ano e onde foi o dinheiro. */
export function YearPage() {
  const txs = useTransactions()
  const [now] = useState(() => new Date())
  const [params, setParams] = useSearchParams()
  const years = yearsWithData(txs, now)
  const asked = Number(params.get('ano'))
  const year = years.includes(asked) ? asked : now.getFullYear()
  const idx = years.indexOf(year)
  const go = (y: number) => setParams({ ano: String(y) }, { replace: true })
  const s = buildYearSummary(txs, year, now)
  const empty = !s.incomeCents && !s.expenseCents

  return (
    <div className="space-y-6">
      <BackLink to="/financas" label="Finanças" />
      <PageHeader title="Painel anual" />

      <div className="flex items-center justify-between gap-2 rounded-full border border-line bg-surface p-1">
        <button type="button" disabled={idx >= years.length - 1} onClick={() => go(years[idx + 1])} aria-label="Ano anterior" className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2 disabled:opacity-30">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <span className="text-lume-card font-semibold tabular-nums">{year}</span>
        <button type="button" disabled={idx <= 0} onClick={() => go(years[idx - 1])} aria-label="Próximo ano" className="grid size-10 place-items-center rounded-full text-fg-2 hover:bg-surface-2 disabled:opacity-30">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      {empty ? (
        <Block title={`Resumo de ${year}`}>
          <Muted>Nenhum lançamento em {year}.</Muted>
        </Block>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-8">
          <div className="min-w-0 space-y-6">
            <div className="grid grid-cols-2 gap-3 [&>*]:min-w-0">
              <Stat label="Entradas" value={formatCents(s.incomeCents)} />
              <Stat label="Saídas" value={formatCents(s.expenseCents)} />
              <Stat label="Resultado" value={formatCents(s.resultCents)} tone={s.resultCents < 0 ? 'text-danger' : 'text-success'} />
              <Stat label="Guardou" value={s.savedPct === null ? '—' : `${s.savedPct}%`} hint="das entradas" />
            </div>
            <Block title="Mês a mês">
              <YearBars months={s.months} />
            </Block>
          </div>
          <div className="min-w-0 space-y-6">
            <Block title="Onde foi o dinheiro" aside={s.avgExpenseCents ? `média de ${formatCents(s.avgExpenseCents)}/mês` : undefined}>
              {s.categories.length ? <RankList rows={s.categories.slice(0, 8)} label="Gastos por categoria no ano" /> : <Muted>Sem gastos em {year}.</Muted>}
              {s.topMonth ? (
                <p className="border-t border-line pt-3 text-lume-body text-fg-2">
                  Mês de mais gastos: <b className="font-semibold text-fg">{monthTitle(s.topMonth.month)}</b> ({formatCents(s.topMonth.expenseCents)})
                </p>
              ) : null}
            </Block>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, tone = 'text-fg', hint }: { label: string; value: string; tone?: string; hint?: string }) {
  return (
    <div className="rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-3">
      <p className="text-lume-aux font-medium uppercase tracking-[0.08em] text-fg-3">{label}</p>
      <p className={`mt-1 truncate text-lume-section font-semibold tabular-nums ${tone}`}>{value}</p>
      {hint ? <p className="text-lume-aux text-fg-3">{hint}</p> : null}
    </div>
  )
}

/** Duas séries (entradas e saídas) por mês: barras finas lado a lado, legenda e valores ao tocar. */
function YearBars({ months }: { months: YearMonth[] }) {
  const [active, setActive] = useState(() => {
    const last = [...months].reverse().find((m) => m.incomeCents || m.expenseCents)
    return last?.month ?? months[0].month
  })
  const max = Math.max(1, ...months.flatMap((m) => [m.incomeCents, m.expenseCents]))
  const shown = months.find((m) => m.month === active) ?? months[0]
  const h = (c: number) => (c ? `${Math.max(2, (c * 100) / max)}%` : '0%')
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-lume-aux text-fg-2">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: INCOME }} aria-hidden />Entradas</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: EXPENSE }} aria-hidden />Saídas</span>
      </div>
      <p className="mt-3 text-lume-body text-fg-2" aria-live="polite">
        {monthTitle(shown.month)}: entradas <b className="font-semibold text-fg tabular-nums">{formatCents(shown.incomeCents)}</b> · saídas <b className="font-semibold text-fg tabular-nums">{formatCents(shown.expenseCents)}</b>
      </p>
      <div className="mt-4 flex h-36 items-end gap-1 border-b border-line sm:gap-2" aria-hidden>
        {months.map((m) => {
          const on = m.month === active
          return (
            <button key={m.month} type="button" tabIndex={-1} onMouseEnter={() => setActive(m.month)} onClick={() => setActive(m.month)}
              className={`flex h-full flex-1 items-end justify-center gap-[2px] rounded-t-md transition ${on ? 'bg-surface-2' : ''}`}>
              <span className="w-full max-w-2.5 rounded-t-[4px]" style={{ height: h(m.incomeCents), background: INCOME }} />
              <span className="w-full max-w-2.5 rounded-t-[4px]" style={{ height: h(m.expenseCents), background: EXPENSE }} />
            </button>
          )
        })}
      </div>
      <div className="mt-1.5 flex gap-1 text-[0.65rem] text-fg-3 sm:gap-2 sm:text-lume-aux" aria-hidden>
        {months.map((m) => (
          <span key={m.month} className={`flex-1 text-center ${m.month === active ? 'font-semibold text-fg' : ''}`}>{SHORT[Number(m.month.slice(5)) - 1]}</span>
        ))}
      </div>
      <div className="sr-only">
      <table>
        <caption>Entradas e saídas por mês</caption>
        <thead>
          <tr><th scope="col">Mês</th><th scope="col">Entradas</th><th scope="col">Saídas</th></tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.month}>
              <th scope="row">{monthName(m.month)}</th>
              <td>{formatCents(m.incomeCents)}</td>
              <td>{formatCents(m.expenseCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  )
}
