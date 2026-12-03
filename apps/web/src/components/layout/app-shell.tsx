import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { SilkWaves } from '@/components/brand/silk-waves'

import { BottomNav } from './bottom-nav'
import { QuickAddSheet } from './quick-add-sheet'

/**
 * Moldura das áreas principais: véu de seda animado no topo, conteúdo em
 * coluna (celular primeiro, centralizado no computador), transição suave
 * entre telas e a barra inferior com o botão de ação rápida.
 */
export function AppShell() {
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const { pathname } = useLocation()
  return (
    <div className="relative min-h-dvh pt-safe">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 -z-0 h-[46vh] [mask-image:linear-gradient(to_bottom,black_30%,transparent)]">
        <div
          className="animate-drift absolute -left-1/4 -top-1/3 h-full w-[110%] rounded-full blur-3xl"
          style={{ background: 'radial-gradient(closest-side, color-mix(in oklab, var(--accent) 22%, transparent), transparent)' }}
        />
        <SilkWaves variant="ambient" className="absolute inset-0 opacity-70" />
      </div>
      <main key={pathname} className="animate-rise relative mx-auto w-full max-w-xl px-5 pb-[calc(7rem+env(safe-area-inset-bottom))]">
        <Outlet context={{ openQuickAdd: () => setQuickAddOpen(true) } satisfies ShellContext} />
      </main>
      <BottomNav onQuickAdd={() => setQuickAddOpen(true)} />
      <QuickAddSheet open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  )
}

export type ShellContext = { openQuickAdd: () => void }
