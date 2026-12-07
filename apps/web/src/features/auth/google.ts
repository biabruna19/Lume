import { supabase } from '@/lib/supabase'
import { supabaseBaseUrl } from '@/lib/supabase-url'

/**
 * O Google só funciona depois de ativado no Supabase (Authentication → Providers → Google,
 * com o Client ID do Google Cloud). Antes de mandar a pessoa para o Google, conferimos na
 * configuração pública do Supabase se ele está ativo, para não cair numa página de erro.
 */
export async function googleEnabled(): Promise<boolean> {
  const url = supabaseBaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined)
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()
  if (!url || !key) return false
  try {
    const res = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    if (!res.ok) return false
    const settings = (await res.json()) as { external?: Record<string, boolean> }
    return settings.external?.google === true
  } catch {
    return false
  }
}

export async function signInWithGoogle() {
  if (!supabase) return { error: 'off' as const }
  if (!(await googleEnabled())) return { error: 'disabled' as const }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}/` },
  })
  return { error: error ? ('failed' as const) : null }
}
