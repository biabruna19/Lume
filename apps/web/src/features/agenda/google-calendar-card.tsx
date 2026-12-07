import { CalendarSync, Link2Off, RefreshCw, TriangleAlert } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'

import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { useAuth } from '@/features/auth/use-auth'
import { useCloudSync } from '@/features/sync/use-cloud-sync'
import { supabase } from '@/lib/supabase'

import { deviceTimeZone, GoogleCalendarError, googleErrorText, supabaseGoogleCalendarApi, type GoogleStatus } from './google-calendar'

const AUTO_EVERY = 10 * 60_000

const ago = (iso: string | null) => {
  if (!iso) return 'ainda não sincronizado'
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000)
  if (min < 2) return 'sincronizado agora'
  if (min < 60) return `sincronizado há ${min} min`
  return `sincronizado em ${new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
}

/**
 * Google Agenda na tela Agenda: conectar (autorização no Google), sincronizar nos dois
 * sentidos e desconectar. Precisa de conta: sem login, explica em vez de um botão morto.
 */
export function GoogleCalendarCard() {
  const { session } = useAuth()
  const api = useMemo(() => (supabase && session ? supabaseGoogleCalendarApi(supabase) : null), [session])
  const cloud = useCloudSync()
  const cloudRef = useRef(cloud)
  useEffect(() => {
    cloudRef.current = cloud
  }, [cloud])
  const [params, setParams] = useSearchParams()
  // volta da autorização: ?google=ok|erro|cancelado
  const [back] = useState(() => params.get('google'))
  const [status, setStatus] = useState<GoogleStatus | null>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<'connect' | 'sync' | 'disconnect' | null>(null)
  const [message, setMessage] = useState<string | null>(back === 'ok' ? 'Google Agenda conectado.' : null)
  const [error, setError] = useState<string | null>(
    back === 'cancelado' ? 'A autorização foi cancelada no Google.' : back && back !== 'ok' ? 'Não foi possível conectar ao Google. Tente de novo.' : null,
  )

  const load = useCallback(async () => {
    if (!api) return null
    try {
      const s = await api.status()
      setStatus(s)
      return s
    } catch {
      setStatus(null)
      return null
    }
  }, [api])

  // envia o que mudou no aparelho, sincroniza com o Google e traz o resultado
  const syncNow = useCallback(async (quiet = false) => {
    if (!api) return
    setBusy('sync')
    setError(null)
    try {
      cloudRef.current.syncNow()
      for (let i = 0; i < 40 && cloudRef.current.status === 'syncing'; i++) await new Promise((r) => setTimeout(r, 250))
      const r = await api.sync(deviceTimeZone())
      cloudRef.current.syncNow()
      if (!quiet && !r.skipped) {
        const parts = [r.pulled && `${r.pulled} do Google`, r.pushed && `${r.pushed} enviado${r.pushed > 1 ? 's' : ''} ao Google`, r.removed && `${r.removed} removido${r.removed > 1 ? 's' : ''}`].filter(Boolean)
        setMessage(parts.length ? `Pronto: ${parts.join(', ')}.` : 'Tudo em dia com o Google.')
      }
      await load()
    } catch (e) {
      setError(googleErrorText(e instanceof GoogleCalendarError ? e.code : 'upstream'))
      await load()
    } finally {
      setBusy(null)
    }
  }, [api, load])

  // ao abrir a tela: limpa o ?google= e sincroniza se faz tempo (ou acabou de conectar)
  useEffect(() => {
    // tira o ?google= do endereço (depois do primeiro desenho)
    const clean = back
      ? setTimeout(() =>
          setParams((p) => {
            const next = new URLSearchParams(p)
            next.delete('google')
            return next
          }, { replace: true }),
        )
      : undefined
    if (!api) return () => clearTimeout(clean)
    let alive = true
    void (async () => {
      let s: GoogleStatus | null = null
      let failed = ''
      try {
        s = await api.status()
      } catch (e) {
        failed = e instanceof GoogleCalendarError ? e.code : 'upstream'
      }
      if (!alive) return
      setStatus(s)
      if (failed) setError(googleErrorText(failed))
      if (s?.connected && s.status === 'active' && (back === 'ok' || !s.lastSyncedAt || Date.now() - Date.parse(s.lastSyncedAt) > AUTO_EVERY)) void syncNow(back !== 'ok')
    })()
    return () => {
      alive = false
      clearTimeout(clean)
    }
  }, [api, back, setParams, syncNow])

  const connect = async () => {
    if (!api) return
    setBusy('connect')
    setError(null)
    try {
      window.location.assign(await api.connect(deviceTimeZone()))
    } catch (e) {
      setError(googleErrorText(e instanceof GoogleCalendarError ? e.code : 'upstream'))
      setBusy(null)
    }
  }

  const disconnect = async () => {
    if (!api) return
    setBusy('disconnect')
    setError(null)
    try {
      await api.disconnect()
      cloudRef.current.syncNow()
      setMessage('Google Agenda desconectado.')
      setOpen(false)
      await load()
    } catch (e) {
      setError(googleErrorText(e instanceof GoogleCalendarError ? e.code : 'upstream'))
    } finally {
      setBusy(null)
    }
  }

  const connected = !!status?.connected
  const attention = status?.status === 'needs_action'
  const line = !api
    ? 'Entre na sua conta para ligar'
    : !status
      ? 'Verificando…'
      : !status.configured
        ? 'Ainda não ativado no servidor'
        : !connected
          ? 'Não conectado'
          : attention
            ? 'Precisa reconectar'
            : busy === 'sync'
              ? 'Sincronizando…'
              : ago(status.lastSyncedAt)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog"
        className="flex min-h-12 w-full items-center gap-3 rounded-[var(--lume-radius-md)] border border-line bg-surface px-4 py-2.5 text-left transition hover:border-accent">
        <CalendarSync className={`size-5 shrink-0 ${connected ? 'text-accent-2' : 'text-fg-3'} ${busy === 'sync' ? 'animate-spin' : ''}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-lume-body font-medium">Google Agenda</span>
          <span className={`block truncate text-lume-aux ${attention ? 'text-[var(--lume-danger)]' : 'text-fg-3'}`}>{connected && status?.email ? `${status.email} · ${line}` : line}</span>
        </span>
      </button>
      {message || error ? (
        <p role={error ? 'alert' : 'status'} className={`text-lume-aux ${error ? 'text-[var(--lume-danger)]' : 'text-accent-2'}`}>{error ?? message}</p>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)} title="Google Agenda">
        <div className="space-y-4 text-lume-body text-fg-2">
          {!api ? (
            <p>Para ligar com o Google Agenda, entre na sua conta em <b className="font-semibold text-fg">Perfil</b>.</p>
          ) : !status ? (
            <p>Verificando…</p>
          ) : !status.configured ? (
            <p>A ligação com o Google Agenda ainda não foi ativada no servidor do LUME.</p>
          ) : connected ? (
            <>
              <p>
                Conectado a <b className="font-semibold text-fg">{status.email ?? 'sua conta Google'}</b>. O que você cria, edita ou exclui aqui vai para o Google, e o que muda no
                Google aparece aqui.
              </p>
              {attention ? (
                <p className="flex items-start gap-2 text-[var(--lume-danger)]"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> O Google pediu uma nova autorização.</p>
              ) : null}
              {error ? <p role="alert" className="text-[var(--lume-danger)]">{error}</p> : null}
              {attention ? (
                <Button onClick={() => void connect()} disabled={!!busy}>{busy === 'connect' ? 'Abrindo o Google…' : 'Reconectar'}</Button>
              ) : (
                <Button onClick={() => void syncNow()} disabled={!!busy}>
                  <RefreshCw className={`size-4 ${busy === 'sync' ? 'animate-spin' : ''}`} aria-hidden /> {busy === 'sync' ? 'Sincronizando…' : 'Sincronizar agora'}
                </Button>
              )}
              <Button variant="ghost" onClick={() => void disconnect()} disabled={!!busy}>
                <Link2Off className="size-4" aria-hidden /> {busy === 'disconnect' ? 'Desconectando…' : 'Desconectar'}
              </Button>
              <p className="text-lume-aux text-fg-3">Ao desconectar, os eventos que vieram do Google saem do LUME. Os criados aqui continuam.</p>
            </>
          ) : (
            <>
              <p>Ligue sua agenda principal do Google ao LUME, nos dois sentidos:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>seus eventos do Google aparecem na Agenda do LUME;</li>
                <li>o que você cria, edita ou exclui no LUME vai para o Google;</li>
                <li>você pode desconectar quando quiser.</li>
              </ul>
              {error ? <p role="alert" className="text-[var(--lume-danger)]">{error}</p> : null}
              <Button onClick={() => void connect()} disabled={!!busy}>{busy === 'connect' ? 'Abrindo o Google…' : 'Conectar Google Agenda'}</Button>
            </>
          )}
        </div>
      </Sheet>
    </>
  )
}
