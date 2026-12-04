import { Check, Flame, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'

import { Sheet } from '@/components/ui/sheet'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { LumeButton } from '@/components/visual/LumeButton'

import { addDays, toDate, weekStart, type Day } from './days'
import { habitIcon } from './habit-icons'
import { completionRate, createdOn, describeSchedule, habitIsDoneOn, habitLogs, habitsStore, isDue, parseSchedule, streak, streakText, weekCount, type Habit, type LogIndex } from './habits'
import { listColorValue } from './task-style'

const progressText = (h: Habit, value: number) => (h.target > 1 ? `${value}/${h.target}${h.unit ? ` ${h.unit}` : ''}` : value ? 'Feito' : 'A fazer')

/** Hábito no dia: tocar marca (meta 1) ou soma +1 (meta > 1). */
export function HabitRow({ habit, idx, today, onOpen }: { habit: Habit; idx: LogIndex; today: Day; onOpen: (h: Habit) => void }) {
  const value = idx.get(`${habit.id}:${today}`) ?? 0
  const done = value >= habit.target
  const s = streak(idx, habit, today)
  const sched = parseSchedule(habit.schedule)!
  const color = listColorValue[habit.color]
  const { icon: Icon } = habitIcon[habit.icon]
  const pct = Math.min(100, (value / habit.target) * 100)
  return (
    <LumeSurface radius="md" className="flex items-center gap-3 px-3.5 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-[0.8rem]" style={{ background: `color-mix(in oklab, ${color} 18%, transparent)`, color }}>
        <Icon className="size-5" aria-hidden />
      </span>
      <button type="button" onClick={() => onOpen(habit)} className="min-w-0 flex-1 text-left" aria-label={`Abrir ${habit.name}`}>
        <p className="truncate text-lume-card font-medium">{habit.name}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-lume-aux text-fg-3">
          <span className={done ? 'text-fg-2' : ''}>{progressText(habit, value)}</span>
          {sched.kind === 'weekly' ? <span>{weekCount(idx, habit, today)}/{sched.times} na semana</span> : null}
          {s.count ? <span className="inline-flex items-center gap-0.5"><Flame className="size-3 text-[var(--lume-coral)]" aria-hidden />{streakText(s)}</span> : null}
        </p>
      </button>
      <button type="button" onClick={() => habitLogs.tap(habit, today)}
        aria-label={habit.target === 1 ? `${habit.name}: ${done ? 'feito, tocar para desmarcar' : 'marcar como feito'}` : `${habit.name}: ${value} de ${habit.target}${done ? ', meta batida; tocar zera' : ', somar um'}`}
        aria-pressed={done}
        className="relative grid size-11 shrink-0 place-items-center rounded-full transition active:scale-90"
        style={{ background: done ? color : `conic-gradient(${color} ${pct}%, var(--surface-2) 0)` }}>
        <span className={`grid size-9 place-items-center rounded-full ${done ? '' : 'bg-surface'}`}>
          {done ? <Check className="size-5 text-white" strokeWidth={3} aria-hidden /> : habit.target > 1 ? <Plus className="size-4 text-fg-2" aria-hidden /> : null}
        </span>
      </button>
    </LumeSurface>
  )
}

/** Sete bolinhas da semana (dom–sáb), para a lista de hábitos. */
export function WeekDots({ habit, idx, today }: { habit: Habit; idx: LogIndex; today: Day }) {
  const start = weekStart(today)
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(start, i)
        const ok = habitIsDoneOn(idx, habit, d)
        const due = isDue(habit, d) && d >= createdOn(habit, idx)
        return (
          <span key={d} className={`grid size-5 place-items-center rounded-full text-[0.6rem] font-semibold ${d === today ? 'ring-1 ring-fg-3' : ''}`}
            style={{ background: ok ? listColorValue[habit.color] : due && d < today ? 'var(--surface-2)' : 'transparent', color: ok ? '#fff' : 'var(--fg-3)' }}>
            {'DSTQQSS'[i]}
          </span>
        )
      })}
    </div>
  )
}

