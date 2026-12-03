import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

export type AuthValue = {
  /** O app está ligado ao Supabase (variáveis de ambiente presentes). */
  enabled: boolean
  /** Ainda lendo a sessão salva. */
  loading: boolean
  session: Session | null
  /** Veio de um link "esqueci minha senha": falta definir a nova senha. */
  recovering: boolean
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthValue | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa de <AuthProvider>')
  return ctx
}
