import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'

import { lockStore, useLockConfig } from './lock-store'

const LockScreen = lazy(() => import('./lock-screen').then((m) => ({ default: m.LockScreen })))

/**
 * Com o bloqueio ligado, o app abre trancado e tranca de novo depois de ficar
 * fora da tela pelo tempo escolhido. Enquanto trancado, nada do app aparece.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const config = useLockConfig()
  const [locked, setLocked] = useState(() => !!lockStore.get())
  const hiddenAt = useRef<number | null>(null)

  useEffect(() => {
    if (!config) return
    void import('./lock-screen') // já baixa a tela de desbloqueio
    const onChange = () => {
      if (document.visibilityState === 'hidden') hiddenAt.current = Date.now()
      else if (hiddenAt.current !== null) {
        const away = Date.now() - hiddenAt.current
        hiddenAt.current = null
        if (away >= config.afterMinutes * 60_000) setLocked(true)
      }
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [config])

  const isLocked = locked && !!config
  return (
    <>
      <div className="contents" aria-hidden={isLocked || undefined} inert={isLocked || undefined}>{children}</div>
      {isLocked ? (
        <Suspense fallback={<div className="fixed inset-0 z-[100] bg-[var(--lume-black-deep)]" />}>
          <LockScreen config={config} onUnlock={() => setLocked(false)} />
        </Suspense>
      ) : null}
    </>
  )
}
