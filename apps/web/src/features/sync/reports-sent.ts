import type { ReportsSent } from './sync-engine'

/** Meses do histórico já enviados à conta (para não reenviar o mesmo retrato). */
const KEY = 'lume.reports-sent.v1'

export const reportsSent: ReportsSent & { clear(): void } = {
  get() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? '{}')
      return v && typeof v === 'object' ? v : {}
    } catch {
      return {}
    }
  },
  set(v) {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      // sem armazenamento: reenvia na próxima vez (o banco só atualiza)
    }
  },
  clear() {
    try {
      localStorage.removeItem(KEY)
    } catch {
      // nada
    }
  },
}
