import { useRegisterSW } from 'virtual:pwa-register/react'

/**
 * Avisa quando há nova versão do LUME instalada em segundo plano.
 * O usuário escolhe quando recarregar (nunca no meio de um lançamento).
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null
  return (
    <div role="status" className="fixed inset-x-4 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-line bg-surface-2 p-3 shadow-xl animate-fade-in">
      <p className="flex-1 text-sm">Nova versão do LUME disponível.</p>
      <button type="button" onClick={() => setNeedRefresh(false)} className="px-2 text-sm text-fg-2">Depois</button>
      <button type="button" onClick={() => updateServiceWorker(true)} className="rounded-full bg-accent px-3 py-1.5 text-sm font-semibold text-on-accent">
        Atualizar
      </button>
    </div>
  )
}
