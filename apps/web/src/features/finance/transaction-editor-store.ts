import { useSyncExternalStore } from 'react'

// ── qual lançamento está aberto (um editor para o app inteiro) ──
let openId: string | null = null
const listeners = new Set<() => void>()
const setOpen = (id: string | null) => {
  openId = id
  listeners.forEach((l) => l())
}
export const openTransactionEditor = (id: string) => setOpen(id)
export const useOpenTransactionId = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => openId,
    () => openId,
  )

export const closeTransactionEditor = () => setOpen(null)
