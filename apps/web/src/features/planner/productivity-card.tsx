import { TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'

import { LumeSurface } from '@/components/visual/LumeSurface'

import { toDate, type Day } from './days'
import type { WeekStats } from './productivity'

const LETTERS = 'DSTQQSS'
const NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Produtividade da semana: tarefas concluídas por dia (uma série) e indicadores. */
export function ProductivityCard({ stats, today }: { stats: WeekStats; today: Day }) {
  const [active, setActive] = useState<Day | null>(null)
  const max = Math.max(1, ...stats.days.map((d) => d.count))
  const diff = stats.done - stats.previous
  const shown = stats.days.find((d) => d.day === active)
  return (
    <LumeSurface radius="lg" className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lume-section font-semibold">Produtividade</h2>
          <p className="text-lume-aux text-fg-2" aria-live="polite">
            {shown
              ? `${NAMES[toDate(shown.day).getDay()]}: ${shown.count} ${shown.count === 1 ? 'concluída' : 'concluídas'}`
              : `${stats.done} ${stats.done === 1 ? 'tarefa concluída' : 'tarefas concluídas'} na semana`}
          </p>
        </div>
        {stats.done || stats.previous ? (
          <p className="inline-flex shrink-0 items-center gap-1 text-lume-aux text-fg-2">
            {diff >= 0 ? <TrendingUp className="size-4 text-[var(--lume-chart-income)]" aria-hidden /> : <TrendingDown className="size-4 text-[var(--lume-coral)]" aria-hidden />}
            {diff === 0 ? 'igual à anterior' : `${diff > 0 ? '+' : ''}${diff} vs. anterior`}
          </p>
        ) : null}
      </div>
      <div aria-hidden>
        <div className="flex h-24 items-end gap-2 border-b border-line">
          {stats.days.map((d) => (
            <button key={d.day} type="button" tabIndex={-1} onMouseEnter={() => setActive(d.day)} onMouseLeave={() => setActive(null)} onClick={() => setActive(active === d.day ? null : d.day)}
              className="flex h-full flex-1 items-end justify-center">
              <span className="w-full max-w-6 rounded-t-[4px] transition-[height] duration-500"
                style={{ height: d.count ? `${(d.count / max) * 100}%` : '2px', background: d.day === today ? 'var(--lume-grad-bar)' : 'var(--accent-mid)', opacity: d.count ? (active && active !== d.day ? 0.45 : 1) : 0.35 }} />
            </button>
          ))}
        </div>
        <div className="mt-1.5 flex gap-2 text-lume-aux text-fg-3">
          {stats.days.map((d, i) => (
            <span key={d.day} className={`flex-1 text-center ${d.day === today ? 'font-semibold text-fg' : ''}`}>{LETTERS[i]}</span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>Tarefas concluídas por dia</caption>
        <tbody>
          {stats.days.map((d) => (
            <tr key={d.day}><th scope="row">{NAMES[toDate(d.day).getDay()]}</th><td>{d.count}</td></tr>
          ))}
        </tbody>
      </table>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <Metric label="Sem. anterior" value={String(stats.previous)} />
        <Metric label="No prazo" value={stats.onTimePct === null ? '—' : `${stats.onTimePct}%`} />
        <Metric label="Hábitos" value={stats.habitsPct === null ? '—' : `${stats.habitsPct}%`} />
      </dl>
    </LumeSurface>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--lume-radius-sm)] bg-surface-2 px-2 py-2">
      <dt className="text-[0.6875rem] text-fg-3">{label}</dt>
      <dd className="text-lume-card font-semibold tabular-nums">{value}</dd>
    </div>
  )
}
