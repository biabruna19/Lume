import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useAuth } from '@/features/auth/use-auth'
import { supabase } from '@/lib/supabase'

import { sharedApi, type SharedApi } from './shared-api'

/** Cliente dos compartilhados (null sem conta). */
export function useSharedApi(): { api: SharedApi | null; userId: string | null } {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const api = useMemo(() => (supabase && userId ? sharedApi(supabase) : null), [userId])
  return { api, userId }
}

/**
 * Carrega do servidor e recarrega quando o app volta para a tela ou a cada 20 s
 * (para ver o que a outra pessoa mudou). `key` null = não carrega. `reload`
 * depois de cada alteração.
 */
export function useRemote<T>(key: string | null, load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })
  const reload = useCallback(async () => {
    if (!key) return
    try {
      setData(await loadRef.current())
      setError(null)
      setLoaded(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível carregar.')
    }
  }, [key])
  useEffect(() => {
    if (!key) return
    const onShow = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    onShow()
    document.addEventListener('visibilitychange', onShow)
    const id = setInterval(onShow, 20_000)
    return () => {
      document.removeEventListener('visibilitychange', onShow)
      clearInterval(id)
    }
  }, [key, reload])
  return { data, error, loaded, reload, setError }
}
