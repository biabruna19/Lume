import { useSyncExternalStore } from 'react'

/**
 * Guia de primeiros passos: aparece uma vez, logo depois da configuração inicial
 * (nome e tema). Pode ser pulado e revisto no Perfil. Fica neste aparelho.
 */
const KEY = 'lume.tour.v1'
type TourState = 'pending' | 'done' | null

const listeners = new Set<() => void>()
function read(): TourState {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'pending' || v === 'done' ? v : null
  } catch {
    return null
  }
}
function write(v: TourState) {
  try {
    if (v) localStorage.setItem(KEY, v)
    else localStorage.removeItem(KEY)
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
  listeners.forEach((l) => l())
}

export const tourStore = {
  get: read,
  /** Mostrar o guia (fim do cadastro ou "Ver o guia" no Perfil). */
  start: () => write('pending'),
  finish: () => write('done'),
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export const useTourPending = () => useSyncExternalStore(tourStore.subscribe, () => read() === 'pending', () => false)
