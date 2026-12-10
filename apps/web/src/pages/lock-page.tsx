import { Fingerprint, Lock } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import { Card } from '@/components/ui/card'
import { Field } from '@/components/ui/field'
import { BackLink, PageHeader, SectionTitle } from '@/components/ui/page-header'
import { LumeButton } from '@/components/visual/LumeButton'
import { biometricAvailable, registerBiometric, setPin as savePin } from '@/features/lock/lock-crypto'
import { LOCK_TIMES, lockStore, PIN_RE, useLockConfig } from '@/features/lock/lock-store'
import { usePreferences } from '@/features/preferences/use-preferences'

const timeLabel = (m: number) => (m === 0 ? 'Sempre que sair' : `Depois de ${m} min`)

/** Perfil → Bloqueio: PIN, Face ID/digital e quando bloquear de novo. */
export function LockPage() {
  const config = useLockConfig()
  const { preferences } = usePreferences()
  const [changing, setChanging] = useState(false)
  const [canBio, setCanBio] = useState(false)
  const [bioError, setBioError] = useState<string | null>(null)

  useEffect(() => {
    void biometricAvailable().then(setCanBio)
  }, [])

  const toggleBio = async () => {
    setBioError(null)
    if (config?.credentialId) return lockStore.setCredential(null)
    try {
      lockStore.setCredential(await registerBiometric(preferences.displayName))
    } catch {
      setBioError('Não foi possível ativar. Confira se o Face ID ou a digital estão ligados no aparelho.')
    }
  }

  return (
    <div className="space-y-6">
      <BackLink to="/perfil" label="Perfil" />
      <PageHeader title="Bloqueio do app" subtitle="Protege seus dados financeiros ao abrir o LUME" />

      {!config || changing ? (
        <PinForm
          title={config ? 'Novo PIN' : 'Crie um PIN'}
          onSaved={() => setChanging(false)}
          onCancel={config ? () => setChanging(false) : undefined}
        />
      ) : (
        <>
          <Card className="flex items-center gap-3">
            <Lock className="size-5 text-accent-2" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-lume-card font-medium">Bloqueio ligado</span>
              <span className="block text-lume-body text-fg-2">PIN de {config.length} números</span>
            </span>
            <button type="button" onClick={() => setChanging(true)} className="min-h-9 text-lume-aux font-medium text-accent-2 hover:text-fg">Trocar PIN</button>
          </Card>

          {canBio ? (
            <section className="space-y-3">
              <SectionTitle>Face ID ou digital</SectionTitle>
              <Card className="flex items-center gap-3">
                <Fingerprint className="size-5 text-accent-2" aria-hidden />
                <span className="min-w-0 flex-1 text-lume-body">Desbloquear sem digitar o PIN</span>
                <button type="button" role="switch" aria-checked={!!config.credentialId} aria-label="Face ID ou digital" onClick={() => void toggleBio()}
                  className={`relative h-7 w-12 rounded-full transition ${config.credentialId ? 'bg-accent' : 'bg-surface-2 border border-line'}`}>
                  <span className={`absolute top-1/2 size-5 -translate-y-1/2 rounded-full bg-white transition-all ${config.credentialId ? 'left-6' : 'left-1'}`} />
                </button>
              </Card>
              {bioError ? <p role="alert" className="text-lume-aux text-danger">{bioError}</p> : null}
            </section>
          ) : null}

          <section className="space-y-3">
            <SectionTitle>Bloquear de novo</SectionTitle>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Bloquear de novo">
              {LOCK_TIMES.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={config.afterMinutes === m} onClick={() => lockStore.setAfter(m)}
                  className={`min-h-11 rounded-full border text-lume-body font-medium transition ${config.afterMinutes === m ? 'border-accent bg-accent-soft text-fg' : 'border-line text-fg-2 hover:bg-surface-2'}`}>
                  {timeLabel(m)}
                </button>
              ))}
            </div>
          </section>

          <LumeButton variant="link" className="w-full !text-[var(--lume-danger)]" onClick={() => lockStore.disable()}>Desligar bloqueio</LumeButton>
        </>
      )}
      <p className="text-lume-aux text-fg-3">O PIN fica só neste aparelho. Se esquecer, é só sair da conta e entrar de novo.</p>
    </div>
  )
}

function PinForm({ title, onSaved, onCancel }: { title: string; onSaved: () => void; onCancel?: () => void }) {
  const [pin, setPin] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const ok = PIN_RE.test(pin) && pin === again

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!PIN_RE.test(pin)) return setError('Use de 4 a 6 números.')
    if (pin !== again) return setError('Os dois PINs não são iguais.')
    await savePin(pin)
    onSaved()
  }

  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 6)
  return (
    <form onSubmit={(e) => void save(e)} className="space-y-4">
      <p className="text-lume-card font-medium">{title}</p>
      <Field label="PIN (4 a 6 números)" type="password" inputMode="numeric" autoComplete="off" value={pin} onChange={(e) => setPin(digits(e.target.value))} />
      <Field label="Repita o PIN" type="password" inputMode="numeric" autoComplete="off" value={again} onChange={(e) => setAgain(digits(e.target.value))} />
      {error ? <p role="alert" className="text-lume-aux text-danger">{error}</p> : null}
      <LumeButton type="submit" className="w-full" disabled={!ok}>Ligar bloqueio</LumeButton>
      {onCancel ? <LumeButton variant="link" className="w-full" onClick={onCancel}>Cancelar</LumeButton> : null}
    </form>
  )
}
