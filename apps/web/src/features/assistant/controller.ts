import type { SupabaseClient } from '@supabase/supabase-js'

import { settingsStore } from '@/features/notifications/settings'
import { currentSources } from '@/features/notifications/sources'
import { dayOf, weekday } from '@/features/planner/days'

import { executeAction, type AssistantAction } from './actions'
import { AI_ENABLED, AI_LATER } from './ai-flag'
import { AssistantError, errorText, runConversation, supabaseInvoke, tooLong, withUserText, type Invoke } from './ai-client'
import { chatStore, newId, type ActionCard } from './chat-store'
import { answerLocally, HELP } from './local-intents'

const cards = (actions: AssistantAction[], fromAI = false): ActionCard[] => actions.map((action) => ({ id: newId(), action, status: 'pending', fromAI }))
const toolContext = (now: Date) => ({ src: currentSources(), now, monthlyLimitCents: settingsStore.get().spending.monthlyLimitCents })

/** Como a IA é alcançada: precisa de conta, de consentimento e de internet. */
export type AiAccess = { sb: SupabaseClient; invoke?: Invoke } | null

/**
 * Uma pergunta: primeiro as regras locais (rápidas, offline, sem enviar nada);
 * se não reconhecerem e a IA estiver liberada, pergunta à IA.
 */
export async function ask(text: string, ai: AiAccess, now = new Date()) {
  const clean = text.trim().slice(0, 2000)
  if (!clean) return
  chatStore.add({ role: 'user', text: clean })
  const state = chatStore.get()
  const local = answerLocally(clean, { ...toolContext(now), awaiting: state.awaiting })
  chatStore.setAwaiting(local?.awaiting ?? null)
  if (local) {
    chatStore.add({ role: 'assistant', text: local.text, cards: local.actions ? cards(local.actions) : undefined, buttons: local.buttons })
    return
  }
  if (!ai) {
    chatStore.add({ role: 'assistant', text: AI_ENABLED ? `Ainda não sei responder isso sem a IA.\n\n${HELP}` : `Ainda não sei responder isso. ${AI_LATER}\n\n${HELP}` })
    return
  }
  const invoke = ai.invoke ?? supabaseInvoke(ai.sb, dayOf(now), weekday(dayOf(now)))
  const base = tooLong(state.transcript) ? [] : state.transcript
  const notes = chatStore.takeNotes()
  const userText = notes.length ? `(No app, desde a última mensagem a pessoa ${notes.join('; ')}.)\n\n${clean}` : clean
  try {
    const r = await runConversation(withUserText(base, userText), invoke, () => toolContext(new Date()))
    chatStore.setTranscript(r.transcript)
    chatStore.add({ role: 'assistant', ai: true, text: r.text || (r.actions.length ? 'Preparei isto. Confira e confirme:' : 'Pronto.'), cards: r.actions.length ? cards(r.actions, true) : undefined })
  } catch (e) {
    const code = e instanceof AssistantError ? e.code : 'upstream'
    chatStore.add({ role: 'assistant', ai: true, error: true, text: errorText(code) })
  }
}

/** Confirma um cartão: grava com os mesmos stores das telas. */
export function confirmCard(messageId: string, card: ActionCard) {
  if (card.status !== 'pending') return
  try {
    const r = executeAction(card.action)
    chatStore.updateCard(messageId, card.id, { status: 'done', result: r.text, url: r.url })
  } catch (e) {
    chatStore.updateCard(messageId, card.id, { status: 'error', result: e instanceof Error ? e.message : 'Não foi possível salvar.' })
  }
}

export const cancelCard = (messageId: string, card: ActionCard) => card.status === 'pending' && chatStore.updateCard(messageId, card.id, { status: 'cancelled' })
