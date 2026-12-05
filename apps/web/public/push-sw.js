/* LUME · avisos no celular (Web Push). Carregado pelo service worker do app (importScripts). */
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const url = typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/'
  event.waitUntil(
    self.registration.showNotification(typeof data.title === 'string' && data.title ? data.title : 'LUME', {
      body: typeof data.body === 'string' ? data.body : '',
      icon: '/pwa-192.png',
      tag: typeof data.tag === 'string' ? data.tag : undefined,
      data: { url },
    }),
  )
})

// Tocar no aviso abre o LUME na tela certa (reaproveita a janela aberta, se houver).
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const raw = event.notification.data && event.notification.data.url
  const url = typeof raw === 'string' && raw.startsWith('/') ? raw : '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const win = list.find((c) => new URL(c.url).origin === self.location.origin)
      if (win) return win.focus().then((c) => (c && 'navigate' in c ? c.navigate(url) : undefined))
      return self.clients.openWindow(url)
    }),
  )
})
