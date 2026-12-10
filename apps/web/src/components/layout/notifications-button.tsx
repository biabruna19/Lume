import { AlertTriangle, Bell, BellOff, CalendarClock, ChevronRight, Info, Settings2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router'

import type { Alert } from '@/features/notifications/alerts'
import { useNotificationSettings } from '@/features/notifications/settings'
import { useNotifySources } from '@/features/notifications/sources'

/** O cálculo dos avisos chega logo depois da tela (fica fora do pacote inicial). */
type Build = typeof import('@/features/notifications/alerts').buildAlerts
let loaded: Build | null = null
function useBuildAlerts() {
  const [build, setBuild] = useState<Build | null>(() => loaded)
  useEffect(() => {
    if (build) return
    let alive = true
    import('@/features/notifications/alerts').then((m) => {
      loaded = m.buildAlerts
      if (alive) setBuild(() => m.buildAlerts)
    })
    return () => {
      alive = false
    }
  }, [build])
  return build
}

/** Avisos já vistos (só neste aparelho): o ponto no sino é para o que é novo. */
const SEEN = 'lume.alerts-seen.v1'
const seenListeners = new Set<() => void>()
let seenCache: string | null = null
const readSeen = () => {
  if (seenCache === null) {
    try {
      seenCache = localStorage.getItem(SEEN) ?? '[]'
    } catch {
      seenCache = '[]'
    }
  }
  return seenCache
}
function markSeen(keys: string[]) {
  const all = [...new Set([...keys, ...(JSON.parse(readSeen()) as string[])])].slice(0, 300)
  seenCache = JSON.stringify(all)
  try {
    localStorage.setItem(SEEN, seenCache)
  } catch {
    // sem armazenamento
  }
  seenListeners.forEach((l) => l())
}
const useSeen = () => {
  const raw = useSyncExternalStore((l) => (seenListeners.add(l), () => seenListeners.delete(l)), readSeen, readSeen)
  return useMemo(() => new Set(JSON.parse(raw) as string[]), [raw])
}

/** Atualiza "agora" a cada minuto (avisos de horário mudam com o tempo). */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

const levelIcon = { danger: AlertTriangle, warning: CalendarClock, info: Info }
const levelColor = { danger: 'var(--lume-danger)', warning: 'var(--lume-warning)', info: 'var(--lume-info)' }

/**
 * Sino do cabeçalho: central de avisos calculada dos seus dados (contas, compromissos,
 * tarefas, hábitos, metas, limites, resumo da semana e fechamento do mês).
 */
export function NotificationsButton() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  const navigate = useNavigate()
  const src = useNotifySources()
  const settings = useNotificationSettings()
  const now = useNow()
  const build = useBuildAlerts()
  const alerts = useMemo(() => (build ? build(src, settings, now) : []), [build, src, settings, now])
  const seen = useSeen()
  const unread = alerts.filter((a) => !seen.has(a.key)).length

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  const close = () => {
    markSeen(alerts.map((a) => a.key))
    setOpen(false)
  }
  const go = (a: Alert) => {
    close()
    navigate(a.url)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? `Notificações: ${unread} ${unread === 1 ? 'nova' : 'novas'}` : 'Notificações'}
        aria-haspopup="dialog"
        data-tour="bell"
        className="relative -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg transition hover:bg-surface-2 active:scale-90">
        <Bell className="size-[1.35rem]" strokeWidth={1.7} aria-hidden />
        {unread ? <span className="absolute right-2 top-2 size-2.5 rounded-full bg-[var(--lume-coral)] ring-2 ring-bg" aria-hidden /> : null}
      </button>
      <dialog
        ref={ref}
        onClose={close}
        onClick={(e) => e.target === ref.current && close()}
        aria-labelledby="notif-title"
        className="m-auto max-h-[85dvh] w-[min(92vw,26rem)] overflow-y-auto rounded-[var(--lume-radius-lg)] border border-line bg-surface p-5 text-fg backdrop:bg-black/65">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="notif-title" className="text-lume-section font-semibold">Notificações</h2>
          <button type="button" onClick={close} aria-label="Fechar" className="inline-flex size-10 items-center justify-center rounded-full bg-surface-2 text-fg-2">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        {alerts.length ? (
          <ul className="space-y-2">
            {alerts.map((a) => {
              const Icon = levelIcon[a.level]
              return (
                <li key={a.key}>
                  <button type="button" onClick={() => go(a)} className="flex w-full items-start gap-3 rounded-[var(--lume-radius-md)] border border-line px-3 py-2.5 text-left transition hover:bg-surface-2">
                    <Icon className="mt-0.5 size-5 shrink-0" style={{ color: levelColor[a.level] }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-lume-card font-medium">
                        {a.title}
                        {!seen.has(a.key) ? <span className="size-1.5 shrink-0 rounded-full bg-[var(--lume-coral)]" aria-label="novo" /> : null}
                      </span>
                      <span className="block text-lume-body text-fg-2">{a.body}</span>
                    </span>
                    <ChevronRight className="mt-1 size-4 shrink-0 text-fg-3" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <span className="inline-flex size-14 items-center justify-center rounded-[var(--lume-radius-md)] border border-line bg-surface-2 text-accent-2">
              <BellOff className="size-7" strokeWidth={1.8} aria-hidden />
            </span>
            <p className="text-lume-card font-medium">Tudo em dia</p>
            <p className="text-lume-body text-fg-2">Contas a vencer, compromissos, tarefas, hábitos e metas aparecem aqui quando pedirem atenção.</p>
          </div>
        )}
        <Link to="/perfil/notificacoes" onClick={close} className="mt-4 flex min-h-11 items-center justify-center gap-1.5 text-lume-body font-medium text-accent-2 hover:text-fg">
          <Settings2 className="size-4" aria-hidden /> Preferências de avisos
        </Link>
      </dialog>
    </>
  )
}
