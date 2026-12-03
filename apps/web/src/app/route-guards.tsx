import { Navigate, Outlet } from 'react-router'

import { usePreferences } from '@/features/preferences/use-preferences'

/**
 * Guardas de rota. Etapa 1: baseadas no onboarding local.
 * Etapa 2: `RequireSetup` passa a exigir sessão do Supabase Auth.
 */
export function RequireSetup() {
  const { preferences } = usePreferences()
  return preferences.onboardingCompleted ? <Outlet /> : <Navigate to="/bem-vindo" replace />
}

export function OnlyBeforeSetup() {
  const { preferences } = usePreferences()
  return preferences.onboardingCompleted ? <Navigate to="/" replace /> : <Outlet />
}
