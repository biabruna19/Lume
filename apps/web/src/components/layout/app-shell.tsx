import { lazy, Suspense, useEffect, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation, useNavigate, useSearchParams } from 'react-router'

import { pendingInvite } from '@/features/shared/pending-invite'
import { LumeBackground } from '@/components/visual/LumeBackground'
import { LumeWaves } from '@/components/visual/LumeWaves'
import { LazyTransactionEditor } from '@/features/finance/transaction-editor-lazy'
import { LazyEventEditor } from '@/features/agenda/event-editor-lazy'
import { LazyGoalEditor } from '@/features/goals/goal-editor-lazy'
import { LazyNoteEditor, LazyTaskEditor } from '@/features/planner/editors-lazy'

import { useTourPending } from '@/features/welcome/tour-store'

import { BottomNav } from './bottom-nav'
import { QuickAddSheet } from './quick-add-sheet'
import { SideNav } from './side-nav'

const FirstStepsTour = lazy(() => import('@/features/welcome/first-steps-tour').then((m) => ({ default: m.FirstStepsTour })))

/**
 * Moldura das áreas principais.
 * Celular/tablet: coluna única + barra inferior. Computador: navegação lateral
 * e conteúdo mais largo. No modo escuro, a onda ambiente discreta fica na base.
 */
export function AppShell() {
  const [params, setParams] = useSearchParams()
  // atalho do app (?novo=despesa|entrada): já abre o lançamento
  const [quickAdd, setQuickAdd] = useState<{ open: boolean; mode?: 'expense' | 'income' }>(() => {
    const novo = params.get('novo')
    return novo === 'despesa' ? { open: true, mode: 'expense' } : novo === 'entrada' ? { open: true, mode: 'income' } : { open: false }
  })
  useEffect(() => {
    if (!params.has('novo')) return
    const id = setTimeout(() => setParams((p) => { p.delete('novo'); return p }, { replace: true }), 0)
    return () => clearTimeout(id)
  }, [params, setParams])
  const { pathname } = useLocation()
  const navigate = useNavigate()
  // convite aberto antes de entrar na conta
  useEffect(() => {
    const path = pendingInvite.take()
    if (path) navigate(path, { replace: true })
  }, [navigate])
  const tourPending = useTourPending()
  const openQuickAdd = (mode?: 'expense' | 'income') => setQuickAdd({ open: true, mode })
  // contas fixas: cria os lançamentos que venceram (ao abrir e ao voltar para o app)
  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible') void import('@/features/finance/recurring-store').then((m) => m.recurringStore.generate())
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => document.removeEventListener('visibilitychange', run)
  }, [])
  return (
    <div className="relative min-h-dvh bg-bg pt-safe lg:flex">
      <div className="in-data-[mode=light]:hidden">
        <LumeBackground variant="ambient" fixed />
      </div>
      {/* ondas no fim da página: ficam no rodapé e não acompanham a rolagem */}
      <LumeWaves scene="ambient" waveClass="h-[110px] lg:h-[150px]" className="absolute inset-x-0 bottom-0 z-0 h-[calc(4rem+env(safe-area-inset-bottom)+8rem)] in-data-[mode=light]:hidden lg:h-52" />
      <SideNav onQuickAdd={() => openQuickAdd()} />
      <main key={pathname} className="animate-rise relative z-10 mx-auto w-full max-w-xl flex-1 px-5 pb-[calc(12.5rem+env(safe-area-inset-bottom))] md:max-w-3xl md:px-8 lg:max-w-6xl lg:px-10 lg:pb-56 lg:pt-4">
        <Outlet context={{ openQuickAdd } satisfies ShellContext} />
      </main>
      <BottomNav onQuickAdd={() => openQuickAdd()} />
      <QuickAddSheet open={quickAdd.open} initialMode={quickAdd.mode} onClose={() => setQuickAdd({ open: false })} />
      <LazyTransactionEditor />
      <LazyTaskEditor />
      <LazyNoteEditor />
      <LazyEventEditor />
      <LazyGoalEditor />
      {tourPending ? (
        <Suspense fallback={null}>
          <FirstStepsTour onFirstEntry={() => openQuickAdd('expense')} />
        </Suspense>
      ) : null}
      {/* nova tela começa do topo; voltar devolve a posição anterior */}
      <ScrollRestoration />
    </div>
  )
}

export type ShellContext = { openQuickAdd: (mode?: 'expense' | 'income') => void }