const WEEKS = 6
const fmt = (d: Day) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`

/** Detalhe do hábito: sequência, taxa de cumprimento e histórico (6 semanas) editável. */
export function HabitDetailSheet({ habit, idx, today, onClose, onEdit }: { habit: Habit | null; idx: LogIndex; today: Day; onClose: () => void; onEdit: (h: Habit) => void }) {
  return (
    <Sheet open={!!habit} onClose={onClose} title={habit?.name ?? ''}>
      {habit ? <Detail habit={habit} idx={idx} today={today} onClose={onClose} onEdit={onEdit} /> : null}
    </Sheet>
  )
}

function Detail({ habit, idx, today, onClose, onEdit }: { habit: Habit; idx: LogIndex; today: Day; onClose: () => void; onEdit: (h: Habit) => void }) {
  const [confirm, setConfirm] = useState(false)
  const s = streak(idx, habit, today)
  const rate = completionRate(idx, habit, today, 30)
  const color = listColorValue[habit.color]
  const first = addDays(weekStart(today), -(WEEKS - 1) * 7)
  return (
    <div className="space-y-5 pb-2">
      <p className="text-lume-body text-fg-2">
        {describeSchedule(parseSchedule(habit.schedule)!)}
        {habit.target > 1 ? ` · meta ${habit.target}${habit.unit ? ` ${habit.unit}` : ''} por dia` : ''}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Sequência atual" value={streakText(s)} icon={<Flame className="size-4 text-[var(--lume-coral)]" aria-hidden />} />
        <Stat label="Últimos 30 dias" value={`${rate.pct}%`} hint={`${rate.done} de ${rate.expected}`} />
      </div>

      <section aria-label="Histórico">
        <p className="mb-2 text-lume-body font-medium">Histórico <span className="font-normal text-fg-3">· toque num dia para corrigir</span></p>
        <div className="grid grid-cols-7 gap-1.5 text-center text-lume-aux text-fg-3">
          {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((l, i) => <span key={i} aria-hidden>{l}</span>)}
          {Array.from({ length: WEEKS * 7 }, (_, i) => {
            const d = addDays(first, i)
            const v = idx.get(`${habit.id}:${d}`) ?? 0
            const ok = v >= habit.target
            const editable = d <= today
            const date = toDate(d)
            return (
              <button key={d} type="button" disabled={!editable}
                onClick={() => habitLogs.set(habit.id, d, ok ? 0 : habit.target)}
                aria-pressed={ok} aria-label={`${fmt(d)}: ${ok ? 'feito' : v ? `${v} de ${habit.target}` : 'não feito'}`}
                className={`grid aspect-square place-items-center rounded-[0.55rem] text-[0.7rem] tabular-nums transition ${d === today ? 'ring-1 ring-fg-2' : ''} ${editable ? '' : 'opacity-30'}`}
                style={{
                  background: ok ? color : v ? `color-mix(in oklab, ${color} 35%, var(--surface-2))` : 'var(--surface-2)',
                  color: ok ? '#fff' : isDue(habit, d) ? 'var(--fg-2)' : 'var(--fg-3)',
                }}>
                {date.getDate()}
              </button>
            )
          })}
        </div>
      </section>

      <div className="flex flex-wrap justify-center gap-1">
        <LumeButton type="button" variant="link" onClick={() => onEdit(habit)}><Pencil className="size-4" aria-hidden /> Editar</LumeButton>
        <LumeButton type="button" variant="link" onClick={() => { habitsStore.setArchived(habit.id, !habit.archivedAt); onClose() }}>
          {habit.archivedAt ? <><Play className="size-4" aria-hidden /> Retomar</> : <><Pause className="size-4" aria-hidden /> Pausar</>}
        </LumeButton>
        {confirm ? (
          <LumeButton type="button" variant="link" className="!text-[var(--lume-danger)]" onClick={() => { habitsStore.remove(habit.id); onClose() }}>
            <Trash2 className="size-4" aria-hidden /> Confirmar: apagar com o histórico
          </LumeButton>
        ) : (
          <LumeButton type="button" variant="link" className="!text-[var(--lume-danger)]" onClick={() => setConfirm(true)}>
            <Trash2 className="size-4" aria-hidden /> Excluir
          </LumeButton>
        )}
      </div>
      <p className="text-center text-lume-aux text-fg-3">Pausar tira o hábito do dia a dia e mantém o histórico.</p>
    </div>
  )
}

function Stat({ label, value, hint, icon }: { label: string; value: string; hint?: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-[var(--lume-radius-md)] border border-line bg-surface-2 px-4 py-3">
      <p className="text-lume-aux text-fg-3">{label}</p>
      <p className="mt-0.5 flex items-center gap-1 text-lume-section font-semibold tabular-nums">{icon}{value}</p>
      {hint ? <p className="text-lume-aux text-fg-3">{hint}</p> : null}
    </div>
  )
}
