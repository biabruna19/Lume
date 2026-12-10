import { useSyncExternalStore } from 'react'

/**
 * Bloqueio do app (PIN e, se o aparelho tiver, Face ID/digital). Vale só neste
 * aparelho e nunca vai para o servidor. O PIN não é guardado: só um resumo
 * (PBKDF2-SHA256 com sal aleatório, ver lock-crypto.ts), que não dá para desfazer.
 */
export type LockConfig = {
  salt: string
  hash: string
  iterations: number
  /** Quantos números tem o PIN (o teclado confere quando completa). */
  length: number
  /** Id da chave de Face ID/digital (WebAuthn) deste aparelho, ou null. */
  credentialId: string | null
  /** Bloqueia de novo depois de N minutos fora do app (0 = sempre que sair). */
  afterMinutes: number
}

const KEY = 'lume.lock.v1'
export const LOCK_TIMES = [0, 1, 5, 15] as const
export const PIN_RE = /^\d{4,6}$/


function read(): LockConfig | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as LockConfig | null
    if (!v || typeof v.salt !== 'string' || typeof v.hash !== 'string' || !Number.isInteger(v.iterations)) return null
    return { ...v, length: v.length >= 4 && v.length <= 6 ? v.length : 6, credentialId: typeof v.credentialId === 'string' ? v.credentialId : null, afterMinutes: (LOCK_TIMES as readonly number[]).includes(v.afterMinutes) ? v.afterMinutes : 0 }
  } catch {
    return null
  }
}

let cache: LockConfig | null | undefined
const listeners = new Set<() => void>()
const get = () => (cache === undefined ? (cache = read()) : cache)
function write(next: LockConfig | null) {
  cache = next
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch {
    // sem armazenamento: o bloqueio não fica salvo
  }
  listeners.forEach((l) => l())
}

export const lockStore = {
  get,
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
  /** Grava o resumo do PIN (feito em lock-crypto). */
  saveHash(h: { salt: string; hash: string; iterations: number; length: number }) {
    const cur = get()
    write({ ...h, credentialId: cur?.credentialId ?? null, afterMinutes: cur?.afterMinutes ?? 0 })
  },
  setAfter(afterMinutes: number) {
    const c = get()
    if (c) write({ ...c, afterMinutes })
  },
  setCredential(credentialId: string | null) {
    const c = get()
    if (c) write({ ...c, credentialId })
  },
  disable() {
    write(null)
  },
  /** Só para testes. */
  reset() {
    cache = undefined
  },
}

export const useLockConfig = () => useSyncExternalStore(lockStore.subscribe, get, get)

