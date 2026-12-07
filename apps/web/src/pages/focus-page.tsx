import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { useEffect, useState } from 'react'

import { PageHeader } from '@/components/ui/page-header'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { focusStore, formatClock, pause, PHASE_LABEL, phaseMs, remaining, reset, setLength, skip, start, tick, useFocus, type FocusPhase } from '@/features/planner/focus'
import { PlannerNav } from '@/features/planner/planner-nav'
import { useTasks } from '@/features/planner/tasks-store'

const doneText: Record<FocusPhase, string> = { focus: 'Bloco de foco concluído. Hora de uma pausa!', short: 'Pausa encerrada. Bora para o próximo bloco?', long: 'Pausa longa encerrada. Bora recomeçar?' }

/** Aviso do fim do bloco: vibra e, se o app estiver em segundo plano e houver permissão, mostra notificação. */
function announce(phase: FocusPhase) {
  navigator.vibrate?.([200, 100, 200])
  if (document.visibilityState === 'visible' || typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  void navigator.serviceWorker?.ready.then((r) => r.showNotification('LUME · Modo foco', { body: doneText[phase], tag: 'lume-focus' })).catch(() => null)
}

/** Modo foco (Pomodoro), no Planner: blocos de foco e pausas, com uma tarefa opcional. */
export function FocusPage() {
  const s = useFocus()
  const tasks = useTasks().filter((t) => !t.completedAt)
  const [now, setNow] = useState(() => Date.now())
  const [message, setMessage] = useState<string | null>(null)

  // relógio: só roda enquanto o bloco está andando
  useEffect(() => {
    const check = () => {
      const t = Date.now()
      const r = tick(focusStore.get(), t)
      if (r.state !== focusStore.get()) focusStore.set(r.state)
      if (r.finished) {
        setMessage(doneText[r.finished])
        announce(r.finished)
      }
      setNow(t)
    }
    check()
    if (s.status !== 'running') return
    const id = setInterval(check, 500)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', check)
    }
  }, [s.status])

  const left = remaining(s, now)
  const total = phaseMs(s.phase, s.focusMin)
  const pct = Math.min(1, Math.max(0, 1 - left / total))

  // tempo no título da aba enquanto roda
  useEffect(() => {
    if (s.status !== 'running') return
    const prev = document.title
    document.title = `${formatClock(left)} · ${PHASE_LABEL[s.phase]}`
    return () => {
      document.title = prev
    }
  }, [left, s.status, s.phase])

  const act = (fn: () => void) => {
    setMessage(null)
    fn()
  }
  const toggle = () =>
    act(() => {
      const t = Date.now()
      if (s.status === 'running') focusStore.set(pause(s, t))
      else {
        // primeira vez: pede para avisar quando o bloco acabar (se o aparelho permitir)
        if (typeof Notification !== 'undefined' && Notification.permission === 'default') void Notification.requestPermission().catch(() => null)
        focusStore.set(start(s, t))
      }
      setNow(t)
    })

  const R = 46
  const C = 2 * Math.PI * R
  return (
    <div className="space-y-5 lg:max-w-4xl">
      <div className="space-y-2">
        <PageHeader title="Planner" />
        <PlannerNav />
      </div>

      <LumeSurface radius="lg" className="flex flex-col items-center gap-5 px-5 py-7">
        <div className="inline-flex rounded-full border border-line p-1" role="radiogroup" aria-label="Duração do foco">
          {([25, 50] as const).map((m) => (
            <button key={m} type="button" role="radio" aria-checked={s.focusMin === m} disabled={s.status === 'running'} onClick={() => act(() => focusStore.set(setLength(s, m)))}
              className={`min-h-9 rounded-full px-4 text-lume-body font-medium transition disabled:opacity-50 ${s.focusMin === m ? 'bg-accent-soft text-fg' : 'text-fg-2 hover:text-fg'}`}>
              {m} min
            </button>
          ))}
        </div>

        <div className="relative grid size-60 place-items-center">
          <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="50" cy="50" r={R} fill="none" stroke="var(--line)" strokeWidth="3" />
            <circle cx="50" cy="50" r={R} fill="none" stroke={s.phase === 'focus' ? 'var(--accent)' : 'var(--lume-success)'} strokeWidth="3" strokeLinecap="round"
              strokeDasharray={C} strokeDashoffset={C * (1 - pct)} className="transition-[stroke-dashoffset] duration-500" />
          </svg>
          <div className="text-center">
            <p className="text-lume-aux font-medium uppercase tracking-[0.12em] text-fg-3">{PHASE_LABEL[s.phase]}</p>
            <p className="text-[3.2rem] font-semibold leading-tight tabular-nums" role="timer" aria-label={`${PHASE_LABEL[s.phase]}: ${formatClock(left)} restantes`}>{formatClock(left)}</p>
            <p className="text-lume-aux text-fg-3">Bloco {s.cycle + (s.phase === 'focus' ? 1 : 0) || 4} de 4</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button type="button" onClick={() => act(() => focusStore.set(reset(s)))} aria-label="Recomeçar o bloco" className="grid size-12 place-items-center rounded-full border border-line text-fg-2 hover:bg-surface-2">
            <RotateCcw className="size-5" aria-hidden />
          </button>
          <button type="button" onClick={toggle} aria-label={s.status === 'running' ? 'Pausar o bloco' : 'Começar o bloco'} className="lume-grad-button grid size-16 place-items-center rounded-full text-white shadow-[var(--lume-shadow-glow)] active:scale-95">
            {s.status === 'running' ? <Pause className="size-7" aria-hidden /> : <Play className="size-7 translate-x-0.5" aria-hidden />}
          </button>
          <button type="button" onClick={() => act(() => focusStore.set(skip(s)))} aria-label="Pular para o próximo bloco" className="grid size-12 place-items-center rounded-full border border-line text-fg-2 hover:bg-surface-2">
            <SkipForward className="size-5" aria-hidden />
          </button>
        </div>

        {message ? <p role="status" className="text-center text-lume-body font-medium text-success">{message}</p> : null}

        {tasks.length ? (
          <label className="block w-full max-w-sm space-y-1.5">
            <span className="text-lume-body font-medium">Focar em</span>
            <select value={s.taskId ?? ''} onChange={(e) => focusStore.set({ ...s, taskId: e.target.value || null })}
              className="block min-h-11 w-full rounded-[var(--lume-radius-md)] border border-line bg-surface px-3 text-lume-body text-fg focus:border-accent focus:outline-none">
              <option value="">Sem tarefa escolhida</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          </label>
        ) : null}
      </LumeSurface>

      {s.today.sessions ? (
        <p className="text-center text-lume-body text-fg-2">
          Hoje: <b className="font-semibold text-fg">{s.today.sessions} {s.today.sessions === 1 ? 'bloco' : 'blocos'}</b> de foco · {s.today.minutes} min
        </p>
      ) : null}
    </div>
  )
}
