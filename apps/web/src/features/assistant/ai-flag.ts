/**
 * IA do assistente: desligada nesta publicação. As perguntas do dia a dia e as
 * ações com confirmação continuam funcionando sem IA (modo local).
 * Para ligar depois: publicar a função `assistant` com a chave da Anthropic no
 * Supabase e criar na Vercel a variável `VITE_ASSISTANT_AI=on` (ver docs/07, seção 5).
 */
export const AI_ENABLED = import.meta.env.VITE_ASSISTANT_AI === 'on'

export const AI_LATER = 'A conversa com IA chega em uma próxima versão do LUME.'
