import { ArrowDown, ArrowUp, Check, ChevronDown, Clock, Pause, Play, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeSurface } from '@/components/visual/LumeSurface'

import { ColorPicker } from './color-picker'
import type { Day } from './days'
import { newId } from './local-collection'
import { describeDays, ROUTINE_LIMITS, routineLogs, routineProgress, routinesStore, type Routine } from './routines'
import { listColorValue } from './task-style'
import type { ListColor } from './tasks-store'

const DAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Rotina do dia: passos para marcar, com progresso. */
export function RoutineCard({ routine, done, day, onEdit, defaultOpen = false }: { routine: Routine; done: string[]; day: Day; onEdit: (r: Routine) => void; defaultOpen?: boolean }) {
  const p = routineProgress(routine, done)
  const [open, setOpen] = useState(defaultOpen && !p.complete)
  const color = listColorValue[routine.color]
  return (
    <LumeSurface radius="md" className="overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="h-9 w-1 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="min-w-0 flex-1">
            <span className={`block truncate text-lume-card font-medium ${p.complete ? 'text-fg-2' : ''}`}>{routine.name}</span>
            <span className="flex items-center gap-2 text-lume-aux text-fg-3">
              {routine.time ? <span className="inline-flex items-center gap-0.5 tabular-nums"><Clock className="size-3" aria-hidden />{routine.time}</span> : null}
              <span>{p.complete ? 'Concluída' : `${p.done} de ${p.total} passos`}</span>
            </span>
          </span>
          {p.complete ? <Check className="size-5 text-[var(--lume-chart-income)]" aria-label="Concluída" /> : null}
          <ChevronDown className={`size-4 shrink-0 text-fg-3 transition ${open ? 'rotate-180' : ''}`} aria-hidden />
        </button>
      </div>
      <div className="h-1 bg-surface-2" aria-hidden><div className="h-full transition-[width] duration-500" style={{ width: `${(p.done / p.total) * 100}%`, background: color }} /></div>
      {open ? (
        <div className="space-y-1 px-3 py-2.5">
          {routine.steps.map((s) => {
            const ok = done.includes(s.id)
            return (
              <label key={s.id} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-[var(--lume-radius-sm)] px-2 hover:bg-surface-2">
                <input type="checkbox" checked={ok} onChange={() => routineLogs.toggle(routine.id, s.id, day)} className="size-[1.1rem] shrink-0 accent-[var(--accent)]" />
                <span className={`text-lume-body ${ok ? 'text-fg-3 line-through' : ''}`}>{s.title}</span>
              </label>
            )
          })}
          <button type="button" onClick={() => onEdit(routine)} className="ml-2 inline-flex min-h-9 items-center text-lume-aux font-medium text-accent-2 hover:text-fg">Editar rotina</button>
        </div>
      ) : null}
    </LumeSurface>
  )
}

export type RoutineTarget = Routine | 'new' | null

export function RoutineEditorSheet({ target, onClose }: { target: RoutineTarget; onClose: () => void }) {
  const routine = target && target !== 'new' ? target : undefined
  return (
    <Sheet open={!!target} onClose={onClose} title={routine ? 'Editar rotina' : 'Nova rotina'}>
      {target ? <RoutineForm key={routine?.id ?? 'new'} routine={routine} onDone={onClose} /> : null}
    </Sheet>
  )
}

