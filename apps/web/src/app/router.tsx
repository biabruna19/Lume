import { createBrowserRouter, Navigate } from 'react-router'

import { AppShell } from '@/components/layout/app-shell'
import { AgendaPage } from '@/pages/agenda-page'
import { FinancesPage } from '@/pages/finances-page'
import { GoalsPage } from '@/pages/goals-page'
import { HomePage } from '@/pages/home-page'
import { OnboardingPage } from '@/pages/onboarding-page'
import { PlannerPage } from '@/pages/planner-page'
import { ProfilePage } from '@/pages/profile-page'
import { WelcomePage } from '@/pages/welcome-page'

import { OnlyBeforeSetup, RequireSetup } from './route-guards'

export const router = createBrowserRouter([
  {
    element: <OnlyBeforeSetup />,
    children: [
      { path: '/bem-vindo', element: <WelcomePage /> },
      { path: '/configurar', element: <OnboardingPage /> },
    ],
  },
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
          { path: 'metas', element: <GoalsPage /> },
          { path: 'perfil', element: <ProfilePage /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
