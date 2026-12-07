/**
 * Cópia completa dos dados deste aparelho (tudo que o LUME guarda em `lume.*`):
 * lançamentos, contas e cartões, orçamentos, contas fixas, tarefas, hábitos,
 * rotinas, notas, agenda, metas, preferências e conversa com o assistente.
 * Com conta, o aparelho já tem tudo que está na nuvem depois de sincronizar.
 * Ficam de fora só as filas internas de exclusão.
 */
export type Backup = { app: 'LUME'; version: string; exportedAt: string; data: Record<string, unknown> }

export function collectBackup(storage: Storage = localStorage, now = new Date(), version = __APP_VERSION__): Backup {
  const data: Record<string, unknown> = {}
  const keys: string[] = []
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k && k.startsWith('lume.') && !k.endsWith('-deleted')) keys.push(k)
  }
  for (const k of keys.sort()) {
    const raw = storage.getItem(k)
    if (raw === null) continue
    try {
      data[k.slice('lume.'.length)] = JSON.parse(raw)
    } catch {
      data[k.slice('lume.'.length)] = raw
    }
  }
  return { app: 'LUME', version, exportedAt: now.toISOString(), data }
}

/** Baixa o arquivo `lume-dados-AAAA-MM-DD.json`. */
export function downloadBackup(now = new Date()) {
  const backup = collectBackup(localStorage, now)
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  a.href = url
  a.download = `lume-dados-${day}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
