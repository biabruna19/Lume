import { formatCents } from '@/lib/money'

export type Slice = { label: string; pct: number; color: string; cents?: number }

/** Rosca de gastos por categoria + legenda (prancha). Vazia: anel neutro. */
export function SpendingDonut({ totalCents, caption, slices }: { totalCents: number; caption: string; slices: Slice[] }) {
  const R = 40
  const L = 2 * Math.PI * R
  const offsets = slices.map((_, i) => slices.slice(0, i).reduce((sum, s) => sum + (s.pct / 100) * L, 0))
  return (
    <div className="flex flex-col items-center gap-5 md:flex-row md:justify-center md:gap-12">
      <div className="relative grid size-44 shrink-0 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--surface-2)" strokeWidth="11" />
          {slices.map((s, i) => (
            <circle key={s.label} cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth="11"
              strokeDasharray={`${Math.max(0, (s.pct / 100) * L - (slices.length > 1 ? 1.2 : 0))} ${L}`} strokeDashoffset={-offsets[i]} />
          ))}
        </svg>
        <div className="text-center">
          <p className="text-[1.2rem] font-semibold tracking-tight">{formatCents(totalCents)}</p>
          <p className="text-lume-aux text-fg-2">{caption}</p>
        </div>
      </div>
      {slices.length ? (
        <ul className="w-full max-w-sm space-y-2.5 px-2" aria-label="Gastos por categoria">
          {slices.map((s) => (
            <li key={s.label} className="flex items-center gap-3 text-lume-body">
              <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
              <span className="flex-1 text-fg">{s.label}</span>
              <span className={`tabular-nums ${s.cents === undefined ? 'text-fg' : 'text-fg-2'}`}>{s.pct}%</span>
              {s.cents !== undefined ? <span className="w-24 text-right font-medium tabular-nums">{formatCents(s.cents)}</span> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="max-w-60 text-center text-lume-body text-fg-3 md:text-left">As categorias aparecem quando houver gastos no período.</p>
      )}
    </div>
  )
}
