import { ChevronLeft, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'

import { Field } from '@/components/ui/field'
import { LumeBackground } from '@/components/visual/LumeBackground'
import { LumeButton } from '@/components/visual/LumeButton'
import { LumeLogo } from '@/components/visual/LumeLogo'
import { LumeSurface } from '@/components/visual/LumeSurface'
import { GoogleButton } from '@/features/auth/google-button'
import { authErrorMessage } from '@/features/auth/auth-errors'
import { useAuth } from '@/features/auth/use-auth'
import { usePreferences } from '@/features/preferences/use-preferences'
import { supabase } from '@/lib/supabase'

type Mode = 'entrar' | 'criar' | 'recuperar' | 'link'
const titles: Record<Mode, string> = {
  entrar: 'Entrar',
  criar: 'Criar conta',
  recuperar: 'Recuperar senha',
  link: 'Entrar com link',
}
const MIN_PASSWORD = 8

/** Entrar, criar conta, recuperar senha e link de acesso por e-mail (Supabase Auth). */
export function AuthPage() {
  const { enabled, session } = useAuth()
  const { preferences } = usePreferences()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const mode: Mode = (['entrar', 'criar', 'recuperar', 'link'] as const).find((m) => m === params.get('modo')) ?? 'entrar'
  const setMode = (m: Mode) => {
    setParams({ modo: m }, { replace: true })
    setError(null)
    setSent(null)
  }

  const [name, setName] = useState(preferences.displayName)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)

  if (!enabled) return <Navigate to="/bem-vindo" replace />
  if (session) return <Navigate to="/" replace />

  const redirect = (path: string) => `${window.location.origin}${path}`

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    setError(null)
    const mail = email.trim().toLowerCase()
    try {
      if (mode === 'entrar') {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password })
        if (error) return setError(authErrorMessage(error))
        navigate('/', { replace: true })
      } else if (mode === 'criar') {
        const { data, error } = await supabase.auth.signUp({
          email: mail,
          password,
          options: { data: { display_name: name.trim().slice(0, 40) }, emailRedirectTo: redirect('/') },
        })
        if (error) return setError(authErrorMessage(error))
        if (data.session) navigate('/', { replace: true })
        else setSent(`Enviamos um link de confirmação para ${mail}. Abra-o para ativar sua conta.`)
      } else if (mode === 'recuperar') {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: redirect('/nova-senha') })
        if (error) return setError(authErrorMessage(error))
        setSent(`Se houver uma conta com ${mail}, você vai receber um link para criar uma nova senha.`)
      } else {
        const { error } = await supabase.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: false, emailRedirectTo: redirect('/') } })
        if (error && error.code !== 'otp_disabled' && error.code !== 'user_not_found') return setError(authErrorMessage(error))
        setSent(`Se houver uma conta com ${mail}, você vai receber um link de acesso.`)
      }
    } catch (err) {
      setError(authErrorMessage(err as { message?: string }))
    } finally {
      setBusy(false)
    }
  }

  const needsPassword = mode === 'entrar' || mode === 'criar'
  const canSubmit = email.includes('@') && (!needsPassword || password.length >= (mode === 'criar' ? MIN_PASSWORD : 1)) && (mode !== 'criar' || name.trim())

  return (
    <div className="relative isolate min-h-dvh overflow-hidden bg-bg text-fg">
      <div className="in-data-[mode=light]:hidden">
        <LumeBackground variant="ambient" fixed />
      </div>
      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10 pt-safe">
        <button type="button" onClick={() => navigate('/bem-vindo')} aria-label="Voltar" className="-ml-2 mt-3 inline-flex size-11 items-center justify-center rounded-full">
          <ChevronLeft className="size-6" aria-hidden />
        </button>
        <div className="mb-8 mt-2 flex justify-center">
          <LumeLogo size="sm" layout="inline" />
        </div>

        <h1 className="text-lume-title font-semibold tracking-[-0.01em]">{titles[mode]}</h1>
        <p className="mt-1 text-lume-body text-fg-2">
          {mode === 'criar'
            ? 'Seus dados ficam guardados com segurança e aparecem em todos os seus aparelhos.'
            : mode === 'recuperar'
              ? 'Informe seu e-mail para receber o link de nova senha.'
              : mode === 'link'
                ? 'Receba no e-mail um link que entra sem senha.'
                : 'Que bom ter você de volta.'}
        </p>

        {mode === 'entrar' || mode === 'criar' ? (
          <div role="tablist" aria-label="Acesso" className="mt-6 grid grid-cols-2 gap-1 rounded-full border border-line bg-surface p-1">
            {(['entrar', 'criar'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                className={`min-h-10 rounded-full text-lume-body font-medium transition ${mode === m ? 'bg-accent text-on-accent shadow-[var(--lume-shadow-glow)]' : 'text-fg-2 hover:text-fg'}`}>
                {titles[m]}
              </button>
            ))}
          </div>
        ) : null}

        {sent ? (
          <LumeSurface radius="lg" role="status" className="mt-6 flex items-start gap-3 p-5">
            <Mail className="mt-0.5 size-5 shrink-0 text-accent-2" aria-hidden />
            <p className="text-lume-body">{sent}</p>
          </LumeSurface>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            {mode === 'criar' ? <Field label="Como podemos te chamar?" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={40} required /> : null}
            <Field label="E-mail" type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            {needsPassword ? (
              <Field
                label="Senha"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
                minLength={mode === 'criar' ? MIN_PASSWORD : undefined}
                hint={mode === 'criar' ? `Mínimo de ${MIN_PASSWORD} caracteres.` : undefined}
                required
              />
            ) : null}
            {error ? <p role="alert" className="text-lume-body text-[var(--lume-danger)]">{error}</p> : null}
            <LumeButton type="submit" className="w-full" disabled={!canSubmit || busy}>
              {busy ? 'Aguarde…' : mode === 'criar' ? 'Criar conta' : mode === 'entrar' ? 'Entrar' : 'Enviar link'}
            </LumeButton>
          </form>
        )}

        {needsPassword && !sent ? (
          <div className="mt-5 space-y-5">
            <div className="flex items-center gap-3 text-lume-aux text-fg-3" aria-hidden>
              <span className="h-px flex-1 bg-line" />
              ou
              <span className="h-px flex-1 bg-line" />
            </div>
            <GoogleButton />
          </div>
        ) : null}

        <div className="mt-6 flex flex-col items-center gap-1">
          {mode === 'entrar' ? (
            <>
              <LumeButton variant="link" onClick={() => setMode('recuperar')}>Esqueci minha senha</LumeButton>
              <LumeButton variant="link" onClick={() => setMode('link')}>Entrar com link no e-mail</LumeButton>
            </>
          ) : mode !== 'criar' ? (
            <LumeButton variant="link" onClick={() => setMode('entrar')}>Voltar para entrar</LumeButton>
          ) : null}
        </div>
      </div>
    </div>
  )
}
