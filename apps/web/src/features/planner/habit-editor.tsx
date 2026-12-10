import { Minus, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Field } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { LumeButton } from '@/components/visual/LumeButton'

import { ColorPicker } from './color-picker'
import { habitIcon } from './habit-icons'
import { HABIT_ICONS, HABIT_LIMITS, habitsStore, parseSchedule, type Habit, type HabitIcon, type HabitInput, type Schedule } from './habits'
import type { ListColor } from './tasks-store'

export type HabitTarget = Habit | (Partial<HabitInput> & { template?: true }) | null

export function HabitEditorSheet({ target, onClose }: { target: HabitTarget; onClose: () => void }) {
  const editing = target && 'id' in target ? target : undefined
  return (
    <Sheet open={!!target} onClose={onClose} title={editing ? 'Editar hábito' : 'Novo hábito'}>
      {target ? <HabitForm key={editing?.id ?? 'new'} habit={editing} draft={editing ? {} : (target as Partial<HabitInput>)} onDone={onClose} /> : null}
    </Sheet>
  )
}

type Kind = Schedule['kind']

function HabitForm({ habit, draft, onDone }: { habit?: Habit; draft: Partial<HabitInput>; onDone: () => void }) {
  const initial = habit ? parseSchedule(habit.schedule)! : (draft.schedule ?? { kind: 'daily' as const })
  const [name, setName] = useState(habit?.name ?? draft.name ?? '')
  const [icon, setIcon] = useState<HabitIcon>(habit?.icon ?? draft.icon ?? 'heart')
  const [color, setColor] = useState<ListColor>(habit?.color ?? draft.color ?? 'violeta')
  const [kind, setKind] = useState<Kind>(initial.kind)
  const [days, setDays] = useState<number[]>(initial.kind === 'days' ? initial.days : [1, 2, 3, 4, 5])
  const [times, setTimes] = useState(initial.kind === 'weekly' ? initial.times : 3)
  const [target, setTarget] = useState(habit?.target ?? draft.target ?? 1)
  const [unit, setUnit] = useState(habit?.unit ?? draft.unit ?? '')
  const [error, setError] = useState('')

  const save = (e: FormEvent) => {
    e.preventDefault()
    const schedule: Schedule = kind === 'daily' ? { kind } : kind === 'days' ? { kind, days } : { kind, times }
    if (kind === 'days' && !days.length) return setError('Escolha pelo menos um dia.')
    const input: HabitInput = { name, icon, color, schedule, target, unit: target > 1 ? unit : '' }
    try {
      if (habit) habitsStore.update(habit.id, input)
      else habitsStore.add(input)
      onDone()
    } catch (err) {
      setError(err instanceof Error && err.message !== 'Hábito inválido' ? err.message : 'Dê um nome ao hábito.')
    }
  }

  const seg = (k: Kind, label: string) => (
    <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k}
      className={`min-h-10 rounded-[var(--lume-radius-sm)] px-2 text-lume-aux font-medium transition ${kind === k ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
      {label}
    </button>
  )

  return (
    <form onSubmit={save} className="space-y-4 pb-2">
      <Field label="Hábito" value={name} maxLength={HABIT_LIMITS.name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Ex.: Beber água, Ler, Treinar" autoFocus={!habit} required />

      <fieldset>
        <legend className="mb-2.5 text-lume-body font-medium">Ícone</legend>
        <div className="grid grid-cols-5 gap-2">
          {HABIT_ICONS.map((k) => {
            const { icon: Icon, label } = habitIcon[k]
            return (
              <button key={k} type="button" onClick={() => setIcon(k)} aria-pressed={icon === k} aria-label={label} title={label}
                className={`grid h-11 place-items-center rounded-[var(--lume-radius-sm)] transition ${icon === k ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2 hover:text-fg'}`}>
                <Icon className="size-5" aria-hidden />
              </button>
            )
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2.5 text-lume-body font-medium">Frequência</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {seg('daily', 'Todo dia')}
          {seg('days', 'Dias da semana')}
          {seg('weekly', 'Vezes por semana')}
        </div>
        {kind === 'days' ? (
          <div className="flex justify-between gap-1" role="group" aria-label="Dias">
            {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((l, d) => (
              <button key={d} type="button" onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort())} aria-pressed={days.includes(d)}
                aria-label={['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][d]}
                className={`grid size-10 place-items-center rounded-full text-lume-body font-medium transition ${days.includes(d) ? 'bg-accent text-on-accent' : 'border border-line bg-surface-2 text-fg-2'}`}>
                {l}
              </button>
            ))}
          </div>
        ) : null}
        {kind === 'weekly' ? (
          <Stepper label="Vezes por semana" value={times} min={1} max={7} onChange={setTimes} suffix={times === 1 ? 'vez por semana' : 'vezes por semana'} />
        ) : null}
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="mb-2.5 text-lume-body font-medium">Meta do dia</legend>
        <Stepper label="Meta do dia" value={target} min={1} max={HABIT_LIMITS.target} onChange={setTarget} suffix={target === 1 ? 'vez (só marcar)' : unit || 'vezes'} />
        {target > 1 ? <Field label="Unidade (opcional)" value={unit} maxLength={HABIT_LIMITS.unit} onChange={(e) => setUnit(e.target.value)} placeholder="Ex.: copos, páginas, minutos" /> : null}
      </fieldset>

      <ColorPicker value={color} onChange={setColor} />

      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" className="w-full">{habit ? 'Salvar' : 'Criar hábito'}</LumeButton>
    </form>
  )
}

function Stepper({ label, value, min, max, onChange, suffix }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void; suffix: string }) {
  return (
    <div className="flex items-center gap-3" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Diminuir"
        className="grid size-11 place-items-center rounded-full border border-line bg-surface-2 text-fg-2 disabled:opacity-40">
        <Minus className="size-4" aria-hidden />
      </button>
      <input type="number" inputMode="numeric" min={min} max={max} value={value} aria-label={label}
        onChange={(e) => { const n = Number(e.target.value); if (Number.isInteger(n)) onChange(Math.max(min, Math.min(max, n))) }}
        className="h-11 w-16 rounded-[var(--lume-radius-sm)] border border-line bg-surface text-center text-lume-card font-semibold tabular-nums text-fg focus:border-accent focus:outline-none" />
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Aumentar"
        className="grid size-11 place-items-center rounded-full border border-line bg-surface-2 text-fg-2 disabled:opacity-40">
        <Plus className="size-4" aria-hidden />
      </button>
      <span className="text-lume-body text-fg-2">{suffix}</span>
    </div>
  )
}
