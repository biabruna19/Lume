import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'

import { supabaseBaseUrl } from './supabase-url'

/**
 * Cliente do Supabase. Só existe quando as variáveis públicas estão definidas
 * (VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY, ver .env.example). A chave `anon`
 * é pública por natureza: a proteção dos dados vem das regras de RLS do banco.
 * A chave `service_role` NUNCA vai para o frontend.
 *
 * Sem as variáveis, o app funciona só neste aparelho (como na Etapa 1).
 */
const url = supabaseBaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined)
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || undefined

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
      })
    : null

export const cloudEnabled = supabase !== null

/**
 * Sessão já salva neste aparelho, lida na hora (sem rede). Serve para o app abrir
 * direto no Início, sem esperar o Supabase renovar o login pela internet (no iPhone,
 * o app instalado costuma reabrir do zero). A renovação continua em segundo plano;
 * se o login não valer mais, o Supabase avisa "saiu" e o app volta para a abertura.
 */
export function storedSession(): Session | null {
  if (!url) return null
  try {
    const key = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`
    const raw = JSON.parse(localStorage.getItem(key) ?? 'null') as Session | null
    return raw && typeof raw.refresh_token === 'string' && raw.user?.id ? raw : null
  } catch {
    return null
  }
}
