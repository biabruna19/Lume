import type { EmailOtpType } from '@supabase/supabase-js'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'

import { LumeButton } from '@/components/visual/LumeButton'
import { LumeLogo } from '@/components/visual/LumeLogo'
import { supabase } from '@/lib/supabase'

const TYPES: EmailOtpType[] = ['signup', 'email', 'recovery', 'invite', 'magiclink', 'email_change']

/**
 * Link dos e-mails do LUME (confirmar conta, nova senha, troca de e-mail):
 * `/confirmar?token_hash=…&type=…`. O link aponta para o próprio LUME, e o app
 * confirma o código com o Supabase aqui.
 */
export function ConfirmPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const tokenHash = params.get('token_hash') ?? ''
  const rawType = params.get('type') as EmailOtpType | null
  const type = rawType && TYPES.includes(rawType) ? rawType : null
  const valid = !!supabase && /^[A-Za-z0-9_-]{8,200}$/.test(tokenHash) && !!type
  const [failed, setFailed] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (!valid || started.current) return
    started.current = true
    void (async () => {
      const { error } = await supabase!.auth.verifyOtp({ token_hash: tokenHash, type: type! })
      if (error) return setFailed(true)
      navigate(type === 'recovery' ? '/nova-senha' : '/', { replace: true })
    })()
  }, [valid, tokenHash, type, navigate])

  if (!supabase) return <Navigate to="/bem-vindo" replace />

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center gap-6 px-5 pt-[max(env(safe-area-inset-top),5rem)] text-center">
      <LumeLogo size="sm" layout="inline" />
      {!valid || failed ? (
        <>
          <p role="alert" className="text-lume-body text-fg-2">
            Este link expirou ou já foi usado. {type === 'recovery' ? 'Peça um novo link para trocar a senha.' : 'Tente entrar; se precisar, peça um novo e-mail.'}
          </p>
          <LumeButton onClick={() => navigate(type === 'recovery' ? '/entrar?modo=recuperar' : '/entrar', { replace: true })}>
            {type === 'recovery' ? 'Pedir um novo link' : 'Entrar'}
          </LumeButton>
        </>
      ) : (
        <p role="status" className="text-lume-body text-fg-2">Confirmando…</p>
      )}
    </div>
  )
}