function RoutineForm({ routine, onDone }: { routine?: Routine; onDone: () => void }) {
  const [name, setName] = useState(routine?.name ?? '')
  const [time, setTime] = useState(routine?.time ?? '')
  const [days, setDays] = useState<number[]>(routine?.days ?? [1, 2, 3, 4, 5])
  const [steps, setSteps] = useState(routine?.steps ?? [])
  const [newStep, setNewStep] = useState('')
  const [color, setColor] = useState<ListColor>(routine?.color ?? 'violeta')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)

  const addStep = () => {
    const t = newStep.trim()
    if (!t || steps.length >= ROUTINE_LIMITS.steps) return
    setSteps([...steps, { id: newId(), title: t.slice(0, ROUTINE_LIMITS.step) }])
    setNewStep('')
  }
  const moveStep = (i: number, d: -1 | 1) => {
    const next = [...steps]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setSteps(next)
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    const all = newStep.trim() ? [...steps, { id: newId(), title: newStep.trim() }] : steps
    try {
      const input = { name, time: time || null, days, steps: all, color }
      if (routine) routinesStore.update(routine.id, input)
      else routinesStore.add(input)
      onDone()
    } catch (err) {
      setError(!name.trim() ? 'Dê um nome à rotina.' : err instanceof Error ? err.message : 'Não foi possível salvar.')
    }
  }
  const preset = (d: number[]) => (
    <button type="button" onClick={() => setDays(d)} className="min-h-8 rounded-full border border-line bg-surface-2 px-3 text-lume-aux font-medium text-fg-2 hover:text-fg">
      {describeDays(d)}
    </button>
  )

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <div className="grid grid-cols-[1.6fr_1fr] gap-3">
        <Field label="Rotina" value={name} maxLength={ROUTINE_LIMITS.name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Ex.: Manhã" autoFocus={!routine} required />
        <Field label="Horário" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-lume-body font-medium">Dias</legend>
        <div className="flex justify-between gap-1" role="group" aria-label="Dias da semana">
          {'DSTQQSS'.split('').map((l, d) => (
            <button key={d} type="button" onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort())} aria-pressed={days.includes(d)} aria-label={DAY_NAMES[d]}
              className={`grid size-10 place-items-center rounded-full text-lume-body font-medium transition ${days.includes(d) ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2'}`}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">{preset([0, 1, 2, 3, 4, 5, 6])}{preset([1, 2, 3, 4, 5])}{preset([0, 6])}</div>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-2 text-lume-body font-medium">Passos</legend>
        {steps.length ? (
          <ol className="space-y-1">
            {steps.map((s, i) => (
              <li key={s.id} className="flex items-center gap-1 rounded-[var(--lume-radius-sm)] bg-surface-2 py-1 pl-3 pr-1">
                <span className="w-5 shrink-0 text-lume-aux text-fg-3 tabular-nums">{i + 1}.</span>
                <span className="min-w-0 flex-1 truncate text-lume-body">{s.title}</span>
                <button type="button" onClick={() => moveStep(i, -1)} disabled={i === 0} aria-label={`Subir ${s.title}`} className="grid size-9 place-items-center rounded-full text-fg-3 hover:text-fg disabled:opacity-30"><ArrowUp className="size-4" aria-hidden /></button>
                <button type="button" onClick={() => moveStep(i, 1)} disabled={i === steps.length - 1} aria-label={`Descer ${s.title}`} className="grid size-9 place-items-center rounded-full text-fg-3 hover:text-fg disabled:opacity-30"><ArrowDown className="size-4" aria-hidden /></button>
                <button type="button" onClick={() => setSteps(steps.filter((x) => x.id !== s.id))} aria-label={`Remover ${s.title}`} className="grid size-9 place-items-center rounded-full text-fg-3 hover:text-fg"><X className="size-4" aria-hidden /></button>
              </li>
            ))}
          </ol>
        ) : null}
        <div className="flex gap-2">
          <input value={newStep} onChange={(e) => setNewStep(e.target.value)} maxLength={ROUTINE_LIMITS.step}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addStep() } }}
            placeholder={steps.length ? 'Próximo passo' : 'Ex.: Alongar 5 minutos'} aria-label="Novo passo" enterKeyHint="done"
            className="min-h-11 min-w-0 flex-1 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none" />
          <button type="button" onClick={addStep} disabled={!newStep.trim()} aria-label="Adicionar passo"
            className="grid size-11 shrink-0 place-items-center rounded-[var(--lume-radius-md)] border border-line bg-surface-2 text-fg-2 hover:text-fg disabled:opacity-40">
            <Plus className="size-5" aria-hidden />
          </button>
        </div>
      </fieldset>
      <ColorPicker value={color} onChange={setColor} />
      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" className="w-full">{routine ? 'Salvar' : 'Criar rotina'}</LumeButton>
      {routine ? (
        <div className="flex flex-wrap justify-center gap-1">
          <LumeButton type="button" variant="link" onClick={() => { routinesStore.setArchived(routine.id, !routine.archivedAt); onDone() }}>
            {routine.archivedAt ? <><Play className="size-4" aria-hidden /> Retomar</> : <><Pause className="size-4" aria-hidden /> Pausar</>}
          </LumeButton>
          <LumeButton type="button" variant="link" className="!text-[var(--lume-danger)]" onClick={() => (confirm ? (routinesStore.remove(routine.id), onDone()) : setConfirm(true))}>
            <Trash2 className="size-4" aria-hidden /> {confirm ? 'Confirmar exclusão' : 'Excluir'}
          </LumeButton>
        </div>
      ) : null}
    </form>
  )
}
