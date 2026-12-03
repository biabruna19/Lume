import { ArrowDown, ArrowUp, ChevronRight, Eye, EyeOff } from 'lucide-react'
import { Link } from 'react-router'

import { LumeSurface } from '@/components/visual/LumeSurface'
import { formatCents } from '@/lib/money'

/**
 * Cartão "Saldo disponível" (prancha). Barras = gastos dos últimos meses.
 * Sem dados, as barras aparecem só como contorno apagado (sem valores).
 */
const GHOST = [14, 30, 22, 46, 38, 62, 52, 88]

export function BalanceCard({
  cents,
  monthly,
  trendPct,
  hidden,
  onToggleHidden,
  footer,
}: {
  cents: number
  monthly: number[]
  trendPct: number | null
  hidden: boolean
  onToggleHidden: () => void
  /** Texto do rodapé quando não há variação para mostrar. */
  footer?: string
}) {
  const max = Math.max(0, ...monthly)
  const empty = max === 0
  return (
    <LumeSurface look="feature" className="relative overflow-hidden px-5 py-4">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-lume-body text-white/80">
            Saldo disponível
            <button type="button" onClick={onToggleHidden} aria-label={hidden ? 'Mostrar saldo' : 'Ocultar saldo'} aria-pressed={hidden}
              className="-m-2 inline-flex size-9 items-center justify-center rounded-full text-white/55 hover:text-white">
              {hidden ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
            </button>
          </div>
          <p className="mt-1.5 text-lume-amount font-semibold tracking-tight" aria-live="polite">{hidden ? 'R$ ••••' : formatCents(cents)}</p>
          {trendPct !== null && !hidden ? (
            <p className="mt-3 inline-flex items-center gap-1 text-lume-body font-medium text-white/90">
              {trendPct >= 0 ? <ArrowUp className="size-4 text-[var(--lume-chart-income)]" aria-hidden /> : <ArrowDown className="size-4 text-[var(--lume-coral)]" aria-hidden />}
              {trendPct > 0 ? '+' : ''}
              {trendPct}%<span className="font-normal text-white/55">neste mês</span>
            </p>
          ) : (
            <Link to="/financas" className="mt-3 inline-flex items-center gap-0.5 text-lume-body text-white/75 hover:text-white">
              {footer ?? 'Ver finanças'} <ChevronRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
        <div aria-hidden className="flex h-[4.5rem] shrink-0 items-end gap-[5px]">
          {(empty ? GHOST : monthly).map((v, i, arr) => (
            <span
              key={i}
              className="w-[8px] rounded-t-[3px]"
              style={{
                height: empty ? `${v}%` : `${Math.max(6, (v / max) * 100)}%`,
                background: 'var(--lume-grad-bar)',
                opacity: empty ? 0.18 : 0.55 + (i / arr.length) * 0.45,
              }}
            />
          ))}
        </div>
      </div>
    </LumeSurface>
  )
}
