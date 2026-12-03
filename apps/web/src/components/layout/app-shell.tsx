import { useState } from 'react'
import { Outlet } from 'react-router'

import { BottomNav } from './bottom-nav'
import { QuickAddSheet } from './quick-add-sheet'

/**
 * Moldura das áreas principais: conteúdo em coluna (otimizado para celular,
 * centralizado no computador) + barra inferior com o botão de ação rápida.
 */
export function AppShell() {
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  return (
    <div className="min-h-dvh pt-safe">
      <main className="mx-auto w-full max-w-xl px-5 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <Outlet context={{ openQuickAdd: () => setQuickAddOpen(true) } satisfies ShellContext} />
      </main>
      <BottomNav onQuickAdd={() => setQuickAddOpen(true)} />
      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  )
}

export type ShellContext = { openQuickAdd: () => void }
