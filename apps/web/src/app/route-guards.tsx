import { Navigate, Outlet, useLocation } from 'react-router'

import { useAuth } from '@/features/auth/use-auth'
import { pendingInvite } from '@/features/shared/pending-invite'
import { usePreferences } from '@/features/preferences/use-preferences'
import { useCloudSync } from '@/features/sync/use-cloud-sync'

/** Tela neutra enquanto a sessão/preferências da conta carregam (evita piscar telas). */
function Splash() {
  return <div className="min-h-dvh bg-[var(--lume-black-deep)]" aria-busy="true" aria-label="Carregando" />
}

/**
 * Áreas do app. Sem Supabase configurado: basta o onboarding local (Etapa 1).
 * Com Supabase: exige sessão; depois, a configuração inicial.
 */
export function RequireSetup() {
  const { preferences } = usePreferences()
  const { enabled, loading, session, recovering } = useAuth()
  const { status } = useCloudSync()
  const { pathname } = useLocation()
  if (!enabled) return preferences.onboardingCompleted ? <Outlet /> : <Navigate to="/bem-vindo" replace />
  if (loading) return <Splash />
  if (!session) {
    // link de convite aberto sem login: abre de novo depois de entrar
    if (pathname.startsWith('/convite/')) pendingInvite.save(pathname)
    return <Navigate to="/bem-vindo" replace />
  }
  if (recovering) return <Navigate to="/nova-senha" replace />
  if (preferences.onboardingCompleted) return <Outlet />
  return status === 'starting' ? <Splash /> : <Navigate to="/configurar" replace />
}

/** Abertura: só para quem ainda não entrou/configurou. */
export function OnlyBeforeSetup() {
  const { preferences } = usePreferences()
  const { enabled, loading, session } = useAuth()
  if (!enabled) return preferences.onboardingCompleted ? <Navigate to="/" replace /> : <Outlet />
  if (loading) return <Splash />
  return session ? <Navigate to="/" replace /> : <Outlet />
}

/** Configuração inicial: com Supabase, só depois de entrar na conta. */
export function RequireAccountForSetup() {
  const { preferences } = usePreferences()
  const { enabled, loading, session } = useAuth()
  const { status } = useCloudSync()
  if (!enabled) return preferences.onboardingCompleted ? <Navigate to="/" replace /> : <Outlet />
  if (loading || (session && status === 'starting')) return <Splash />
  if (!session) return <Navigate to="/entrar?modo=criar" replace />
  return preferences.onboardingCompleted ? <Navigate to="/" replace /> : <Outlet />
}
