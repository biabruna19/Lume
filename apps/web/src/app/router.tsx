import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'

import { AppShell } from '@/components/layout/app-shell'
import { AgendaPage } from '@/pages/agenda-page'
import { AuthPage } from '@/pages/auth-page'
import { CardPage } from '@/pages/card-page'
import { FinancesPage } from '@/pages/finances-page'
import { GoalsPage } from '@/pages/goals-page'
import { HomePage } from '@/pages/home-page'
import { NewPasswordPage } from '@/pages/new-password-page'
import { OnboardingPage } from '@/pages/onboarding-page'
import { PlannerPage } from '@/pages/planner-page'
import { ReportPage } from '@/pages/report-page'
import { ProfilePage } from '@/pages/profile-page'
import { WelcomePage } from '@/pages/welcome-page'

import { OnlyBeforeSetup, RequireAccountForSetup, RequireSetup } from './route-guards'

/**
 * Tela de demonstração da identidade (/demo): só em desenvolvimento ou quando
 * VITE_DESIGN_PREVIEW=true. Usa valores de exemplo, então não vai para produção.
 */
const designPreview: RouteObject[] =
  import.meta.env.DEV || import.meta.env.VITE_DESIGN_PREVIEW === 'true'
    ? [{ path: '/demo', lazy: async () => ({ Component: (await import('@/pages/demo-page')).DemoPage }) }]
    : []

export const router = createBrowserRouter([
  ...designPreview,
  {
    element: <OnlyBeforeSetup />,
    children: [
      { path: '/bem-vindo', element: <WelcomePage /> },
      { path: '/entrar', element: <AuthPage /> },
    ],
  },
  { element: <RequireAccountForSetup />, children: [{ path: '/configurar', element: <OnboardingPage /> }] },
  { path: '/nova-senha', element: <NewPasswordPage /> },
  {
    element: <RequireSetup />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'planner', element: <PlannerPage /> },
          { path: 'agenda', element: <AgendaPage /> },
          { path: 'financas', element: <FinancesPage /> },
          { path: 'financas/fechamento', element: <ReportPage /> },
          { path: 'financas/cartao/:id', element: <CardPage /> },
          { path: 'metas', element: <GoalsPage /> },
          { path: 'perfil', element: <ProfilePage /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
