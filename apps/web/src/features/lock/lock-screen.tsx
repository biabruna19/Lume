import { Delete, Fingerprint } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { LumeLogo } from '@/components/visual/LumeLogo'
import { cloudEnabled } from '@/lib/supabase'

import { checkPin, verifyBiometric } from './lock-crypto'
import { lockStore, type LockConfig } from './lock-store'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const

/** Tela de desbloqueio: teclado de PIN e, se ativado, Face ID/digital. */
export function LockScreen({ config, onUnlock }: { config: LockConfig; onUnlock: () => void }) {
  const [pin, setPin] = useState('')
  const [error, setError] = useState(false)
  const [tries, setTries] = useState(0)
  const [waiting, setWaiting] = useState(false)
  const [forgot, setForgot] = useState(false)

  const bio = useCallback(async () => {
    if (config.credentialId && (await verifyBiometric(config.credentialId))) onUnlock()
  }, [config.credentialId, onUnlock])

  // abre já pedindo Face ID/digital
  useEffect(() => {
    if (config.credentialId) void bio()
  }, [bio, config.credentialId])

  const press = async (k: (typeof KEYS)[number]) => {
    if (waiting) return
    if (k === 'bio') return void bio()
    if (k === 'del') return setPin((p) => p.slice(0, -1))
    const next = (pin + k).slice(0, config.length)
    setPin(next)
    setError(false)
    if (next.length < config.length) return
    if (await checkPin(next)) return onUnlock()
    // depois de 5 erros, espera 30 s a cada tentativa
    const n = tries + 1
    setTries(n)
    if (n >= 5) {
      setWaiting(true)
      setTimeout(() => setWaiting(false), 30_000)
    }
    setError(true)
    setPin('')
  }

  const leave = async () => {
    const [{ supabase }, { clearLocalAccountData }] = await Promise.all([import('@/lib/supabase'), import('@/features/sync/local-data')])
    await supabase?.auth.signOut({ scope: 'local' })
    clearLocalAccountData()
    lockStore.disable()
    location.replace('/')
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="App bloqueado" className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-8 bg-[var(--lume-black-deep)] px-6 text-fg">
      <LumeLogo size="sm" layout="inline" tagline={false} />
      <div className="space-y-4 text-center">
        <p className="text-lume-card font-medium">Digite seu PIN</p>
        <div className="flex justify-center gap-3" aria-live="polite" aria-label={`${pin.length} números digitados`}>
          {Array.from({ length: config.length }, (_, i) => (
            <span key={i} className={`size-3 rounded-full border ${i < pin.length ? 'border-accent bg-accent' : 'border-line-strong'}`} />
          ))}
        </div>
        <p role="alert" className="min-h-5 text-lume-aux text-danger">{waiting ? 'Muitas tentativas. Aguarde 30 segundos.' : error ? 'PIN errado' : ''}</p>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {KEYS.map((k) =>
          k === 'bio' ? (
            config.credentialId ? (
              <button key={k} type="button" onClick={() => void press(k)} aria-label="Usar Face ID ou digital" className="grid size-16 place-items-center rounded-full text-accent-2 active:bg-surface-2">
                <Fingerprint className="size-7" aria-hidden />
              </button>
            ) : (
              <span key={k} />
            )
          ) : k === 'del' ? (
            <button key={k} type="button" onClick={() => void press(k)} aria-label="Apagar" className="grid size-16 place-items-center rounded-full text-fg-2 active:bg-surface-2">
              <Delete className="size-6" aria-hidden />
            </button>
          ) : (
            <button key={k} type="button" onClick={() => void press(k)} className="grid size-16 place-items-center rounded-full border border-line bg-surface text-2xl font-medium active:bg-surface-2">
              {k}
            </button>
          ),
        )}
      </div>
      {forgot ? (
        <div className="max-w-xs space-y-3 text-center">
          <p className="text-lume-aux text-fg-2">
            {cloudEnabled ? 'Você sai da conta neste aparelho e entra de novo com seu e-mail e senha. Seus dados voltam da nuvem.' : 'Os dados deste aparelho serão apagados.'}
          </p>
          <button type="button" onClick={() => void leave()} className="min-h-11 text-lume-body font-medium text-danger">{cloudEnabled ? 'Sair e entrar de novo' : 'Apagar e recomeçar'}</button>
        </div>
      ) : (
        <button type="button" onClick={() => setForgot(true)} className="min-h-11 text-lume-aux text-fg-3 hover:text-fg">Esqueci o PIN</button>
      )}
    </div>
  )
}
