import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'

import { AppShell } from '@/components/layout/app-shell'
import { HomePage } from '@/pages/home-page'

import { OnlyBeforeSetup, RequireAccountForSetup, RequireSetup } from './route-guards'

/**
 * Tela de demonstração da identidade (/demo): só em desenvolvimento ou quando
 * VITE_DESIGN_PREVIEW=true. Usa valores de exemplo, então não vai para produção.
 */
const designPreview: RouteObject[] =
  import.meta.env.DEV || import.meta.env.VITE_DESIGN_PREVIEW === 'true'
    ? [{ path: '/demo', lazy: async () => ({ Component: (await import('@/pages/demo-page')).DemoPage }) }]
    : []

/** Telas além do Início carregam só quando abertas (app inicial menor; tudo fica no cache offline). */
const page =
  <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) =>
  async () => ({ Component: (await load())[name] })

export const router = createBrowserRouter([
  ...designPreview,
  {
    element: <OnlyBeforeSetup />,
    children: [
      { path: '/bem-vindo', lazy: page(() => import('@/pages/welcome-page'), 'WelcomePage') },
      { path: '/entrar', lazy: page(() => import('@/pages/auth-page'), 'AuthPage') },
    ],
  },
  { element: <RequireAccountForSetup />, children: [{ path: '/configurar', lazy: page(() => import('@/pages/onboarding-page'), 'OnboardingPage') }] },
  { path: '/confirmar', lazy: page(() => import('@/pages/confirm-page'), 'ConfirmPage') },
  { path: '/nova-senha', lazy: page(() => import('@/pages/new-password-page'), 'NewPasswordPage') },
  {
    element: <RequireSetup />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'planner', lazy: page(() => import('@/pages/planner-page'), 'PlannerPage') },
          { path: 'planner/habitos', lazy: page(() => import('@/pages/habits-page'), 'HabitsPage') },
          { path: 'planner/rotinas', lazy: page(() => import('@/pages/routines-page'), 'RoutinesPage') },
          { path: 'planner/compras', lazy: page(() => import('@/pages/shopping-page'), 'ShoppingPage') },
          { path: 'planner/notas', lazy: page(() => import('@/pages/notes-page'), 'NotesPage') },
          { path: 'agenda', lazy: page(() => import('@/pages/agenda-page'), 'AgendaPage') },
          { path: 'financas', lazy: page(() => import('@/pages/finances-page'), 'FinancesPage') },
          { path: 'financas/ano', lazy: page(() => import('@/pages/year-page'), 'YearPage') },
          { path: 'financas/fechamento', lazy: page(() => import('@/pages/report-page'), 'ReportPage') },
          { path: 'financas/bancos', lazy: page(() => import('@/pages/banks-page'), 'BanksPage') },
          { path: 'financas/dividas', lazy: page(() => import('@/pages/loans-page'), 'LoansPage') },
          { path: 'financas/cartao/:id', lazy: page(() => import('@/pages/card-page'), 'CardPage') },
          { path: 'metas', lazy: page(() => import('@/pages/goals-page'), 'GoalsPage') },
          { path: 'metas/projetos/:id', lazy: page(() => import('@/pages/project-page'), 'ProjectPage') },
          { path: 'metas/:id', lazy: page(() => import('@/pages/goal-page'), 'GoalPage') },
          { path: 'compartilhados', lazy: page(() => import('@/pages/shared-page'), 'SharedPage') },
          { path: 'compartilhados/:id', lazy: page(() => import('@/pages/shared-space-page'), 'SharedSpacePage') },
          { path: 'convite/:code', lazy: page(() => import('@/pages/invite-page'), 'InvitePage') },
          { path: 'perfil', lazy: page(() => import('@/pages/profile-page'), 'ProfilePage') },
          { path: 'assistente', lazy: page(() => import('@/pages/assistant-page'), 'AssistantPage') },
          { path: 'perfil/bloqueio', lazy: page(() => import('@/pages/lock-page'), 'LockPage') },
          { path: 'perfil/notificacoes', lazy: page(() => import('@/pages/notifications-page'), 'NotificationsPage') },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
