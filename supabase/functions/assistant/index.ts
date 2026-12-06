// LUME · assistente com IA (Claude). Chamado pelo app com o login da pessoa.
//
// - As ferramentas e as instruções ficam AQUI (o app não escolhe o que a IA pode fazer).
// - A IA não acessa o banco: ela pede ferramentas; o app executa com os dados da própria
//   pessoa e devolve o resultado. Ações só viram cartões que a pessoa confirma.
// - Segredos (nunca no app nem no repositório): ANTHROPIC_API_KEY.
//   SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY já existem em toda Edge Function.
// - Opcional: ASSISTANT_DAILY_LIMIT (padrão 60 chamadas por pessoa por dia).
import Anthropic from 'npm:@anthropic-ai/sdk@1.17.0'
import { createClient } from 'npm:@supabase/supabase-js@2'

import { sanitizeConversation, systemPrompt, TOOLS } from '../_shared/assistant-tools.ts'

const MODEL = 'claude-opus-5-5'
const env = (k: string) => Deno.env.get(k) ?? ''
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })
const fail = (code: string, status: number) => reply({ error: code }, status)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return fail('method', 405)
  if (!env('ANTHROPIC_API_KEY')) return fail('not_configured', 503)

  // quem está pedindo (o token vem do login do app)
  const auth = req.headers.get('Authorization') ?? ''
  const asUser = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } })
  const { data: userData } = await asUser.auth.getUser(auth.replace(/^Bearer\s+/i, ''))
  const user = userData?.user
  if (!user) return fail('unauthorized', 401)

  let body: { messages?: unknown; today?: unknown; weekday?: unknown }
  try {
    body = await req.json()
  } catch {
    return fail('bad_request', 400)
  }
  const messages = sanitizeConversation(body.messages)
  const today = typeof body.today === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.today) ? body.today : new Date().toISOString().slice(0, 10)
  const weekday = Number.isInteger(body.weekday) && (body.weekday as number) >= 0 && (body.weekday as number) <= 6 ? (body.weekday as number) : new Date(`${today}T12:00:00Z`).getUTCDay()
  if (!messages) return fail('bad_request', 400)

  // limite diário por pessoa (soma atômica no banco)
  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
  const limit = Number(env('ASSISTANT_DAILY_LIMIT')) || 60
  const { data: allowed, error: quotaError } = await admin.rpc('assistant_take_quota', { p_user: user.id, p_limit: limit })
  if (quotaError) return fail('quota_unavailable', 503)
  if (!allowed) return fail('daily_limit', 429)

  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), maxRetries: 1, timeout: 90_000 })
  try {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      // se o modelo recusar por política, a própria API tenta o modelo recomendado
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: systemPrompt(today, weekday),
      tools: TOOLS,
      messages: messages as Anthropic.Beta.BetaMessageParam[],
    })
    // o app guarda a resposta inteira (inclusive o raciocínio) e devolve na próxima chamada
    return reply({ content: res.content, stop_reason: res.stop_reason })
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return fail('busy', 429)
    if (e instanceof Anthropic.BadRequestError) return fail('bad_request', 400)
    if (e instanceof Anthropic.AuthenticationError) return fail('not_configured', 503)
    if (e instanceof Anthropic.APIError) return fail('upstream', 502)
    return fail('upstream', 502)
  }
})
