import type { ScheduledNotification } from '@/features/notifications/schedule'
import type { NotificationSettings } from '@/features/notifications/settings'

import type { CloudApi, CloudScheduled } from './cloud-api'

type SettingsStore = {
  get(): NotificationSettings
  dirty(): boolean
  markSent(): void
  replaceFromServer(raw: unknown): void
}

/** Preferências: o que mudou aqui vai para a conta; senão, a conta passa a valer aqui. */
export async function syncNotificationSettings(api: CloudApi, store: SettingsStore) {
  if (store.dirty()) {
    const s = store.get()
    await api.saveNotificationSettings(s, s.updatedAt)
    store.markSent()
    return
  }
  const remote = await api.loadNotificationSettings()
  if (remote) store.replaceFromServer({ ...(remote.settings as object), updatedAt: remote.updated_at })
}

export const toCloudScheduled = (n: ScheduledNotification): CloudScheduled => ({ key: n.key, kind: n.kind, title: n.title, body: n.body, url: n.url, scheduled_for: n.at.toISOString() })

/** Assinatura da agenda (sem o horário dos avisos imediatos, que muda a cada cálculo). */
export const scheduleSignature = (rows: ScheduledNotification[]) =>
  JSON.stringify(rows.map((r) => [r.key, r.title, r.body, r.url, r.kind === 'spending' ? '' : r.at.toISOString()]))

let lastSignature: string | null = null
/** Só para testes. */
export const resetScheduleSignature = () => {
  lastSignature = null
}

/**
 * Envia a agenda de avisos: cria/atualiza os que valem e apaga os não enviados que
 * não valem mais (conta paga, tarefa concluída, compromisso mudou de horário).
 * Sem avisos no celular na conta, a agenda fica vazia. Nada muda = nada é enviado.
 */
export async function syncSchedule(api: CloudApi, rows: ScheduledNotification[], push: boolean) {
  const wanted = push ? rows : []
  const signature = scheduleSignature(wanted)
  if (signature === lastSignature) return
  const existing = await api.listScheduled()
  await api.upsertScheduled(wanted.map(toCloudScheduled))
  const keep = new Set(wanted.map((r) => r.key))
  await api.deleteScheduled(existing.filter((k) => !keep.has(k)))
  lastSignature = signature
}
