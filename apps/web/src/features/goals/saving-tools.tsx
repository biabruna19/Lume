import { ArrowDownCircle, ArrowUpCircle, Calculator, Trash2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'

import { SectionTitle } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { parseMoneyInput } from '@/features/finance/money-input'
import { isDay, type Day } from '@/features/planner/days'
import { monthNames } from '@/lib/dates'
import { formatCents } from '@/lib/money'

import { dayText } from './goal-text'
import { recentMonthlyPace, savingPlan, simulate } from './goal-math'
import { contributionsStore, GOAL_LIMITS, type Contribution, type Goal } from './goals-store'

const inputClass = 'block min-h-12 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 text-base text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none'
const monthYear = (d: Day) => `${monthNames[Number(d.slice(5, 7)) - 1].toLowerCase()} de ${d.slice(0, 4)}`
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Registrar aporte (ou retirada) numa meta financeira. */
export function ContributionForm({ goal, today }: { goal: Goal; today: Day }) {
  const id = useId()
  const [withdraw, setWithdraw] = useState(false)
  const [amount, setAmount] = useState('')
  const [on, setOn] = useState(today)
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const cents = parseMoneyInput(amount)
    if (!cents) return setMsg({ ok: false, text: 'Informe um valor, por exemplo 250,00.' })
    if (!isDay(on) || on > today) return setMsg({ ok: false, text: 'Escolha uma data até hoje.' })
    try {
      contributionsStore.add({ goalId: goal.id, amountCents: withdraw ? -cents : cents, on, note })
      setMsg({ ok: true, text: `${withdraw ? 'Retirada' : 'Aporte'} de ${formatCents(cents)} registrado.` })
      setAmount('')
      setNote('')
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Não foi possível registrar.' })
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3" aria-label="Registrar aporte">
      <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1" role="group" aria-label="Tipo de movimento">
        {[false, true].map((w) => (
          <button key={String(w)} type="button" onClick={() => setWithdraw(w)} aria-pressed={withdraw === w}
            className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-full text-lume-body font-medium transition ${withdraw === w ? 'bg-accent text-on-accent' : 'text-fg-2 hover:text-fg'}`}>
            {w ? <ArrowUpCircle className="size-4" aria-hidden /> : <ArrowDownCircle className="size-4" aria-hidden />} {w ? 'Retirar' : 'Guardar'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label className="sr-only" htmlFor={`${id}-v`}>Valor</label>
        <input id={`${id}-v`} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setMsg(null) }} placeholder="Valor, ex.: 250,00" className={inputClass} />
        <label className="sr-only" htmlFor={`${id}-d`}>Data</label>
        <input id={`${id}-d`} type="date" value={on} max={today} onChange={(e) => setOn(e.target.value)} className={`${inputClass} w-[9.5rem] px-3`} />
      </div>
      <label className="sr-only" htmlFor={`${id}-n`}>Observação</label>
      <input id={`${id}-n`} value={note} maxLength={GOAL_LIMITS.note} onChange={(e) => setNote(e.target.value)} placeholder="Observação (opcional)" className={inputClass} />
      <button type="submit" className="lume-grad-button min-h-11 w-full rounded-full text-lume-body font-medium text-white shadow-[var(--lume-shadow-glow)]">
        {withdraw ? 'Registrar retirada' : 'Registrar aporte'}
      </button>
      {msg ? <p role={msg.ok ? 'status' : 'alert'} className={`text-lume-body ${msg.ok ? 'text-fg-2' : 'text-[var(--lume-danger)]'}`}>{msg.text}</p> : null}
      <p className="text-lume-aux text-fg-3">O aporte registra quanto você separou para a meta. Ele não cria um lançamento nas Finanças.</p>
    </form>
  )
}

/** Quanto guardar até o prazo + simulação "se eu guardar X por semana/mês". */
export function SavingPlanCard({ goal, remainingCents, contributions, today }: { goal: Goal; remainingCents: number; contributions: Contribution[]; today: Day }) {
  const id = useId()
  const plan = savingPlan(remainingCents, today, goal.targetOn)
  const pace = recentMonthlyPace(goal.id, contributions, today)
  const [every, setEvery] = useState<'week' | 'month'>('month')
  const [amount, setAmount] = useState('')
  const cents = parseMoneyInput(amount)
  const sim = cents ? simulate(remainingCents, cents, every, today, goal.targetOn) : null
  const paceSim = pace ? simulate(remainingCents, pace, 'month', today, goal.targetOn) : null

  if (remainingCents <= 0) return null
  return (
    <LumeSurface radius="lg" className="space-y-4 p-4 sm:p-5">
      <SectionTitle><span className="inline-flex items-center gap-2"><Calculator className="size-5 text-accent-2" aria-hidden />Quanto guardar</span></SectionTitle>
      {plan?.status === 'ok' ? (
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Por mês" value={formatCents(plan.perMonthCents)} hint={plural(plan.months, 'mês até o prazo', 'meses até o prazo')} />
          <Stat label="Por semana" value={formatCents(plan.perWeekCents)} hint={plural(plan.weeks, 'semana', 'semanas')} />
        </div>
      ) : plan?.status === 'late' ? (
        <p className="text-lume-body text-[var(--lume-coral)]">O prazo passou há {plural(plan.days, 'dia', 'dias')} e faltam {formatCents(remainingCents)}. Que tal escolher um novo prazo?</p>
      ) : (
        <p className="text-lume-body text-fg-2">Defina um prazo para saber quanto guardar por mês ou por semana. Faltam {formatCents(remainingCents)}.</p>
      )}
      {paceSim ? (
        <p className="text-lume-body text-fg-2">
          No seu ritmo recente (cerca de {formatCents(pace)} por mês), você chega lá em {monthYear(paceSim.finishOn)}
          {paceSim.meetsDeadline === false ? ', depois do prazo.' : paceSim.meetsDeadline ? ', dentro do prazo.' : '.'}
        </p>
      ) : null}

      <div className="space-y-2 border-t border-line pt-4">
        <p className="text-lume-body font-medium">Simular</p>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <label className="sr-only" htmlFor={id}>Valor a guardar</label>
          <input id={id} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Se eu guardar…" className={inputClass} />
          <div className="grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1" role="group" aria-label="A cada">
            {(['week', 'month'] as const).map((e) => (
              <button key={e} type="button" onClick={() => setEvery(e)} aria-pressed={every === e}
                className={`min-h-9 rounded-full px-3 text-lume-aux font-medium transition ${every === e ? 'bg-accent text-on-accent' : 'text-fg-2 hover:text-fg'}`}>
                {e === 'week' ? 'por semana' : 'por mês'}
              </button>
            ))}
          </div>
        </div>
        <p className="min-h-6 text-lume-body text-fg-2" aria-live="polite">
          {sim ? (
            <>
              Em {plural(sim.periods, every === 'week' ? 'semana' : 'mês', every === 'week' ? 'semanas' : 'meses')} você chega lá, por volta de <b className="font-semibold text-fg">{dayText(sim.finishOn, today)}</b>
              {sim.meetsDeadline === false ? <span className="text-[var(--lume-coral)]">, depois do prazo</span> : sim.meetsDeadline ? <span className="text-[var(--lume-chart-income)]">, dentro do prazo</span> : null}.
            </>
          ) : amount.trim() && !cents ? 'Valor inválido.' : amount.trim() ? 'Com esse valor levaria mais de 100 anos.' : 'Digite um valor para ver quando você chega lá.'}
        </p>
      </div>
    </LumeSurface>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-[var(--lume-radius-md)] border border-line bg-surface-2 px-4 py-3">
      <p className="text-lume-aux text-fg-3">{label}</p>
      <p className="mt-0.5 text-lume-section font-semibold tabular-nums">{value}</p>
      <p className="text-lume-aux text-fg-3">{hint}</p>
    </div>
  )
}

/** Histórico de aportes e retiradas (tocar na lixeira desfaz um registro errado). */
export function ContributionList({ items, today }: { items: Contribution[]; today: Day }) {
  const [all, setAll] = useState(false)
  if (!items.length) return <p className="text-lume-body text-fg-3">Nenhum aporte ainda.</p>
  const shown = all ? items : items.slice(0, 5)
  return (
    <div className="space-y-2">
      <ul className="divide-y divide-line rounded-[var(--lume-radius-md)] border border-line">
        {shown.map((c) => (
          <li key={c.id} className="flex items-center gap-3 py-2 pl-4 pr-1">
            <span className="min-w-0 flex-1">
              <span className="block text-lume-body">{c.amountCents > 0 ? 'Aporte' : 'Retirada'}{c.note ? <span className="text-fg-3"> · {c.note}</span> : null}</span>
              <span className="block text-lume-aux text-fg-3">{dayText(c.on, today)}</span>
            </span>
            <span className={`shrink-0 whitespace-nowrap text-lume-body font-medium tabular-nums ${c.amountCents > 0 ? 'text-[var(--lume-chart-income)]' : 'text-[var(--lume-coral)]'}`}>
              {c.amountCents > 0 ? '+' : '−'}{formatCents(Math.abs(c.amountCents))}
            </span>
            <button type="button" onClick={() => contributionsStore.remove(c.id)} aria-label={`Apagar ${c.amountCents > 0 ? 'aporte' : 'retirada'} de ${formatCents(Math.abs(c.amountCents))} em ${dayText(c.on, today)}`}
              className="grid size-10 shrink-0 place-items-center rounded-full text-fg-3 hover:text-[var(--lume-danger)]">
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {items.length > 5 ? (
        <button type="button" onClick={() => setAll(!all)} className="min-h-10 text-lume-body font-medium text-accent-2 hover:text-fg">{all ? 'Mostrar menos' : `Ver todos (${items.length})`}</button>
      ) : null}
    </div>
  )
}
