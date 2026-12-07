import { useSyncExternalStore } from 'react'

/**
 * Modo foco (Pomodoro): blocos de foco com pausas curtas e, a cada 4 blocos, uma
 * pausa longa. O relógio guarda o horário de término (não conta segundos), então
 * continua certo se a tela apagar ou o app for fechado e aberto de novo.
 * Fica só neste aparelho.
 */
export type FocusPhase = 'focus' | 'short' | 'long'
export type FocusState = {
  phase: FocusPhase
  status: 'idle' | 'running' | 'paused'
  /** Horário de término (ms) quando rodando. */
  endsAt: number | null
  /** Tempo restante quando pausado ou parado. */
  remainingMs: number
  /** Blocos de foco concluídos na série atual (0–3). */
  cycle: number
  focusMin: 25 | 50
  taskId: string | null
  /** Hoje: dia (AAAA-MM-DD), blocos e minutos de foco. */
  today: { day: string; sessions: number; minutes: number }
}

export const PHASE_LABEL: Record<FocusPhase, string> = { focus: 'Foco', short: 'Pausa curta', long: 'Pausa longa' }
const BREAK_MIN = { short: 5, long: 15 } as const

export const phaseMs = (phase: FocusPhase, focusMin: 25 | 50) => (phase === 'focus' ? focusMin : focusMin === 50 ? BREAK_MIN[phase] * 2 : BREAK_MIN[phase]) * 60_000
const dayKey = (now: number) => {
  const d = new Date(now)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function initialFocus(now = Date.now()): FocusState {
  return { phase: 'focus', status: 'idle', endsAt: null, remainingMs: phaseMs('focus', 25), cycle: 0, focusMin: 25, taskId: null, today: { day: dayKey(now), sessions: 0, minutes: 0 } }
}

/** Tempo que falta agora. */
export const remaining = (s: FocusState, now = Date.now()) => (s.status === 'running' && s.endsAt ? Math.max(0, s.endsAt - now) : s.remainingMs)

export function start(s: FocusState, now = Date.now()): FocusState {
  if (s.status === 'running') return s
  return { ...s, status: 'running', endsAt: now + s.remainingMs }
}
export function pause(s: FocusState, now = Date.now()): FocusState {
  if (s.status !== 'running') return s
  return { ...s, status: 'paused', endsAt: null, remainingMs: remaining(s, now) }
}
/** Volta o bloco atual ao início. */
export function reset(s: FocusState): FocusState {
  return { ...s, status: 'idle', endsAt: null, remainingMs: phaseMs(s.phase, s.focusMin) }
}
export function setLength(s: FocusState, focusMin: 25 | 50): FocusState {
  const next = { ...s, focusMin }
  return s.status === 'idle' ? { ...next, remainingMs: phaseMs(s.phase, focusMin) } : next
}

function nextPhase(s: FocusState, now: number, countFocus: boolean): FocusState {
  const today = s.today.day === dayKey(now) ? s.today : { day: dayKey(now), sessions: 0, minutes: 0 }
  if (s.phase === 'focus') {
    const done = s.cycle + 1
    const phase: FocusPhase = done >= 4 ? 'long' : 'short'
    return {
      ...s,
      phase,
      status: 'idle',
      endsAt: null,
      remainingMs: phaseMs(phase, s.focusMin),
      cycle: done >= 4 ? 0 : done,
      today: countFocus ? { day: today.day, sessions: today.sessions + 1, minutes: today.minutes + s.focusMin } : today,
    }
  }
  return { ...s, phase: 'focus', status: 'idle', endsAt: null, remainingMs: phaseMs('focus', s.focusMin), today }
}

/** Pular para o próximo bloco (um foco pulado não conta). */
export const skip = (s: FocusState, now = Date.now()) => nextPhase(s, now, false)

/** Confere o relógio: se o bloco terminou, passa para o próximo. `finished` diz se terminou agora. */
export function tick(s: FocusState, now = Date.now()): { state: FocusState; finished: FocusPhase | null } {
  if (s.status === 'running' && s.endsAt !== null && now >= s.endsAt) return { state: nextPhase(s, s.endsAt, true), finished: s.phase }
  if (s.today.day !== dayKey(now) && s.status !== 'running') return { state: { ...s, today: { day: dayKey(now), sessions: 0, minutes: 0 } }, finished: null }
  return { state: s, finished: null }
}

export const formatClock = (ms: number) => {
  const total = Math.ceil(ms / 1000)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

// ── guardado neste aparelho ──
const KEY = 'lume.focus.v1'
function isState(v: unknown): v is FocusState {
  const s = v as FocusState
  return (
    !!s && typeof s === 'object' &&
    (s.phase === 'focus' || s.phase === 'short' || s.phase === 'long') &&
    (s.status === 'idle' || s.status === 'running' || s.status === 'paused') &&
    (s.endsAt === null || Number.isFinite(s.endsAt)) && Number.isFinite(s.remainingMs) && Number.isInteger(s.cycle) &&
    (s.focusMin === 25 || s.focusMin === 50) && (s.taskId === null || typeof s.taskId === 'string') &&
    !!s.today && typeof s.today.day === 'string' && Number.isInteger(s.today.sessions) && Number.isInteger(s.today.minutes)
  )
}
let cache: FocusState | null = null
const listeners = new Set<() => void>()
function read(): FocusState {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (isState(v)) return v
  } catch {
    // sem armazenamento
  }
  return initialFocus()
}
export const focusStore = {
  get: () => (cache ??= read()),
  set(next: FocusState) {
    cache = next
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
    } catch {
      // vale só nesta sessão
    }
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  /** Só para testes. */
  reset() {
    cache = null
  },
}
export const useFocus = () => useSyncExternalStore(focusStore.subscribe, focusStore.get, focusStore.get)
