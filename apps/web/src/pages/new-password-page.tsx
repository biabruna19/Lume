import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router'

import { Field } from '@/components/ui/field'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeLogo } from '@/components/visual/LumeLogo'
import { authErrorMessage } from '@/features/auth/auth-errors'
import { useAuth } from '@/features/auth/use-auth'
import { supabase } from '@/lib/supabase'

/** Chega aqui pelo link "esqueci minha senha" do e-mail. */
export function NewPasswordPage() {
  const { enabled, loading, session } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!enabled) return <Navigate to="/bem-vindo" replace />
  if (loading) return null
  if (!session)
    return (
      <div className="mx-auto max-w-md space-y-4 px-5 pt-24 text-center">
        <p className="text-lume-body text-fg-2">O link expirou ou já foi usado.</p>
        <LumeButton onClick={() => navigate('/entrar?modo=recuperar')}>Pedir um novo link</LumeButton>
      </div>
    )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return setError(authErrorMessage(error))
    navigate('/', { replace: true })
  }

  return (
    <form onSubmit={submit} className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 pt-[max(env(safe-area-inset-top),4rem)]">
      <div className="mb-4 flex justify-center">
        <LumeLogo size="sm" layout="inline" />
      </div>
      <h1 className="text-lume-title font-semibold">Nova senha</h1>
      <Field label="Nova senha" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} hint="Mínimo de 8 caracteres." required />
      {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
      <LumeButton type="submit" disabled={password.length < 8 || busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</LumeButton>
    </form>
  )
}
