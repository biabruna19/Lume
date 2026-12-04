import { CalendarDays, Check, Clock, Pencil, Plus, Repeat, Undo2 } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { dayOf, type Day } from './days'
import { parseTask, shortDay } from './parse-task'
import { describeRecurrence, parseRRule } from './recurrence'
import { openTaskEditor } from './task-editor-store'
import { ListDot, PriorityFlag } from './task-meta'
import { priorityLabel } from './task-style'
import { tasksStore, useTaskLists, type Task, type TaskInput } from './tasks-store'

/**
 * Criar tarefa escrevendo ("Ligar para o banco amanhã às 15h"). Mostra como o
 * texto foi entendido antes de salvar. `defaultDue`: data usada quando o texto
 * não diz quando (ex.: na aba Hoje, hoje).
 */
export function QuickTask({ defaultDue, autoFocus, label = 'Nova tarefa', extra }: { defaultDue?: Day | 'hoje'; autoFocus?: boolean; label?: string; extra?: Partial<TaskInput> }) {
  const lists = useTaskLists()
  const id = useId()
  const [text, setText] = useState('')
  const [saved, setSaved] = useState<Task | null>(null)
  const [today] = useState(() => dayOf(new Date()))
  const parsed = parseTask(text, { lists })
  const fallback = defaultDue === 'hoje' ? today : defaultDue
  const draft = parsed && !parsed.dueOn && fallback ? { ...parsed, dueOn: fallback } : parsed
  const list = lists.find((l) => l.id === draft?.listId)
  const rule = parseRRule(draft?.recurrence)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!draft) return
    setSaved(tasksStore.add({ ...draft, ...extra }))
    setText('')
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <label htmlFor={id} className="text-lume-aux font-medium uppercase tracking-[0.08em] text-fg-2">{label}</label>
      <div className="flex items-center gap-2 rounded-[var(--lume-radius-md)] border border-[color-mix(in_oklab,var(--accent-mid)_35%,transparent)] bg-surface p-1.5 pl-4 shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_10%,transparent)] transition focus-within:border-accent-mid">
        <input id={id} value={text} autoFocus={autoFocus} autoComplete="off" enterKeyHint="done" maxLength={300}
          onChange={(e) => { setText(e.target.value); setSaved(null) }}
          placeholder='Ex.: "Ligar para o banco amanhã às 15h"'
          className="min-w-0 flex-1 bg-transparent text-lume-card text-fg placeholder:text-fg-3 focus:outline-none" />
        <button type="submit" aria-label="Criar tarefa" disabled={!draft}
          className="lume-grad-button grid size-10 shrink-0 place-items-center rounded-[0.8rem] text-white shadow-[var(--lume-shadow-glow)] transition active:scale-95 disabled:opacity-40 disabled:shadow-none">
          <Plus className="size-5" aria-hidden />
        </button>
      </div>
      <div className="flex min-h-8 flex-wrap items-center gap-1.5 text-lume-aux" aria-live="polite">
        {saved ? (
          <>
            <span className="inline-flex min-w-0 items-center gap-1 text-fg-2">
              <Check className="size-3.5 shrink-0 text-[var(--lume-chart-income)]" aria-hidden />
              <span className="truncate">Tarefa criada: <b className="font-medium text-fg">{saved.title}</b>{saved.dueOn ? ` · ${shortDay(saved.dueOn, today)}` : ''}</span>
            </span>
            <button type="button" onClick={() => { tasksStore.remove(saved.id); setSaved(null) }} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-medium text-accent-2 hover:text-fg">
              <Undo2 className="size-3.5" aria-hidden /> Desfazer
            </button>
            <button type="button" onClick={() => openTaskEditor(saved.id)} className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 font-medium text-accent-2 hover:text-fg">
              <Pencil className="size-3.5" aria-hidden /> Detalhes
            </button>
          </>
        ) : draft ? (
          <>
            <Chip strong>{draft.title}</Chip>
            <Chip><CalendarDays className="size-3.5" aria-hidden />{draft.dueOn ? shortDay(draft.dueOn, today) : 'Sem data'}</Chip>
            {draft.dueTime ? <Chip><Clock className="size-3.5" aria-hidden />{draft.dueTime}</Chip> : null}
            {rule ? <Chip><Repeat className="size-3.5" aria-hidden />{describeRecurrence(rule, draft.dueOn)}</Chip> : null}
            {draft.priority ? <Chip><PriorityFlag priority={draft.priority} />{priorityLabel[draft.priority]}</Chip> : null}
            {list ? <Chip><ListDot color={list.color} />{list.name}</Chip> : null}
          </>
        ) : (
          <span className="text-fg-3">Escreva a tarefa e, se quiser, quando: "amanhã", "sexta 15h", "toda segunda", "!alta"{lists.length ? `, "#${lists[0].name.replace(/\s+/g, '')}"` : ''}.</span>
        )}
      </div>
    </form>
  )
}

function Chip({ children, strong }: { children: ReactNode; strong?: boolean }) {
  return (
    <span className={`inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 ${strong ? 'min-w-0 border-line-strong bg-surface-2 font-medium text-fg' : 'border-line bg-surface-2 text-fg-2'}`}>
      {strong ? <span className="truncate">{children}</span> : children}
    </span>
  )
}
