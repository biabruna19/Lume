import { useSyncExternalStore } from 'react'

// qual nota está aberta (um editor para o app inteiro: Notas e ação rápida "+")
let target: string | 'new' | null = null
const listeners = new Set<() => void>()
const set = (t: typeof target) => {
  target = t
  listeners.forEach((l) => l())
}
export const openNote = (id: string | 'new') => set(id)
export const closeNote = () => set(null)
export const useNoteTarget = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => target, () => target)

