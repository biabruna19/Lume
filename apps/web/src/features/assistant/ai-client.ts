import type { SupabaseClient } from '@supabase/supabase-js'

import { LIMITS, type ChatMessage } from '../../../../../supabase/functions/_shared/assistant-tools'
import type { AssistantAction } from './actions'
import { runTool, type ToolContext } from './run-tool'

/**
 * Conversa com a IA pela Edge Function `assistant`. A IA pede ferramentas; elas
 * rodam AQUI, com os dados da própria pessoa, e o resultado volta para a IA.
 * Ações só são preparadas (viram cartões para confirmar).
 */
type Block = Record<string, unknown> & { type: string }
export type AiResponse = { content: Block[]; stop_reason: string | null }
export type Invoke = (messages: ChatMessage[]) => Promise<AiResponse>

export class AssistantError extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

const ERRORS: Record<string, string> = {
  not_configured: 'O assistente com IA ainda não foi configurado nesta publicação do app. As perguntas do dia a dia continuam funcionando sem IA.',
  unauthorized: 'Sua sessão expirou. Entre de novo na sua conta.',
  daily_limit: 'Você chegou ao limite de perguntas à IA por hoje. Amanhã libera de novo; as perguntas simples continuam funcionando.',
  busy: 'A IA está ocupada agora. Tente de novo em instantes.',
  offline: 'Sem internet. As perguntas simples funcionam offline; as abertas precisam de conexão.',
}
export const errorText = (code: string) => ERRORS[code] ?? 'Não consegui falar com a IA agora. Tente de novo em instantes.'

export function supabaseInvoke(sb: SupabaseClient, today: string, weekday: number): Invoke {
  return async (messages) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) throw new AssistantError('offline')
    const { data, error } = await sb.functions.invoke('assistant', { body: { messages, today, weekday } })
    if (error) {
      let code = 'upstream'
      const ctx = (error as { context?: Response }).context
      if (ctx && typeof ctx.json === 'function') code = ((await ctx.json().catch(() => null)) as { error?: string } | null)?.error ?? (ctx.status === 404 ? 'not_configured' : code)
      throw new AssistantError(code)
    }
    if (!data || !Array.isArray((data as AiResponse).content)) throw new AssistantError('upstream')
    return data as AiResponse
  }
}

const MAX_ROUNDS = 6
const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 20)}… (cortado)` : s)

/** Histórico grande demais: começa uma conversa nova com a IA (a tela mantém tudo). */
export const tooLong = (t: ChatMessage[]) => t.length > LIMITS.messages - 14 || JSON.stringify(t).length > LIMITS.totalBytes * 0.6

/** Acrescenta a fala da pessoa (junto aos resultados de ferramenta, se a última for da pessoa). */
export function withUserText(transcript: ChatMessage[], text: string): ChatMessage[] {
  const last = transcript[transcript.length - 1]
  if (last?.role === 'user') {
    const content = typeof last.content === 'string' ? [{ type: 'text', text: last.content }] : last.content
    return [...transcript.slice(0, -1), { role: 'user', content: [...content, { type: 'text', text }] }]
  }
  return [...transcript, { role: 'user', content: text }]
}

export async function runConversation(transcript: ChatMessage[], invoke: Invoke, ctx: () => ToolContext) {
  let t = transcript
  const texts: string[] = []
  const actions: AssistantAction[] = []
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const res = await invoke(t)
    t = [...t, { role: 'assistant', content: res.content }]
    if (res.stop_reason === 'refusal') {
      texts.push('Não posso ajudar com esse pedido.')
      break
    }
    for (const b of res.content) if (b.type === 'text' && typeof b.text === 'string' && b.text.trim()) texts.push(b.text.trim())
    const uses = res.content.filter((b) => b.type === 'tool_use')
    if (!uses.length) break
    const c = ctx()
    const results = uses.map((u) => {
      const out = runTool(String(u.name), u.input, c)
      if (out.kind === 'action') actions.push(out.action)
      const content =
        out.kind === 'data' ? JSON.stringify(out.data) : out.kind === 'action' ? JSON.stringify({ preparado: true, aguardando_confirmacao_da_pessoa: true }) : out.message
      return { type: 'tool_result', tool_use_id: String(u.id), content: truncate(content, LIMITS.toolResultChars), ...(out.kind === 'error' ? { is_error: true } : {}) }
    })
    t = [...t, { role: 'user', content: results }]
    // a IA ainda queria continuar, mas a rodada acabou: os resultados ficam na conversa
    if (res.stop_reason !== 'tool_use') break
  }
  return { transcript: t, text: texts.join('\n\n'), actions }
}
