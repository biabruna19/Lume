import { useCallback, useEffect, useState } from 'react'

import { BankError, type BankApi, type BankSnapshot } from './bank-api'

export type BankState = {
  /** null = ainda verificando. */
  configured: boolean | null
  snapshot: BankSnapshot | null
  error: string | null
  syncing: boolean
}

/** Depois deste tempo sem buscar, a tela busca sozinha ao abrir. */
const STALE_MS = 6 * 60 * 60 * 1000

/** Dados do Open Finance da conta: verifica o servidor, lê as tabelas e busca novidades. */
export function useBank(api: BankApi | null) {
  const [state, setState] = useState<BankState>({ configured: api ? null : false, snapshot: null, error: null, syncing: false })

  const load = useCallback(async () => {
    if (!api) return
    try {
      const snapshot = await api.load()
      setState((s) => ({ ...s, snapshot, error: null }))
      return snapshot
    } catch (e) {
      setState((s) => ({ ...s, error: e instanceof BankError ? e.code : 'upstream' }))
    }
  }, [api])

  const sync = useCallback(async () => {
    if (!api) return
    setState((s) => ({ ...s, syncing: true }))
    try {
      await api.sync()
      await load()
    } catch (e) {
      setState((s) => ({ ...s, error: e instanceof BankError ? e.code : 'upstream' }))
    } finally {
      setState((s) => ({ ...s, syncing: false }))
    }
  }, [api, load])

  useEffect(() => {
    if (!api) return
    let alive = true
    void (async () => {
      let configured = false
      try {
        configured = await api.configured()
      } catch (e) {
        if (alive) setState((s) => ({ ...s, configured: false, error: e instanceof BankError ? e.code : 'upstream' }))
        return
      }
      if (!alive) return
      setState((s) => ({ ...s, configured }))
      const snap = await load()
      if (!alive || !configured || !snap) return
      const stale = snap.connections.some((c) => !c.lastSyncedAt || Date.now() - Date.parse(c.lastSyncedAt) > STALE_MS)
      if (stale) await sync()
    })()
    return () => {
      alive = false
    }
  }, [api, load, sync])

  return { ...state, load, sync, setError: (error: string | null) => setState((s) => ({ ...s, error })) }
}
