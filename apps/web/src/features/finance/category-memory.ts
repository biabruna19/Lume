import { useSyncExternalStore } from 'react'

import { merchantKey } from './parse-entry'

/**
 * Aprende com as correções: quando a pessoa troca a categoria de um lançamento,
 * o estabelecimento passa a cair nessa categoria nas próximas vezes.
 * Fica neste aparelho e, com conta, sobe para `category_rules`.
 */
export const RULES_KEY = 'lume.category-rules.v1'
/** Regras novas que ainda precisam subir para a conta. */
const PENDING_KEY = 'lume.category-rules-pending.v1'

type Rules = Record<string, string>

function readJson<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? 'null')
    return v && typeof v === 'object' ? (v as T) : fallback
  } catch {
    return fallback
  }
}
function writeJson(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
}

let cache: Rules | null = null
const listeners = new Set<() => void>()
const snapshot = () => (cache ??= readJson<Rules>(RULES_KEY, {}))
const emit = () => listeners.forEach((l) => l())
function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const categoryMemory = {
  rules: snapshot,
  learn(description: string, category: string) {
    const key = merchantKey(description)
    if (!key || snapshot()[key] === category) return
    cache = { ...snapshot(), [key]: category }
    writeJson(RULES_KEY, cache)
    writeJson(PENDING_KEY, { ...readJson<Rules>(PENDING_KEY, {}), [key]: category })
    emit()
  },
  pending: () => readJson<Rules>(PENDING_KEY, {}),
  markSent(keys: string[]) {
    const p = readJson<Rules>(PENDING_KEY, {})
    for (const k of keys) delete p[k]
    writeJson(PENDING_KEY, p)
  },
  /** Regras vindas da conta (as pendentes daqui têm prioridade). */
  replaceFromServer(server: Rules) {
    cache = { ...server, ...readJson<Rules>(PENDING_KEY, {}) }
    writeJson(RULES_KEY, cache)
    emit()
  },
  clear() {
    cache = {}
    try {
      localStorage.removeItem(RULES_KEY)
      localStorage.removeItem(PENDING_KEY)
    } catch {
      // nada
    }
    emit()
  },
  /** Só para testes. */
  reset() {
    cache = null
  },
  subscribe,
}
export const useCategoryRules = () => useSyncExternalStore(subscribe, snapshot, snapshot)
