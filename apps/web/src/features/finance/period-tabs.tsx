import { periodNames, type PeriodName } from './periods'

/** Seletor Mensal / Anual / Personalizado (prancha). */
export function PeriodTabs({ value, onChange }: { value: PeriodName; onChange: (v: PeriodName) => void }) {
  return (
    <div role="tablist" aria-label="Período" className="flex flex-wrap gap-2">
      {periodNames.map((p) => (
        <button key={p} type="button" role="tab" aria-selected={value === p} onClick={() => onChange(p)}
          className={`min-h-9 rounded-full px-4 text-lume-body font-medium transition ${value === p ? 'bg-accent text-on-accent shadow-[var(--lume-shadow-glow)]' : 'border border-line bg-surface text-fg-2 hover:text-fg'}`}>
          {p}
        </button>
      ))}
    </div>
  )
}
