import type { ConnectStart } from './bank-api'

/**
 * Abre o widget oficial da Pluggy (Pluggy Connect). A pessoa escolhe o banco e
 * autoriza o compartilhamento lá dentro: a senha vai direto para a Pluggy/instituição,
 * nunca passa pelo LUME. O pacote só é baixado quando a pessoa toca em "Conectar".
 * Resolve com o id da conexão (item) criada ou atualizada, ou null se fechou sem concluir.
 */
export async function openPluggyConnect(start: ConnectStart): Promise<{ itemId: string } | null> {
  const { PluggyConnect } = await import('pluggy-connect-sdk')
  return new Promise((resolve, reject) => {
    let done = false
    const finish = (v: { itemId: string } | null, err?: Error) => {
      if (done) return
      done = true
      if (err) reject(err)
      else resolve(v)
    }
    const widget = new PluggyConnect({
      connectToken: start.connectToken,
      includeSandbox: start.includeSandbox,
      ...(start.updateItem ? { updateItem: start.updateItem } : {}),
      language: 'pt',
      theme: document.documentElement.dataset.mode === 'light' ? 'light' : 'dark',
      onSuccess: ({ item }) => finish({ itemId: item.id }),
      onError: (e) => {
        // erro de login no banco também chega aqui com o item: a conexão existe e pede ação
        if (e.data?.item?.id) finish({ itemId: e.data.item.id })
        else finish(null, new Error(e.code ?? 'connect_error'))
      },
      onClose: () => finish(null),
    })
    widget.init().catch((e: unknown) => finish(null, e instanceof Error ? e : new Error('connect_error')))
  })
}
