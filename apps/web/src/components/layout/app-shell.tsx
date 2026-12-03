import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { BottomNav } from './bottom-nav'
import { QuickAddSheet } from './quick-add-sheet'

/**
 * Moldura das áreas principais (layout da prancha): fundo preto liso, conteúdo
 * em coluna (celular primeiro, centralizado no computador), transição suave
 * entre telas e barra inferior com o botão de ação rápida.
 */
export function AppShell() {
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const { pathname } = useLocation()
  return (
    <div className="min-h-dvh bg-bg pt-safe">
      <main key={pathname} className="animate-rise mx-auto w-full max-w-xl px-5 pb-[calc(7rem+env(safe-area-inset-bottom))]">
        <Outlet context={{ openQuickAdd: () => setQuickAddOpen(true) } satisfies ShellContext} />
      </main>
      <BottomNav onQuickAdd={() => setQuickAddOpen(true)} />
      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  )
}

export type ShellContext = { openQuickAdd: () => void }
