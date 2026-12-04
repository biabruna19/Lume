import { Check, Plus, X } from 'lucide-react'
import { useState } from 'react'

import { SectionTitle } from '@/components/ui/page-header'
import { newId } from '@/features/planner/local-collection'

import { GOAL_LIMITS, goalsStore, type Goal } from './goals-store'

/** Etapas da meta: marcos simples (ex.: "Tirar passaporte", "Comprar passagens"). */
export function StepsList({ goal }: { goal: Goal }) {
  const [text, setText] = useState('')
  const done = goal.steps.filter((s) => s.done).length
  const add = () => {
    const t = text.trim()
    if (!t || goal.steps.length >= GOAL_LIMITS.steps) return
    goalsStore.update(goal.id, { steps: [...goal.steps, { id: newId(), title: t.slice(0, GOAL_LIMITS.stepTitle), done: false }] })
    setText('')
  }
  return (
    <section className="space-y-3" aria-label="Etapas">
      <SectionTitle>Etapas{goal.steps.length ? <span className="ml-1.5 text-lume-body font-normal text-fg-3">{done}/{goal.steps.length}</span> : null}</SectionTitle>
      {goal.steps.length ? (
        <ul className="space-y-1.5">
          {goal.steps.map((s) => (
            <li key={s.id} className="flex items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface py-1 pl-3 pr-1">
              <button type="button" role="checkbox" aria-checked={s.done} aria-label={s.title} onClick={() => goalsStore.toggleStep(goal.id, s.id)}
                className={`grid size-[1.375rem] shrink-0 place-items-center rounded-full border-[1.5px] transition active:scale-90 ${s.done ? 'lume-grad-button border-transparent' : 'border-accent-2/70'}`}>
                {s.done ? <Check className="size-3.5 text-white" strokeWidth={3} aria-hidden /> : null}
              </button>
              <span className={`min-w-0 flex-1 py-2 text-lume-body ${s.done ? 'text-fg-3 line-through' : ''}`}>{s.title}</span>
              <button type="button" onClick={() => goalsStore.update(goal.id, { steps: goal.steps.filter((x) => x.id !== s.id) })} aria-label={`Remover etapa ${s.title}`}
                className="grid size-10 shrink-0 place-items-center rounded-full text-fg-3 hover:text-fg">
                <X className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {goal.steps.length < GOAL_LIMITS.steps ? (
        <div className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={GOAL_LIMITS.stepTitle}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }}
            placeholder="Adicionar etapa" aria-label="Nova etapa" enterKeyHint="done"
            className="min-h-11 min-w-0 flex-1 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
          <button type="button" onClick={add} disabled={!text.trim()} aria-label="Adicionar etapa"
            className="grid size-11 shrink-0 place-items-center rounded-[var(--lume-radius-md)] border border-line bg-surface-2 text-fg-2 hover:text-fg disabled:opacity-40">
            <Plus className="size-5" aria-hidden />
          </button>
        </div>
      ) : null}
    </section>
  )
}
