import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { storedSession, supabase } from '@/lib/supabase'

import { leavePushOnThisDevice } from '../notifications/push'
import { AuthContext } from './use-auth'

/** Sessão do Supabase Auth. Sem Supabase configurado, fica sempre "sem sessão". */
export function AuthProvider({ children }: { children: ReactNode }) {
  // Abre na hora com a sessão salva; o Supabase confirma/renova em segundo plano.
  const [session, setSession] = useState<Session | null>(() => (supabase ? storedSession() : null))
  const [loading, setLoading] = useState(() => supabase !== null && session === null)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') setRecovering(false)
    })
    return () => {
      alive = false
      data.subscription.unsubscribe()
    }
  }, [])

  const signOut = useCallback(async () => {
    await leavePushOnThisDevice(supabase)
    await supabase?.auth.signOut({ scope: 'local' })
    // Aparelho pode ser compartilhado: ao sair, os dados da conta saem dele.
    // (carregado só aqui: o app inicial fica menor)
    const { clearLocalAccountData } = await import('../sync/local-data')
    clearLocalAccountData()
    window.location.replace('/bem-vindo')
  }, [])

  const value = useMemo(
    () => ({ enabled: supabase !== null, loading, session, recovering, signOut }),
    [loading, session, recovering, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
