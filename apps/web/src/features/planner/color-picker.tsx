import { Check } from 'lucide-react'

import { listColorValue } from './task-style'
import { LIST_COLORS, type ListColor } from './tasks-store'

/** Escolha de cor (as mesmas das listas). */
export function ColorPicker({ value, onChange, label = 'Cor' }: { value: ListColor | null; onChange: (c: ListColor) => void; label?: string }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-lume-body font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2.5">
        {LIST_COLORS.map((c) => (
          <button key={c} type="button" onClick={() => onChange(c)} aria-pressed={value === c} aria-label={c}
            className={`grid size-10 place-items-center rounded-full transition ${value === c ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface' : ''}`}
            style={{ background: listColorValue[c] }}>
            {value === c ? <Check className="size-4 text-white" strokeWidth={3} aria-hidden /> : null}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
