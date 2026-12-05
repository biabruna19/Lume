import type { SupabaseClient } from '@supabase/supabase-js'

import type { CloudApi } from '@/features/sync/cloud-api'

import { settingsStore } from './settings'

/**
 * Avisos no celular (Web Push). O app só conhece a chave PÚBLICA VAPID
 * (`VITE_VAPID_PUBLIC_KEY`); quem envia é a Edge Function no servidor, com a
 * chave privada nos segredos dela.
 *
 * iPhone/iPad: só funciona com o LUME instalado na tela de início (iOS 16.4+).
 */
export type PushStatus =
  | 'unsupported' // navegador sem Web Push
  | 'ios-install' // iPhone/iPad fora do app instalado
  | 'no-key' // app publicado sem a chave pública
  | 'denied' // a pessoa bloqueou as notificações do LUME
  | 'off'
  | 'on'

const vapidKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() || null

export const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

/** Service worker pronto (com limite de tempo: em desenvolvimento ele não existe). */
async function registration(timeoutMs = 8000): Promise<ServiceWorkerRegistration> {
  const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('O app ainda não terminou de instalar. Tente de novo em instantes.')), timeoutMs))
  return Promise.race([navigator.serviceWorker.ready, timeout])
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!supported()) return null
  const regs = await navigator.serviceWorker.getRegistrations()
  if (!regs.length) return null
  return (await registration()).pushManager.getSubscription()
}

export async function pushStatus(): Promise<PushStatus> {
  if (isIos() && !isStandalone()) return 'ios-install'
  if (!supported()) return 'unsupported'
  if (!vapidKey) return 'no-key'
  if (Notification.permission === 'denied') return 'denied'
  return (await currentSubscription().catch(() => null)) ? 'on' : 'off'
}

/** Chave VAPID (base64url) → bytes, como o PushManager espera. */
export function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4)
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

/** Pede permissão, assina e registra este aparelho na conta. */
export async function enablePush(api: CloudApi) {
  if (!vapidKey) throw new Error('Os avisos no celular ainda não foram configurados neste app.')
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error(permission === 'denied' ? 'As notificações estão bloqueadas para o LUME nas configurações do aparelho.' : 'Permissão não concedida.')
  const reg = await registration()
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(vapidKey) }))
  const json = sub.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('O navegador não devolveu uma assinatura válida.')
  await api.savePushSubscription({ endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth, user_agent: navigator.userAgent.slice(0, 300) })
  settingsStore.update({ delivery: { push: true } })
}

/** Para de receber neste aparelho. Se era o último, a conta para de agendar avisos. */
export async function disablePush(api: CloudApi) {
  const sub = await currentSubscription()
  if (sub) {
    await api.revokePushSubscription(sub.endpoint)
    await sub.unsubscribe()
  }
  if ((await api.countPushSubscriptions()) === 0) settingsStore.update({ delivery: { push: false } })
}

/** Ao sair da conta: este aparelho deixa de receber os avisos dela (nunca trava a saída). */
export async function leavePushOnThisDevice(sb: SupabaseClient | null) {
  try {
    const sub = await Promise.race([currentSubscription(), new Promise<null>((r) => setTimeout(() => r(null), 3000))])
    if (!sub) return
    await sb?.from('push_subscriptions').update({ revoked_at: new Date().toISOString() }).eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  } catch {
    // sem internet: a assinatura vira inválida e o servidor a desativa no próximo envio
  }
}

/** Mostra um aviso de teste NESTE aparelho (confere a permissão; não passa pelo servidor). */
export async function testHere() {
  const reg = await registration()
  await reg.showNotification('LUME', { body: 'Assim chegam os seus avisos. Tudo certo por aqui!', icon: '/pwa-192.png', tag: 'lume-teste', data: { url: '/perfil/notificacoes' } })
}
