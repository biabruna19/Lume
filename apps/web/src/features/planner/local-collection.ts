/**
 * Coleção guardada neste aparelho (localStorage) e sincronizável: cada item tem
 * `id` (UUID que nasce aqui e é o mesmo no banco) e `synced`. Itens apagados que
 * já estavam no banco viram "lápides" até a exclusão ser enviada.
 * Usada pelo Planner (tarefas, listas) e pelos próximos módulos.
 */
export type Synced = { id: string; synced?: boolean }

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function writeJson(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(v))
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
}

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export function localCollection<T extends Synced>(key: string, sanitize: (raw: unknown) => T[], sort: (a: T, b: T) => number) {
  const deletedKey = `${key}-deleted`
  let cache: T[] | null = null
  const listeners = new Set<() => void>()
  const list = () => (cache ??= sanitize(readJson(key)).sort(sort))
  const readDeleted = (): string[] => {
    const v = readJson(deletedKey)
    return Array.isArray(v) ? v.filter((d): d is string => typeof d === 'string') : []
  }
  function write(next: T[]) {
    cache = [...next].sort(sort)
    writeJson(key, cache)
    listeners.forEach((l) => l())
  }

  return {
    list,
    get: (id: string | null | undefined) => (id ? list().find((x) => x.id === id) : undefined),
    write,
    /** Troca os itens indicados (marcando para sincronizar). */
    patch(changes: T[]) {
      if (!changes.length) return
      const byId = new Map(changes.map((c) => [c.id, { ...c, synced: false }]))
      write([...list().filter((x) => !byId.has(x.id)), ...byId.values()])
    },
    remove(ids: string[]) {
      const gone = list().filter((x) => ids.includes(x.id))
      if (!gone.length) return
      const tomb = gone.filter((x) => x.synced).map((x) => x.id)
      if (tomb.length) writeJson(deletedKey, [...new Set([...readDeleted(), ...tomb])])
      write(list().filter((x) => !ids.includes(x.id)))
    },
    pending: () => list().filter((x) => !x.synced),
    pendingDeletes: readDeleted,
    markDeletesSent(ids: string[]) {
      const left = readDeleted().filter((d) => !ids.includes(d))
      writeJson(deletedKey, left.length ? left : null)
    },
    /**
     * O banco passa a valer. `sent`: os itens enviados nesta sincronização (os
     * mesmos objetos de `pending()`); um item alterado de novo enquanto o envio
     * acontecia não é o mesmo objeto, então continua na fila e não se perde.
     */
    replaceFromServer(server: Omit<T, 'synced'>[], sent: T[] = []) {
      const deleted = new Set(readDeleted())
      const sentSet = new Set(sent)
      const fromServer = server.filter((x) => !deleted.has(x.id)).map((x) => ({ ...x, synced: true }) as T)
      const serverIds = new Set(fromServer.map((x) => x.id))
      const queued = list().filter((x) => !x.synced && !(sentSet.has(x) && serverIds.has(x.id)))
      const queuedIds = new Set(queued.map((x) => x.id))
      write(sanitize([...queued, ...fromServer.filter((x) => !queuedIds.has(x.id))]))
    },
    clear() {
      writeJson(deletedKey, null)
      write([])
    },
    subscribe(l: () => void) {
      listeners.add(l)
      const onStorage = (e: StorageEvent) => {
        if (e.key === key) {
          cache = null
          l()
        }
      }
      window.addEventListener('storage', onStorage)
      return () => {
        listeners.delete(l)
        window.removeEventListener('storage', onStorage)
      }
    },
    /** Só para testes. */
    reset() {
      cache = null
    },
  }
}
