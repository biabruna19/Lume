import { useSyncExternalStore } from 'react'

import type { EventInput } from './events-store'

/** Qual compromisso está aberto (um editor para o app inteiro: Agenda, Início e "+"). */
export type EventTarget = { id: string } | { draft: Partial<EventInput> } | null

let target: EventTarget = null
const listeners = new Set<() => void>()
const set = (t: EventTarget) => {
  target = t
  listeners.forEach((l) => l())
}
export const openEvent = (id: string) => set({ id })
export const openNewEvent = (draft: Partial<EventInput> = {}) => set({ draft })
export const closeEvent = () => set(null)
export const useEventTarget = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => target, () => target)
