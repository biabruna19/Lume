import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Google Agenda (mão dupla) pela Edge Function `google-calendar`. O app nunca vê o
 * token do Google: a função guarda a autorização e sincroniza `calendar_events`;
 * depois a sincronização normal do LUME traz o resultado para o aparelho.
 */
export type GoogleStatus = { configured: boolean; connected: boolean; email: string | null; status: 'active' | 'needs_action' | null; lastSyncedAt: string | null }
export type GoogleSyncResult = { pulled: number; pushed: number; removed: number; skipped?: boolean }

export class GoogleCalendarError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

export const googleErrorText = (code: string) =>
  ({
    offline: 'Sem internet. Tente de novo quando estiver conectado.',
    not_configured: 'A ligação com o Google Agenda ainda não foi ativada no servidor do LUME.',
    needs_action: 'O Google pediu uma nova autorização. Toque em Reconectar.',
    unauthorized: 'Entre na sua conta de novo para continuar.',
  })[code] ?? 'Não foi possível falar com o Google agora. Tente de novo em instantes.'

export type GoogleCalendarApi = {
  status(): Promise<GoogleStatus>
  /** Endereço da tela de autorização do Google. */
  connect(timeZone: string): Promise<string>
  sync(timeZone: string): Promise<GoogleSyncResult>
  disconnect(): Promise<void>
}

export const deviceTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'
  } catch {
    return 'America/Sao_Paulo'
  }
}

export function supabaseGoogleCalendarApi(sb: SupabaseClient): GoogleCalendarApi {
  const call = async <T>(action: string, extra: Record<string, unknown> = {}): Promise<T> => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) throw new GoogleCalendarError('offline')
    const { data, error } = await sb.functions.invoke('google-calendar', { body: { action, ...extra } })
    if (error) {
      let code = 'upstream'
      try {
        const body = await (error as { context?: Response }).context?.json()
        if (typeof body?.error === 'string') code = body.error
      } catch {
        // sem corpo legível
      }
      throw new GoogleCalendarError(code)
    }
    return data as T
  }
  return {
    status: () => call<GoogleStatus>('status'),
    connect: async (timeZone) => (await call<{ url: string }>('connect', { timeZone })).url,
    sync: (timeZone) => call<GoogleSyncResult>('sync', { timeZone }),
    disconnect: async () => {
      await call('disconnect')
    },
  }
}
