import { Check } from 'lucide-react'

import { LumeSurface } from '@/components/visual/LumeSurface'

/** Linha de tarefa (prancha "Meu Dia"): caixa de seleção arredondada, título e horário. */
export function TaskRow({ title, meta, done, onToggle }: { title: string; meta: string; done: boolean; onToggle: () => void }) {
  return (
    <LumeSurface radius="md" className="flex items-center gap-3.5 px-4 py-3">
      <button type="button" role="checkbox" aria-checked={done} aria-label={title} onClick={onToggle}
        className={`grid size-[1.375rem] shrink-0 place-items-center rounded-[0.45rem] border-[1.5px] transition ${done ? 'lume-grad-button border-transparent' : 'border-accent-2/70'}`}>
        {done ? <Check className="size-3.5 text-white" strokeWidth={3} aria-hidden /> : null}
      </button>
      <div className="min-w-0">
        <p className={`truncate text-lume-card font-medium ${done ? 'text-fg-2 line-through decoration-fg-3' : ''}`}>{title}</p>
        <p className="text-lume-aux text-fg-3">{meta}</p>
      </div>
    </LumeSurface>
  )
}
