import { useState, type ReactNode } from 'react'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { formatCents } from '@/lib/money'

import { monthName, monthTitle, type MonthKey, type Ranked } from './monthly-report'

/** Bloco do relatório: título, conteúdo e (opcional) texto quando vazio. */
export function Block({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <LumeSurface radius="lg" className="lume-print-avoid space-y-4 p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-lume-card font-semibold">{title}</h2>
        {aside ? <span className="text-lume-aux text-fg-3">{aside}</span> : null}
      </div>
      {children}
    </LumeSurface>
  )
}

export const Muted = ({ children }: { children: ReactNode }) => <p className="text-lume-body text-fg-3">{children}</p>

/** Lista ordenada com barra proporcional fina (estabelecimentos, formas de pagamento). */
export function RankList({ rows, label }: { rows: Ranked[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.cents))
  return (
    <ul className="space-y-3" aria-label={label}>
      {rows.map((r) => (
        <li key={r.key} className="space-y-1.5">
          <div className="flex items-baseline gap-3 text-lume-body">
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="shrink-0 text-lume-aux text-fg-3">{r.count}×</span>
            <span className="shrink-0 whitespace-nowrap font-medium tabular-nums">{formatCents(r.cents)}</span>
          </div>
          <span className="block h-1.5 rounded-full bg-surface-2" aria-hidden>
            <span className="block h-full rounded-full bg-accent-mid" style={{ width: `${Math.max(2, (r.cents * 100) / max)}%` }} />
          </span>
        </li>
      ))}
    </ul>
  )
}

const SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/**
 * Evolução dos gastos (uma série): barras finas com ponta arredondada, o mês do
 * relatório em destaque. Tocar/passar o mouse mostra o valor; a tabela fica
 * disponível para leitores de tela.
 */
export function EvolutionBars({ data, current }: { data: { month: MonthKey; cents: number }[]; current: MonthKey }) {
  const [active, setActive] = useState<MonthKey>(current)
  const max = Math.max(0, ...data.map((d) => d.cents))
  const shown = data.find((d) => d.month === active) ?? data[data.length - 1]
  return (
    <div>
      <p className="text-lume-body text-fg-2" aria-live="polite">
        {monthTitle(shown.month)}: <b className="font-semibold text-fg tabular-nums">{formatCents(shown.cents)}</b>
      </p>
      <div className="mt-4 flex h-32 items-end gap-3 border-b border-line" aria-hidden>
        {data.map((d) => {
          const on = d.month === active
          return (
            <button key={d.month} type="button" tabIndex={-1} onMouseEnter={() => setActive(d.month)} onFocus={() => setActive(d.month)} onClick={() => setActive(d.month)}
              className="flex h-full flex-1 items-end justify-center">
              <span
                className="w-full max-w-7 rounded-t-[4px] transition"
                style={{
                  height: max ? `${Math.max(2, (d.cents * 100) / max)}%` : '2%',
                  background: d.month === current ? 'var(--lume-grad-bar)' : 'var(--accent-mid)',
                  opacity: d.month === current || on ? 1 : 0.45,
                }}
              />
            </button>
          )
        })}
      </div>
      <div className="mt-1.5 flex gap-3 text-lume-aux text-fg-3" aria-hidden>
        {data.map((d) => (
          <span key={d.month} className={`flex-1 text-center ${d.month === current ? 'font-semibold text-fg' : ''}`}>{SHORT[Number(d.month.slice(5)) - 1]}</span>
        ))}
      </div>
      <table className="sr-only">
        <caption>Gastos por mês</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <th scope="row">{monthName(d.month)}</th>
              <td>{formatCents(d.cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
