// LUME · excluir a conta (pedido da própria pessoa, logada).
//
// 1. Desconecta o que está fora do LUME: revoga o acesso ao Google Agenda e apaga
//    as conexões de banco na Pluggy (melhor esforço: se o serviço não responder, segue).
// 2. Apaga o usuário no Supabase Auth. Todas as tabelas apontam para auth.users com
//    `on delete cascade`: lançamentos, planner, metas, avisos, tudo vai junto.
// Exige o corpo { "confirm": "EXCLUIR" } para não ser chamada por engano.
// Segredos usados (só no servidor): SUPABASE_SERVICE_ROLE_KEY; PLUGGY_CLIENT_ID/SECRET se houver.
import { createClient } from 'npm:@supabase/supabase-js@2'

const env = (k: string) => Deno.env.get(k) ?? ''
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
const fail = (code: string, status: number) => reply({ error: code }, status)
const enc = encodeURIComponent

/** Apaga as conexões na Pluggy (mesmos endpoints da função bank: POST /auth e DELETE /items/{id}). */
async function deletePluggyItems(itemIds: string[]) {
  if (!itemIds.length || !env('PLUGGY_CLIENT_ID') || !env('PLUGGY_CLIENT_SECRET')) return
  const res = await fetch('https://api.pluggy.ai/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: env('PLUGGY_CLIENT_ID'), clientSecret: env('PLUGGY_CLIENT_SECRET'), nonExpiring: false }),
  })
  if (!res.ok) return
  const apiKey = (await res.json())?.apiKey
  if (typeof apiKey !== 'string') return
  for (const id of itemIds) await fetch(`https://api.pluggy.ai/items/${enc(id)}`, { method: 'DELETE', headers: { 'X-API-KEY': apiKey } }).catch(() => null)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return fail('method', 405)

  const auth = req.headers.get('Authorization') ?? ''
  const asUser = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: userData } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ''))
  const user = userData?.user
  if (!user) return fail('unauthorized', 401)

  let body: { confirm?: unknown }
  try {
    body = await req.json()
  } catch {
    return fail('bad_request', 400)
  }
  if (body.confirm !== 'EXCLUIR') return fail('confirm', 400)

  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })

  // serviços externos: não impedem a exclusão se falharem
  try {
    const { data: link } = await admin.from('google_calendar_links').select('refresh_token').eq('user_id', user.id).maybeSingle()
    if (link?.refresh_token) await fetch(`https://oauth2.googleapis.com/revoke?token=${enc(link.refresh_token)}`, { method: 'POST' }).catch(() => null)
  } catch {
    // segue
  }
  try {
    const { data: conns } = await admin.from('bank_connections').select('provider_item_id').eq('user_id', user.id)
    await deletePluggyItems((conns ?? []).map((c: { provider_item_id: string }) => c.provider_item_id).filter(Boolean))
  } catch {
    // segue
  }

  const { error } = await admin.auth.admin.deleteUser(user.id)
  if (error) return fail('delete_failed', 500)
  return reply({ deleted: true })
})
