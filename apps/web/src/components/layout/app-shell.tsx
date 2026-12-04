import { useState } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'

import { LumeBackground } from '@/components/visual/LumeBackground'
import { LazyTransactionEditor } from '@/features/finance/transaction-editor-lazy'
import { LazyEventEditor } from '@/features/agenda/event-editor-lazy'
import { LazyGoalEditor } from '@/features/goals/goal-editor-lazy'
import { LazyNoteEditor, LazyTaskEditor } from '@/features/planner/editors-lazy'

import { BottomNav } from './bottom-nav'
import { QuickAddSheet } from './quick-add-sheet'
import { SideNav } from './side-nav'

/**
 * Moldura das áreas principais.
 * Celular/tablet: coluna única + barra inferior. Computador: navegação lateral
 * e conteúdo mais largo. No modo escuro, a onda ambiente discreta fica na base.
 */
export function AppShell() {
  const [quickAdd, setQuickAdd] = useState<{ open: boolean; mode?: 'expense' | 'income' }>({ open: false })
  const { pathname } = useLocation()
  const openQuickAdd = (mode?: 'expense' | 'income') => setQuickAdd({ open: true, mode })
  return (
    <div className="relative min-h-dvh bg-bg pt-safe lg:flex">
      <div className="in-data-[mode=light]:hidden">
        <LumeBackground variant="ambient" fixed />
      </div>
      <SideNav onQuickAdd={() => openQuickAdd()} />
      <main key={pathname} className="animate-rise relative z-10 mx-auto w-full max-w-xl flex-1 px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] md:max-w-3xl md:px-8 lg:max-w-6xl lg:px-10 lg:pb-14 lg:pt-4">
        <Outlet context={{ openQuickAdd } satisfies ShellContext} />
      </main>
      <BottomNav onQuickAdd={() => openQuickAdd()} />
      <QuickAddSheet open={quickAdd.open} initialMode={quickAdd.mode} onClose={() => setQuickAdd({ open: false })} />
      <LazyTransactionEditor />
      <LazyTaskEditor />
      <LazyNoteEditor />
      <LazyEventEditor />
      <LazyGoalEditor />
      {/* nova tela começa do topo; voltar devolve a posição anterior */}
      <ScrollRestoration />
    </div>
  )
}

export type ShellContext = { openQuickAdd: (mode?: 'expense' | 'income') => void }
